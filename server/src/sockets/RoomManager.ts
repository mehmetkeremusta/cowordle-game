import { randomBytes, randomUUID } from 'crypto';
import { Server } from 'socket.io';
import { DictionaryEngine } from '../engines/DictionaryEngine';
import { ValidationResult, WordleValidator } from '../engines/WordleValidator';
import { Player, Room, TileColor } from '../models/types';
import { IRoomStorage } from '../storage';

const MAX_PLAYERS = 8;
const MAX_GUESSES = 6;
const ROUND_DURATION_SECONDS = 90;
const TOTAL_ROUNDS = 5;
const ALLOWED_ROUND_DURATIONS = new Set([60, 90, 120, 150]);
const MIN_GUESSES = 4;
const MAX_CUSTOM_GUESSES = 8;
const SOLVED_BASE_POINTS = 40;
const POINTS_PER_SAVED_GUESS = 5;
const MAX_TIME_BONUS = 30;
const POINTS_PER_GREEN_CLUE = 5;
const POINTS_PER_YELLOW_CLUE = 2;
const NEXT_ROUND_DELAY_MS = 10_000;
const DEFAULT_DISCONNECT_GRACE_MS = 120_000;
const DISCONNECTED_SWEEP_INTERVAL_MS = 60_000;
const PLAYER_COLORS = ['#F43F5E', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#06B6D4', '#EC4899', '#EAB308'];

type JoinResult = { room: Room | null; player: Player | null; error?: string };
type StartResult = { room: Room | null; error?: string };
type GuessResult = {
  success: boolean;
  room?: Room;
  validation?: ValidationResult;
  error?: string;
};

export interface SerializedPlayer {
  id: string;
  nickname: string;
  score: number;
  roundScore: number;
  attemptsCount: number;
  hasSolved: boolean;
  finishTimestamp: number | null;
  isHost: boolean;
  color: string;
  matrix: TileColor[][];
  isSpectator: boolean;
  isDisconnected: boolean;
}

export interface SerializedRoom extends Omit<Room, 'players' | 'targetWord' | 'targetWords'> {
  players: Record<string, SerializedPlayer>;
  targetWord: string;
  targetWords?: string[];
}

export interface PrivateRoomOptions {
  roundDuration?: number;
  maxGuesses?: number;
  isHardMode?: boolean;
}

function createEmptyMatrix(maxGuesses = MAX_GUESSES): TileColor[][] {
  return Array.from({ length: maxGuesses }, () => Array<TileColor>(5).fill('empty'));
}

function normalizeNickname(nickname: string): string {
  return nickname.trim().toLocaleLowerCase('tr-TR');
}

function configuredDisconnectGraceMs(): number {
  const configured = Number(process.env.RECONNECT_GRACE_MS);
  return Number.isFinite(configured) && configured >= 30_000
    ? configured
    : DEFAULT_DISCONNECT_GRACE_MS;
}

export class RoomManager {
  private io: Server | null = null;
  private readonly dictionary = DictionaryEngine.getInstance();
  private readonly validator = new WordleValidator();
  private readonly roundTimers = new Map<string, NodeJS.Timeout>();
  private readonly nextRoundTimers = new Map<string, NodeJS.Timeout>();
  private readonly disconnectTimers = new Map<string, NodeJS.Timeout>();
  private disconnectedSweepTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly storage: IRoomStorage,
    private readonly disconnectGraceMs = configuredDisconnectGraceMs(),
  ) {}

  setIO(io: Server): void {
    this.io = io;
  }

  async initialize(): Promise<void> {
    const rooms = await this.storage.getAllRooms();
    for (const room of rooms) {
      if (room.status === 'PLAYING' && !room.isDaily) this.startTimer(room.id);
      this.scheduleStoredDisconnects(room);
    }
    this.startDisconnectedSweep();
  }

  shutdown(): void {
    for (const roomId of this.roundTimers.keys()) this.clearRoundTimer(roomId);
    for (const timer of this.nextRoundTimers.values()) clearTimeout(timer);
    this.nextRoundTimers.clear();
    for (const timer of this.disconnectTimers.values()) clearTimeout(timer);
    this.disconnectTimers.clear();
    if (this.disconnectedSweepTimer) clearInterval(this.disconnectedSweepTimer);
    this.disconnectedSweepTimer = null;
  }

  async createRoom(
    nickname: string,
    socketId: string,
    isPublic: boolean,
    language: 'EN' | 'TR',
    isDaily = false,
    options: PrivateRoomOptions = {},
  ): Promise<{ room: Room; player: Player }> {
    const roomId = await this.createUniqueRoomId();
    const canCustomize = !isPublic && !isDaily;
    const requestedDuration = Number(options.roundDuration);
    const requestedGuesses = Number(options.maxGuesses);
    const roundDuration = canCustomize && ALLOWED_ROUND_DURATIONS.has(requestedDuration)
      ? requestedDuration
      : ROUND_DURATION_SECONDS;
    const maxGuesses = canCustomize
      && Number.isInteger(requestedGuesses)
      && requestedGuesses >= MIN_GUESSES
      && requestedGuesses <= MAX_CUSTOM_GUESSES
      ? requestedGuesses
      : MAX_GUESSES;
    const isHardMode = canCustomize && Boolean(options.isHardMode);
    const player = this.createPlayer(socketId, nickname, true, PLAYER_COLORS[0], maxGuesses);
    const room: Room = {
      id: roomId,
      isPublic: isDaily ? false : isPublic,
      language,
      gameMode: 'CLASSIC',
      isHardMode,
      isDaily,
      status: 'LOBBY',
      currentRound: 0,
      targetWord: '',
      targetWords: [],
      roundDuration: isDaily ? 86_400 : roundDuration,
      roundStartTime: 0,
      timeRemaining: isDaily ? 86_400 : roundDuration,
      maxGuesses,
      totalRounds: isDaily ? 1 : TOTAL_ROUNDS,
      players: new Map([[socketId, player]]),
      availableColors: PLAYER_COLORS.slice(1),
      lastActivity: Date.now(),
    };

    await this.storage.saveRoom(roomId, room);
    await this.storage.addPlayerToRoom(socketId, roomId);
    return { room, player };
  }

  async joinRoom(roomId: string, nickname: string, socketId: string, sessionToken?: string): Promise<JoinResult> {
    const result = await this.storage.withRoomLock(roomId, async () => {
      const room = await this.storage.getRoom(roomId);
      if (!room) return { room: null, player: null, error: 'Oda bulunamadı.' };

      const reconnectingEntry = Array.from(room.players.entries()).find(([, candidate]) =>
        Boolean(sessionToken) && candidate.sessionToken === sessionToken,
      );

      if (reconnectingEntry) {
        const [oldSocketId, player] = reconnectingEntry;
        const timerKey = `${roomId}:${oldSocketId}`;
        const disconnectTimer = this.disconnectTimers.get(timerKey);
        if (disconnectTimer) clearTimeout(disconnectTimer);
        this.disconnectTimers.delete(timerKey);

        room.players.delete(oldSocketId);
        player.id = socketId;
        player.isDisconnected = false;
        delete player.disconnectedAt;
        room.players.set(socketId, player);
        room.lastActivity = Date.now();
        await this.storage.saveRoom(roomId, room);
        await this.storage.removePlayerFromRoom(oldSocketId, roomId);
        await this.storage.addPlayerToRoom(socketId, roomId);
        return { room, player };
      }

      if (room.players.size >= MAX_PLAYERS) return { room: null, player: null, error: 'Oda dolu (8/8).' };

      const duplicateNickname = Array.from(room.players.values()).some(
        player => normalizeNickname(player.nickname) === normalizeNickname(nickname),
      );
      if (duplicateNickname) {
        return { room: null, player: null, error: 'Bu takma ad odada zaten kullanılıyor.' };
      }

      const color = room.availableColors.shift() ?? PLAYER_COLORS[room.players.size % PLAYER_COLORS.length];
      const player = this.createPlayer(socketId, nickname, false, color, room.maxGuesses);
      player.isSpectator = room.status !== 'LOBBY';
      room.players.set(socketId, player);
      room.lastActivity = Date.now();
      await this.storage.saveRoom(roomId, room);
      await this.storage.addPlayerToRoom(socketId, roomId);
      return { room, player };
    });
    if (result.room?.status === 'PLAYING' && !result.room.isDaily) this.startTimer(roomId);
    return result;
  }

  async quickMatch(nickname: string, socketId: string, language: 'EN' | 'TR'): Promise<JoinResult> {
    return this.storage.withRoomLock(`quick-match:${language}`, async () => {
      const candidates = (await this.storage.getPublicRooms())
        .filter(room => room.language === language && room.players.size < MAX_PLAYERS)
        .sort((first, second) => first.lastActivity - second.lastActivity);

      for (const candidate of candidates) {
        const joined = await this.joinRoom(candidate.id, nickname, socketId);
        if (joined.room && joined.player) return joined;
      }

      const created = await this.createRoom(nickname, socketId, true, language);
      return { room: created.room, player: created.player };
    });
  }

  async getRoom(roomId: string): Promise<Room | null> {
    const room = await this.storage.getRoom(roomId);
    if (room?.status === 'PLAYING' && !room.isDaily) this.startTimer(roomId);
    return room;
  }

  async getPublicRooms(): Promise<Array<Record<string, unknown>>> {
    const rooms = await this.storage.getPublicRooms();
    return rooms.map(room => ({
      id: room.id,
      language: room.language,
      gameMode: 'CLASSIC',
      status: room.status,
      playersCount: room.players.size,
      maxPlayers: MAX_PLAYERS,
      roundDuration: room.roundDuration,
      maxGuesses: room.maxGuesses,
      isHardMode: room.isHardMode,
      currentRound: room.currentRound,
    }));
  }

  async leaveRoom(roomId: string, socketId: string): Promise<Room | null> {
    const disconnectTimerKey = `${roomId}:${socketId}`;
    const disconnectTimer = this.disconnectTimers.get(disconnectTimerKey);
    if (disconnectTimer) clearTimeout(disconnectTimer);
    this.disconnectTimers.delete(disconnectTimerKey);

    const room = await this.storage.withRoomLock(roomId, async () => {
      const room = await this.storage.getRoom(roomId);
      if (!room) return null;

      const player = room.players.get(socketId);
      if (!player) return room;
      room.players.delete(socketId);
      await this.storage.removePlayerFromRoom(socketId, roomId);
      if (!room.availableColors.includes(player.color)) room.availableColors.push(player.color);

      if (room.players.size === 0) {
        this.clearRoomTimers(roomId);
        await this.storage.deleteRoom(roomId);
        return null;
      }

      if (player.isHost) {
        const nextHost = Array.from(room.players.values()).find(candidate => !candidate.isDisconnected)
          ?? room.players.values().next().value;
        if (nextHost) nextHost.isHost = true;
      }

      room.lastActivity = Date.now();
      await this.storage.saveRoom(roomId, room);
      return room;
    });
    if (room?.status === 'PLAYING' && this.haveAllActivePlayersFinished(room)) {
      await this.endRound(roomId);
      return this.storage.getRoom(roomId);
    }
    return room;
  }

  async changeColor(roomId: string, socketId: string, color: string): Promise<Room | null> {
    return this.storage.withRoomLock(roomId, async () => {
      const room = await this.storage.getRoom(roomId);
      const player = room?.players.get(socketId);
      if (!room || !player || !PLAYER_COLORS.includes(color) || !room.availableColors.includes(color)) return null;

      room.availableColors = room.availableColors.filter(candidate => candidate !== color);
      room.availableColors.push(player.color);
      player.color = color;
      room.lastActivity = Date.now();
      await this.storage.saveRoom(roomId, room);
      return room;
    });
  }

  async startRound(roomId: string, socketId?: string): Promise<StartResult> {
    const result = await this.storage.withRoomLock(roomId, async (): Promise<StartResult> => {
      const room = await this.storage.getRoom(roomId);
      if (!room) return { room: null, error: 'Oda bulunamadı.' };

      if (socketId && !room.players.get(socketId)?.isHost) {
        return { room: null, error: 'Oyunu yalnızca oda yöneticisi başlatabilir.' };
      }
      if (!['LOBBY', 'ROUND_END', 'GAME_OVER', 'MATCH_END'].includes(room.status)) {
        return { room: null, error: 'Tur zaten devam ediyor.' };
      }

      if (room.status === 'GAME_OVER' || room.status === 'MATCH_END') {
        room.currentRound = 0;
        room.targetWords = [];
        room.previousMatchScores = Object.fromEntries(
          Array.from(room.players.values()).map(player => [player.id, player.score]),
        );
        room.players.forEach(player => {
          player.score = 0;
        });
      }

      if (room.currentRound >= (room.totalRounds ?? TOTAL_ROUNDS)) return { room: null, error: 'Maç tamamlandı.' };

      room.currentRound += 1;
      room.targetWord = room.isDaily
        ? this.dictionary.getDailyWord(room.language)
        : this.dictionary.getRandomTargetWord(room.language);
      room.status = 'PLAYING';
      room.roundStartTime = Date.now();
      room.timeRemaining = room.roundDuration;
      room.lastActivity = Date.now();

      room.players.forEach(player => {
        player.roundScore = 0;
        player.attemptsCount = 0;
        player.hasSolved = false;
        player.finishTimestamp = null;
        player.matrix = createEmptyMatrix(room.maxGuesses);
        player.guessedWords = [];
        player.isSpectator = false;
      });

      await this.storage.saveRoom(roomId, room);
      return { room };
    });

    if (result.room && !result.room.isDaily) this.startTimer(roomId);
    return result;
  }

  async processGuess(roomId: string, socketId: string, guessWord: string, rowIndex: number): Promise<GuessResult> {
    let shouldEndRound = false;
    const result = await this.storage.withRoomLock(roomId, async (): Promise<GuessResult> => {
      const room = await this.storage.getRoom(roomId);
      if (!room || room.status !== 'PLAYING') return { success: false, error: 'Aktif bir tur bulunamadı.' };

      const player = room.players.get(socketId);
      if (!player || player.isSpectator || player.isDisconnected) return { success: false, error: 'Bu turda tahmin yapamazsınız.' };
      if (player.hasSolved) return { success: false, error: 'Kelimeyi zaten buldunuz.' };
      if (player.attemptsCount >= room.maxGuesses) return { success: false, error: 'Tahmin hakkınız kalmadı.' };
      if (rowIndex !== player.attemptsCount || rowIndex < 0 || rowIndex >= room.maxGuesses) {
        return { success: false, error: 'Geçersiz tahmin sırası.' };
      }

      const hardModeError = room.isHardMode ? this.validateHardModeGuess(room, player, guessWord) : null;
      if (hardModeError) return { success: false, error: hardModeError };

      const validation = this.validator.evaluateGuess(room.targetWord, guessWord, room.language);
      if (!validation.isValidWord) return { success: false, error: validation.errorMessage ?? 'Geçersiz kelime.' };

      player.matrix[rowIndex] = validation.colors;
      player.guessedWords.push(guessWord);
      player.attemptsCount += 1;
      if (validation.isSolved) {
        player.hasSolved = true;
        player.finishTimestamp = Date.now();
      }

      room.lastActivity = Date.now();
      shouldEndRound = this.haveAllActivePlayersFinished(room);
      await this.storage.saveRoom(roomId, room);
      return { success: true, room, validation };
    });

    if (result.success && shouldEndRound) {
      await this.endRound(roomId);
      result.room = (await this.storage.getRoom(roomId)) ?? result.room;
    }
    return result;
  }

  async handleDisconnect(socketId: string): Promise<Array<{ roomId: string; room: Room | null }>> {
    const roomIds = await this.storage.getPlayerRoomIds(socketId);
    const changes: Array<{ roomId: string; room: Room | null }> = [];

    for (const roomId of roomIds) {
      const room = await this.storage.withRoomLock(roomId, async () => {
        const currentRoom = await this.storage.getRoom(roomId);
        const player = currentRoom?.players.get(socketId);
        if (!currentRoom || !player) return currentRoom;
        player.isDisconnected = true;
        player.disconnectedAt = Date.now();
        currentRoom.lastActivity = Date.now();
        await this.storage.saveRoom(roomId, currentRoom);
        return currentRoom;
      });
      if (!room) {
        await this.storage.removePlayerFromRoom(socketId, roomId);
        continue;
      }
      changes.push({ roomId, room });
      this.scheduleDisconnectCleanup(roomId, socketId, room.players.get(socketId)?.disconnectedAt ?? Date.now());
    }

    return changes;
  }

  serializeRoom(room: Room): SerializedRoom {
    const players: Record<string, SerializedPlayer> = {};
    room.players.forEach(player => {
      players[player.id] = {
        id: player.id,
        nickname: player.nickname,
        score: player.score,
        roundScore: player.roundScore,
        attemptsCount: player.attemptsCount,
        hasSolved: player.hasSolved,
        finishTimestamp: player.finishTimestamp,
        isHost: player.isHost,
        color: player.color,
        matrix: player.matrix,
        isSpectator: Boolean(player.isSpectator),
        isDisconnected: Boolean(player.isDisconnected),
      };
    });

    const revealTargets = room.status !== 'PLAYING';
    return {
      ...room,
      players,
      targetWord: revealTargets ? room.targetWord : '',
      targetWords: room.status === 'GAME_OVER' || room.status === 'MATCH_END' ? room.targetWords : undefined,
      timeRemaining: room.status === 'PLAYING' && !room.isDaily ? this.getTimeRemaining(room) : room.timeRemaining,
    };
  }

  private createPlayer(socketId: string, nickname: string, isHost: boolean, color: string, maxGuesses = MAX_GUESSES): Player {
    return {
      id: socketId,
      sessionToken: randomUUID(),
      nickname,
      score: 0,
      roundScore: 0,
      attemptsCount: 0,
      hasSolved: false,
      finishTimestamp: null,
      isHost,
      color,
      matrix: createEmptyMatrix(maxGuesses),
      guessedWords: [],
      isSpectator: false,
      isDisconnected: false,
    };
  }

  private async createUniqueRoomId(): Promise<string> {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const bytes = randomBytes(6);
      const suffix = Array.from(bytes, byte => alphabet[byte % alphabet.length]).join('');
      const roomId = `WDL-${suffix}`;
      if (!(await this.storage.getRoom(roomId))) return roomId;
    }
    throw new Error('Benzersiz oda kodu üretilemedi.');
  }

  private haveAllActivePlayersFinished(room: Room): boolean {
    const activePlayers = Array.from(room.players.values()).filter(player => !player.isSpectator && !player.isDisconnected);
    return activePlayers.length > 0 && activePlayers.every(player => player.hasSolved || player.attemptsCount >= room.maxGuesses);
  }

  private validateHardModeGuess(room: Room, player: Player, rawGuess: string): string | null {
    if (player.attemptsCount === 0) return null;

    const guess = this.dictionary.normalizeWord(rawGuess, room.language);
    const requiredLetters = new Map<string, number>();
    let fixedPositionError: { letter: string; position: number } | null = null;

    for (let rowIndex = 0; rowIndex < player.attemptsCount; rowIndex += 1) {
      const previousGuess = this.dictionary.normalizeWord(player.guessedWords[rowIndex] ?? '', room.language);
      const colors = player.matrix[rowIndex] ?? [];
      const rowRequirements = new Map<string, number>();

      colors.forEach((color, columnIndex) => {
        const letter = previousGuess[columnIndex];
        if (!letter || (color !== 'correct' && color !== 'present')) return;
        rowRequirements.set(letter, (rowRequirements.get(letter) ?? 0) + 1);
        if (color === 'correct' && guess[columnIndex] !== letter) {
          fixedPositionError = { letter, position: columnIndex + 1 };
        }
      });

      rowRequirements.forEach((count, letter) => {
        requiredLetters.set(letter, Math.max(requiredLetters.get(letter) ?? 0, count));
      });
    }

    if (fixedPositionError) {
      const { letter, position } = fixedPositionError as { letter: string; position: number };
      return room.language === 'TR'
        ? `Zor mod: ${position}. harf ${letter} olmalı.`
        : `Hard mode: letter ${position} must be ${letter}.`;
    }

    for (const [letter, requiredCount] of requiredLetters) {
      const actualCount = Array.from(guess).filter(candidate => candidate === letter).length;
      if (actualCount < requiredCount) {
        return room.language === 'TR'
          ? `Zor mod: ${letter} harfini kullanmalısın.`
          : `Hard mode: your guess must contain ${letter}.`;
      }
    }

    return null;
  }

  private calculateSolvedRoundScore(room: Room, player: Player): number {
    const attemptBonus = Math.max(0, (room.maxGuesses - player.attemptsCount + 1) * POINTS_PER_SAVED_GUESS);
    const roundDuration = Math.max(1, room.roundDuration);
    const finishTimestamp = player.finishTimestamp ?? Date.now();
    const elapsedSeconds = Math.max(0, Math.floor((finishTimestamp - room.roundStartTime) / 1_000));
    const remainingSeconds = Math.min(roundDuration, Math.max(0, roundDuration - elapsedSeconds));
    const timeBonus = Math.round((remainingSeconds / roundDuration) * MAX_TIME_BONUS);
    return SOLVED_BASE_POINTS + attemptBonus + timeBonus;
  }

  private calculatePartialClueScore(player: Player): number {
    const greenPositions = new Set<number>();
    const yellowLetters = new Set<string>();

    for (let rowIndex = 0; rowIndex < player.attemptsCount; rowIndex += 1) {
      const guess = player.guessedWords[rowIndex] ?? '';
      const colors = player.matrix[rowIndex] ?? [];
      colors.forEach((color, columnIndex) => {
        if (color === 'correct') greenPositions.add(columnIndex);
        if (color === 'present' && guess[columnIndex]) yellowLetters.add(guess[columnIndex]);
      });
    }

    return (greenPositions.size * POINTS_PER_GREEN_CLUE)
      + (yellowLetters.size * POINTS_PER_YELLOW_CLUE);
  }

  private getTimeRemaining(room: Room): number {
    const elapsedSeconds = Math.floor((Date.now() - room.roundStartTime) / 1_000);
    return Math.max(0, room.roundDuration - elapsedSeconds);
  }

  private startTimer(roomId: string): void {
    if (this.roundTimers.has(roomId)) return;

    const timer = setInterval(async () => {
      const room = await this.storage.getRoom(roomId);
      if (!room || room.status !== 'PLAYING' || room.isDaily) {
        this.clearRoundTimer(roomId);
        return;
      }

      const timeRemaining = this.getTimeRemaining(room);
      this.io?.to(roomId).emit('time_tick', { timeRemaining });
      if (timeRemaining <= 0) await this.endRound(roomId);
    }, 1_000);
    timer.unref();
    this.roundTimers.set(roomId, timer);
  }

  private async endRound(roomId: string): Promise<void> {
    const endedRoom = await this.storage.withRoomLock(roomId, async () => {
      const room = await this.storage.getRoom(roomId);
      if (!room || room.status !== 'PLAYING') return null;

      room.players.forEach(player => {
        if (room.isDaily || player.isSpectator) {
          player.roundScore = 0;
          return;
        }

        player.roundScore = player.hasSolved
          ? this.calculateSolvedRoundScore(room, player)
          : this.calculatePartialClueScore(player);
        player.score += player.roundScore;
      });

      room.targetWords = [...(room.targetWords ?? []), room.targetWord];
      room.timeRemaining = 0;
      room.status = room.currentRound >= (room.totalRounds ?? TOTAL_ROUNDS) ? 'GAME_OVER' : 'ROUND_END';
      room.lastActivity = Date.now();
      await this.storage.saveRoom(roomId, room);
      return room;
    });

    if (!endedRoom) return;
    this.clearRoundTimer(roomId);
    const nextRoundStartTime = endedRoom.status === 'ROUND_END' ? Date.now() + NEXT_ROUND_DELAY_MS : null;
    this.io?.to(roomId).emit('round_ended', {
      targetWord: endedRoom.targetWord,
      room: this.serializeRoom(endedRoom),
      nextRoundStartTime,
    });
    this.io?.to(roomId).emit('room_updated', this.serializeRoom(endedRoom));

    if (nextRoundStartTime) {
      const nextTimer = setTimeout(async () => {
        this.nextRoundTimers.delete(roomId);
        const result = await this.startRound(roomId);
        if (result.room) {
          this.io?.to(roomId).emit('room_updated', this.serializeRoom(result.room));
          this.io?.to(roomId).emit('game_started');
        }
      }, NEXT_ROUND_DELAY_MS);
      nextTimer.unref();
      this.nextRoundTimers.set(roomId, nextTimer);
    }
  }

  private clearRoundTimer(roomId: string): void {
    const timer = this.roundTimers.get(roomId);
    if (timer) clearInterval(timer);
    this.roundTimers.delete(roomId);
  }

  private clearRoomTimers(roomId: string): void {
    this.clearRoundTimer(roomId);
    const nextTimer = this.nextRoundTimers.get(roomId);
    if (nextTimer) clearTimeout(nextTimer);
    this.nextRoundTimers.delete(roomId);
  }

  private scheduleStoredDisconnects(room: Room): void {
    room.players.forEach((player, socketId) => {
      if (!player.isDisconnected) return;
      this.scheduleDisconnectCleanup(room.id, socketId, player.disconnectedAt ?? room.lastActivity);
    });
  }

  private scheduleDisconnectCleanup(roomId: string, socketId: string, disconnectedAt: number): void {
    const timerKey = `${roomId}:${socketId}`;
    const existing = this.disconnectTimers.get(timerKey);
    if (existing) clearTimeout(existing);

    const delay = Math.max(0, disconnectedAt + this.disconnectGraceMs - Date.now());
    const timer = setTimeout(() => {
      this.disconnectTimers.delete(timerKey);
      void this.removePlayerIfStillDisconnected(roomId, socketId, disconnectedAt);
    }, delay);
    timer.unref();
    this.disconnectTimers.set(timerKey, timer);
  }

  private async removePlayerIfStillDisconnected(
    roomId: string,
    socketId: string,
    disconnectedAt: number,
  ): Promise<void> {
    try {
      const currentRoom = await this.storage.getRoom(roomId);
      const player = currentRoom?.players.get(socketId);
      if (!player?.isDisconnected || (player.disconnectedAt ?? currentRoom?.lastActivity) !== disconnectedAt) return;

      const updatedRoom = await this.leaveRoom(roomId, socketId);
      if (updatedRoom) this.io?.to(roomId).emit('room_updated', this.serializeRoom(updatedRoom));
      this.io?.emit('public_rooms_updated', await this.getPublicRooms());
    } catch (error) {
      console.error(`[RoomManager] Failed to remove disconnected player from ${roomId}:`, error);
    }
  }

  private startDisconnectedSweep(): void {
    if (this.disconnectedSweepTimer) return;
    this.disconnectedSweepTimer = setInterval(() => {
      void this.storage.getAllRooms()
        .then(rooms => rooms.forEach(room => this.scheduleStoredDisconnects(room)))
        .catch(error => console.error('[RoomManager] Disconnected-player sweep failed:', error));
    }, DISCONNECTED_SWEEP_INTERVAL_MS);
    this.disconnectedSweepTimer.unref();
  }
}
