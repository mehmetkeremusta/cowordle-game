import { randomBytes, randomUUID } from 'crypto';
import { Server } from 'socket.io';
import { ValidationResult } from '../engines/WordleValidator';
import { GAME_MODES, ModeRules, TEAM_NAMES, UNLIMITED_DURATION } from '../engines/ModeRules';
import { Difficulty, GameMode, Player, Room, TeamName, TileColor } from '../models/types';
import { IRoomStorage } from '../storage';

const MAX_PLAYERS = 8;
const MAX_GUESSES = 6;
const ROUND_DURATION_SECONDS = 90;
const TOTAL_ROUNDS = 5;
const ALLOWED_ROUND_DURATIONS = new Set([60, 90, 120, 150, UNLIMITED_DURATION]);
const MIN_GUESSES = 4;
const MAX_CUSTOM_GUESSES = 8;
const DEFAULT_DISCONNECT_GRACE_MS = 120_000;
const DISCONNECTED_SWEEP_INTERVAL_MS = 180_000;
const PLAYER_COLORS = ['#F43F5E', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#06B6D4', '#EC4899', '#EAB308'];
const LATE_JOIN_ALLOWED_MODES = new Set<GameMode>(['CLASSIC', 'WORD_RUSH', 'RELAY_RACE']);

type JoinResult = { room: Room | null; player: Player | null; error?: string };
type StartResult = { room: Room | null; error?: string };
type GuessResult = {
  success: boolean;
  room?: Room;
  validation?: ValidationResult;
  error?: string;
};

export interface SerializedPlayer extends Omit<Player, 'sessionToken' | 'secretWord' | 'disconnectTimeout' | 'guessedWords'> {
  guessedWords?: string[];
  hasSubmittedSecretWord: boolean;
  ownSecretWord?: string;
  isSpectator: boolean;
  isDisconnected: boolean;
}

export interface SerializedRoom extends Omit<Room, 'players' | 'targetWord' | 'targetWords' | 'roundWords'> {
  players: Record<string, SerializedPlayer>;
  targetWord: string;
  targetWords?: string[];
}

export interface PrivateRoomOptions {
  roundDuration?: number;
  maxGuesses?: number;
  isHardMode?: boolean;
  gameMode?: GameMode;
  difficulty?: Difficulty;
  isTeamPlay?: boolean;
  chatEnabled?: boolean;
}

export interface RoomSettingsUpdate extends PrivateRoomOptions {
  language?: 'EN' | 'TR';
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
  private readonly rules = new ModeRules();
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
    const rooms = await this.reconcileOrphanedPlayers(true);
    for (const room of rooms) {
      this.scheduleRoom(room);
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
    const canCustomize = !isDaily;
    const gameMode = canCustomize && GAME_MODES.includes(options.gameMode ?? 'CLASSIC') ? options.gameMode ?? 'CLASSIC' : 'CLASSIC';
    const requestedDuration = Number(options.roundDuration);
    const requestedGuesses = Number(options.maxGuesses);
    const roundDuration = canCustomize && ALLOWED_ROUND_DURATIONS.has(requestedDuration)
      ? requestedDuration
      : ROUND_DURATION_SECONDS;
    const maxGuesses = canCustomize && gameMode !== 'DUEL'
      && Number.isInteger(requestedGuesses)
      && requestedGuesses >= MIN_GUESSES
      && requestedGuesses <= MAX_CUSTOM_GUESSES
      ? requestedGuesses
      : MAX_GUESSES;
    const difficulty = canCustomize && options.difficulty === 'HARDCORE' ? 'HARDCORE' : 'NORMAL';
    const isHardMode = canCustomize && difficulty !== 'HARDCORE' && Boolean(options.isHardMode);
    const player = this.createPlayer(socketId, nickname, true, PLAYER_COLORS[0], maxGuesses);
    const room: Room = {
      id: roomId,
      isPublic: isDaily ? false : isPublic,
      language,
      gameMode,
      difficulty,
      isTeamPlay: canCustomize && gameMode === 'CLASSIC' && Boolean(options.isTeamPlay),
      chatEnabled: canCustomize && options.chatEnabled === true,
      isHardMode,
      isDaily,
      status: 'LOBBY',
      currentRound: 0,
      targetWord: '',
      targetWords: [],
      roundDuration: isDaily ? UNLIMITED_DURATION : gameMode === 'WORD_RUSH' ? 180 : gameMode === 'SURVIVAL' && roundDuration === UNLIMITED_DURATION ? 90 : roundDuration,
      roundStartTime: 0,
      timeRemaining: isDaily ? 86_400 : roundDuration,
      maxGuesses,
      totalRounds: isDaily || ['WORD_RUSH', 'SURVIVAL'].includes(gameMode) ? 1 : TOTAL_ROUNDS,
      players: new Map([[socketId, player]]),
      availableColors: PLAYER_COLORS.slice(1),
      lastActivity: Date.now(),
    };

    room.timeRemaining = room.roundDuration;
    if (room.isTeamPlay || gameMode === 'RELAY_RACE') player.team = 'RED';
    await this.storage.saveRoom(roomId, room);
    await this.storage.addPlayerToRoom(socketId, roomId);
    return { room, player };
  }

  async joinRoom(roomId: string, nickname: string, socketId: string, sessionToken?: string): Promise<JoinResult> {
    const result = await this.storage.withRoomLock(roomId, async () => {
      const room = await this.storage.getRoom(roomId);
      if (!room) return { room: null, player: null, error: 'Oda bulunamadı.' };

      // A socket that is already seated always gets its own seat back. Creating a new player here
      // would wipe its board mid-round (unlimited guesses) and could leave the room without a host.
      const seatedPlayer = room.players.get(socketId);
      const reconnectingEntry: [string, Player] | undefined = seatedPlayer
        ? [socketId, seatedPlayer]
        : Array.from(room.players.entries()).find(([, candidate]) =>
          Boolean(sessionToken) && candidate.sessionToken === sessionToken,
        );

      if (reconnectingEntry) {
        const [oldSocketId, player] = reconnectingEntry;
        const timerKey = `${roomId}:${oldSocketId}`;
        const disconnectTimer = this.disconnectTimers.get(timerKey);
        if (disconnectTimer) clearTimeout(disconnectTimer);
        this.disconnectTimers.delete(timerKey);

        this.remapPlayer(room, oldSocketId, socketId);
        room.players.delete(oldSocketId);
        player.id = socketId;
        player.isDisconnected = false;
        delete player.disconnectedAt;
        room.players.set(socketId, player);
        if (room.gameMode === 'RELAY_RACE' && room.status === 'PLAYING' && player.team) {
          const team = room.teams?.[player.team];
          if (team && !team.currentTurnPlayerId && !team.hasSolved && team.attemptsCount < room.maxGuesses) {
            this.rules.passRelayTurn(room, player.team, Date.now());
          }
        }
        room.lastActivity = Date.now();
        await this.storage.saveRoom(roomId, room);
        await this.storage.removePlayerFromRoom(oldSocketId, roomId);
        await this.storage.addPlayerToRoom(socketId, roomId);
        return { room, player };
      }

      const capacity = room.gameMode === 'DUEL' ? 2 : MAX_PLAYERS;
      if (room.players.size >= capacity) return { room: null, player: null, error: 'Oda dolu (' + capacity + '/' + capacity + ').' };

      if (!this.isRoomOpenForNewPlayer(room)) {
        return { room: null, player: null, error: 'Bu modda oyun başladıktan sonra odaya katılınamaz.' };
      }

      const duplicateNickname = Array.from(room.players.values()).some(
        player => normalizeNickname(player.nickname) === normalizeNickname(nickname),
      );
      if (duplicateNickname) {
        return { room: null, player: null, error: 'Bu takma ad odada zaten kullanılıyor.' };
      }

      const color = room.availableColors.shift() ?? PLAYER_COLORS[room.players.size % PLAYER_COLORS.length];
      const player = this.createPlayer(socketId, nickname, false, color, room.maxGuesses);
      // Classic players share one word per round, so a newcomer (or someone who left and came back
      // knowing the word) watches until the next round. beginRound seats them again.
      player.isSpectator = room.gameMode === 'CLASSIC' && room.status === 'PLAYING' && !room.isDaily;
      if (room.gameMode === 'WORD_RUSH' && room.status === 'PLAYING') {
        player.currentWordIndex = 0;
        player.wordRushScore = 0;
        player.wordRushTotalGuesses = 0;
        player.lastWordRushSolveTime = 0;
      }
      if (room.isTeamPlay || room.gameMode === 'RELAY_RACE') {
        const counts = TEAM_NAMES.map(team => [...room.players.values()].filter(p => p.team === team).length);
        player.team = TEAM_NAMES[counts.indexOf(Math.min(...counts))];
        const teamState = room.teams?.[player.team];
        if (teamState && !player.isSpectator && !teamState.players.includes(socketId)) {
          teamState.players.push(socketId);
          if (room.gameMode === 'RELAY_RACE' && room.status === 'PLAYING'
            && !teamState.currentTurnPlayerId && !teamState.hasSolved && teamState.attemptsCount < room.maxGuesses) {
            teamState.currentTurnPlayerId = socketId;
            teamState.turnExpiresAt = Date.now() + 15_000;
          }
        }
      }
      room.players.set(socketId, player);
      room.lastActivity = Date.now();
      await this.storage.saveRoom(roomId, room);
      await this.storage.addPlayerToRoom(socketId, roomId);
      return { room, player };
    });
    if (result.room) this.scheduleRoom(result.room);
    return result;
  }

  async quickMatch(nickname: string, socketId: string, language: 'EN' | 'TR'): Promise<JoinResult> {
    return this.storage.withRoomLock(`quick-match:${language}`, async () => {
      const candidates = (await this.storage.getPublicRooms())
        .filter(room => {
          const players = Array.from(room.players.values());
          const activeCount = players.filter(player => !player.isDisconnected).length;
          const hasActiveHost = players.some(player => player.isHost && !player.isDisconnected);
          return activeCount > 0 && hasActiveHost && room.language === language && room.status === 'LOBBY' && room.gameMode === 'CLASSIC'
            && room.roundDuration === 90 && room.maxGuesses === 6 && !room.isHardMode && room.difficulty !== 'HARDCORE'
            && !room.isTeamPlay && room.players.size < MAX_PLAYERS;
        })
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
    if (room) this.scheduleRoom(room);
    return room;
  }

  private isRoomOpenForNewPlayer(room: Room): boolean {
    if (room.isDaily) return true;
    if (['LOBBY', 'GAME_OVER', 'MATCH_END'].includes(room.status)) return true;
    return LATE_JOIN_ALLOWED_MODES.has(room.gameMode);
  }

  async getPublicRooms(): Promise<Array<Record<string, unknown>>> {
    const rooms = await this.storage.getPublicRooms();
    return rooms
      .map(room => {
        const maxPlayers = room.gameMode === 'DUEL' ? 2 : MAX_PLAYERS;
        const activePlayersCount = Array.from(room.players.values()).filter(player => !player.isDisconnected).length;
        return { room, maxPlayers, activePlayersCount };
      })
      .filter(({ room, maxPlayers, activePlayersCount }) =>
        activePlayersCount > 0 && room.players.size < maxPlayers && this.isRoomOpenForNewPlayer(room),
      )
      .map(({ room, maxPlayers, activePlayersCount }) => ({
        id: room.id,
        language: room.language,
        gameMode: room.gameMode,
        difficulty: room.difficulty,
        isTeamPlay: room.isTeamPlay,
        chatEnabled: room.chatEnabled,
        status: room.status,
        playersCount: activePlayersCount,
        maxPlayers,
        roundDuration: room.roundDuration,
        maxGuesses: room.maxGuesses,
        isHardMode: room.isHardMode,
        currentRound: room.currentRound,
        totalRounds: room.totalRounds ?? (['WORD_RUSH', 'SURVIVAL'].includes(room.gameMode) ? 1 : TOTAL_ROUNDS),
      }));
  }

  async leaveRoom(roomId: string, socketId: string, onlyIfDisconnectedAt?: number): Promise<Room | null> {
    const disconnectTimerKey = `${roomId}:${socketId}`;
    const disconnectTimer = this.disconnectTimers.get(disconnectTimerKey);
    if (disconnectTimer) clearTimeout(disconnectTimer);
    this.disconnectTimers.delete(disconnectTimerKey);

    let transitionedToPlaying = false;
    let duelForfeitEnded = false;
    const room = await this.storage.withRoomLock(roomId, async () => {
      const room = await this.storage.getRoom(roomId);
      if (!room) return null;

      const player = room.players.get(socketId);
      if (!player) return null;
      if (onlyIfDisconnectedAt !== undefined && (!player.isDisconnected || (player.disconnectedAt ?? room.lastActivity) !== onlyIfDisconnectedAt)) {
        return null;
      }
      const beforeStatus = room.status;
      room.players.delete(socketId);
      this.removeModePlayer(room, player);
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
        if (nextHost) {
          nextHost.isHost = true;
          nextHost.isReady = false;
        }
      }

      transitionedToPlaying = beforeStatus !== 'PLAYING' && room.status === 'PLAYING';
      duelForfeitEnded = room.gameMode === 'DUEL' && beforeStatus === 'PLAYING' && room.status === 'GAME_OVER';
      room.lastActivity = Date.now();
      await this.storage.saveRoom(roomId, room);
      return room;
    });
    if (room) {
      if (duelForfeitEnded) this.publishRoundEnded(room);
      if (transitionedToPlaying) this.io?.to(roomId).emit('game_started');
      await this.tickRoom(roomId);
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

  async startRound(roomId: string, socketId?: string, expectedRound?: number): Promise<StartResult> {
    const result = await this.storage.withRoomLock(roomId, async (): Promise<StartResult> => {
      const room = await this.storage.getRoom(roomId);
      if (!room) return { room: null, error: 'Oda bulunamadı.' };
      if (socketId && (!room.players.get(socketId)?.isHost || room.players.get(socketId)?.isDisconnected)) {
        return { room: null, error: 'Oyunu yalnızca oda yöneticisi başlatabilir.' };
      }
      if (expectedRound !== undefined && (room.status !== 'ROUND_END' || room.currentRound !== expectedRound)) return { room: null };
      if (!['LOBBY', 'ROUND_END', 'GAME_OVER', 'MATCH_END'].includes(room.status)) return { room: null, error: 'Tur zaten devam ediyor.' };
      const error = this.rules.start(room, Date.now());
      if (error) return { room: null, error };
      await this.storage.saveRoom(roomId, room);
      return { room };
    });
    if (result.room) this.scheduleRoom(result.room);
    return result;
  }

  async processGuess(roomId: string, socketId: string, guessWord: string, rowIndex: number): Promise<GuessResult> {
    let ended = false;
    let clockChanged = false;
    const result = await this.storage.withRoomLock(roomId, async (): Promise<GuessResult> => {
      const room = await this.storage.getRoom(roomId);
      if (!room || room.status !== 'PLAYING') return { success: false, error: 'Aktif bir tur bulunamadı.' };
      const activePlayer = room.players.get(socketId);
      if (activePlayer?.isDisconnected) {
        const timerKey = `${roomId}:${socketId}`;
        const disconnectTimer = this.disconnectTimers.get(timerKey);
        if (disconnectTimer) clearTimeout(disconnectTimer);
        this.disconnectTimers.delete(timerKey);
        activePlayer.isDisconnected = false;
        delete activePlayer.disconnectedAt;
      }
      const now = Date.now();
      const clock = this.rules.tick(room, now);
      clockChanged = clock.changed;
      if (clock.end) {
        this.rules.finish(room, now);
        ended = true;
        await this.storage.saveRoom(roomId, room);
        return { success: false, room, error: 'Süre doldu.' };
      }
      const guess = this.rules.guess(room, socketId, guessWord, rowIndex, now);
      if (guess.success && this.rules.allFinished(room)) {
        this.rules.finish(room, now);
        ended = true;
      }
      if (guess.success || clock.changed) await this.storage.saveRoom(roomId, room);
      return { ...guess, room };
    });
    if (result.room) {
      if (ended) this.publishRoundEnded(result.room);
      else if (clockChanged && !result.success) this.publishRoom(result.room);
      this.scheduleRoom(result.room);
    }
    return result;
  }

  async changeTeam(roomId: string, requesterId: string, playerId: string, team: TeamName): Promise<Room | null> {
    return this.storage.withRoomLock(roomId, async () => {
      const room = await this.storage.getRoom(roomId);
      const requester = room?.players.get(requesterId);
      const player = room?.players.get(playerId);
      if (!room || room.status !== 'LOBBY' || !requester || !player || !TEAM_NAMES.includes(team)
        || (!room.isTeamPlay && room.gameMode !== 'RELAY_RACE')
        || (requesterId !== playerId && !requester.isHost)) return null;
      player.team = team;
      room.lastActivity = Date.now();
      await this.storage.saveRoom(roomId, room);
      return room;
    });
  }

  async updateRoomSettings(
    roomId: string,
    requesterId: string,
    options: RoomSettingsUpdate,
  ): Promise<StartResult> {
    return this.storage.withRoomLock(roomId, async () => {
      const room = await this.storage.getRoom(roomId);
      if (!room) return { room: null, error: 'Oda bulunamadı.' };
      if (room.status !== 'LOBBY' || room.isDaily) {
        return { room: null, error: 'Oda ayarları yalnızca lobi ekranında değiştirilebilir.' };
      }
      const requester = room.players.get(requesterId);
      if (!requester?.isHost || requester.isDisconnected) {
        return { room: null, error: 'Yalnızca oda yöneticisi ayarları değiştirebilir.' };
      }

      const nextMode = options.gameMode && GAME_MODES.includes(options.gameMode)
        ? options.gameMode
        : room.gameMode;
      if (nextMode === 'DUEL' && room.players.size > 2) {
        return { room: null, error: 'Düello en fazla 2 oyuncuyla oynanabilir.' };
      }

      const nextLanguage: 'EN' | 'TR' = options.language === 'EN' || options.language === 'TR'
        ? options.language
        : room.language;
      const requestedDuration = Number(options.roundDuration);
      const fallbackDuration = ALLOWED_ROUND_DURATIONS.has(room.roundDuration)
        ? room.roundDuration
        : ROUND_DURATION_SECONDS;
      const baseDuration = ALLOWED_ROUND_DURATIONS.has(requestedDuration)
        ? requestedDuration
        : fallbackDuration;
      const nextDuration = nextMode === 'WORD_RUSH'
        ? 180
        : nextMode === 'SURVIVAL' && baseDuration === UNLIMITED_DURATION
          ? ROUND_DURATION_SECONDS
          : baseDuration;

      const requestedGuesses = Number(options.maxGuesses);
      const nextMaxGuesses = nextMode === 'DUEL'
        ? MAX_GUESSES
        : Number.isInteger(requestedGuesses) && requestedGuesses >= MIN_GUESSES && requestedGuesses <= MAX_CUSTOM_GUESSES
          ? requestedGuesses
          : room.maxGuesses;

      const nextDifficulty: Difficulty = options.difficulty === undefined
        ? (room.difficulty ?? 'NORMAL')
        : (options.difficulty === 'HARDCORE' ? 'HARDCORE' : 'NORMAL');
      const nextHardMode = nextDifficulty !== 'HARDCORE'
        && (options.isHardMode === undefined ? Boolean(room.isHardMode) : Boolean(options.isHardMode));
      const nextTeamPlay = nextMode === 'CLASSIC'
        && (options.isTeamPlay === undefined ? Boolean(room.isTeamPlay) : Boolean(options.isTeamPlay));
      const nextChatEnabled = options.chatEnabled === undefined
        ? Boolean(room.chatEnabled)
        : options.chatEnabled === true;

      const guessesChanged = room.maxGuesses !== nextMaxGuesses;
      room.language = nextLanguage;
      room.gameMode = nextMode;
      room.difficulty = nextDifficulty;
      room.isHardMode = nextHardMode;
      room.isTeamPlay = nextTeamPlay;
      room.chatEnabled = nextChatEnabled;
      room.maxGuesses = nextMaxGuesses;
      room.roundDuration = nextDuration;
      room.timeRemaining = nextDuration;
      room.totalRounds = ['WORD_RUSH', 'SURVIVAL'].includes(nextMode) ? 1 : TOTAL_ROUNDS;

      const needsTeams = nextTeamPlay || nextMode === 'RELAY_RACE';
      room.players.forEach(p => {
        if (guessesChanged) {
          p.matrix = createEmptyMatrix(nextMaxGuesses);
          p.manualColors = createEmptyMatrix(nextMaxGuesses);
        }
        p.isReady = false;
        if (needsTeams) {
          if (!p.team || !TEAM_NAMES.includes(p.team)) {
            const counts = TEAM_NAMES.map(name => [...room.players.values()].filter(candidate => candidate.team === name).length);
            p.team = TEAM_NAMES[counts.indexOf(Math.min(...counts))];
          }
        } else {
          delete p.team;
        }
      });

      room.lastActivity = Date.now();
      await this.storage.saveRoom(roomId, room);
      return { room };
    });
  }

  async toggleReady(roomId: string, socketId: string): Promise<Room | null> {
    return this.storage.withRoomLock(roomId, async () => {
      const room = await this.storage.getRoom(roomId);
      const player = room?.players.get(socketId);
      if (!room || room.status !== 'LOBBY' || !player || player.isDisconnected || player.isHost) return null;
      player.isReady = !player.isReady;
      room.lastActivity = Date.now();
      await this.storage.saveRoom(roomId, room);
      return room;
    });
  }

  async transferHost(roomId: string, requesterId: string, targetPlayerId: string): Promise<StartResult> {
    return this.storage.withRoomLock(roomId, async () => {
      const room = await this.storage.getRoom(roomId);
      if (!room) return { room: null, error: 'Oda bulunamadı.' };
      if (room.status !== 'LOBBY') return { room: null, error: 'Host devri yalnızca lobi ekranında yapılabilir.' };
      const requester = room.players.get(requesterId);
      const target = room.players.get(targetPlayerId);
      if (!requester?.isHost || requester.isDisconnected) {
        return { room: null, error: 'Yalnızca oda yöneticisi host devri yapabilir.' };
      }
      if (!target || target.isDisconnected || requesterId === targetPlayerId) {
        return { room: null, error: 'Geçerli bir oyuncu seçilemedi.' };
      }
      requester.isHost = false;
      requester.isReady = false;
      target.isHost = true;
      target.isReady = false;
      room.lastActivity = Date.now();
      await this.storage.saveRoom(roomId, room);
      return { room };
    });
  }

  async submitSecretWord(roomId: string, playerId: string, word: string): Promise<StartResult> {
    return this.updateSelection(roomId, room => this.rules.submitSecret(room, playerId, word, Date.now()));
  }

  async selectRoundSlot(roomId: string, playerId: string, slot: number): Promise<StartResult> {
    return this.updateSelection(roomId, room => this.rules.selectSlot(room, playerId, slot, Date.now()));
  }

  private async updateSelection(roomId: string, operation: (room: Room) => string | null): Promise<StartResult> {
    let started = false;
    const result = await this.storage.withRoomLock(roomId, async (): Promise<StartResult> => {
      const room = await this.storage.getRoom(roomId);
      if (!room) return { room: null, error: 'Oda bulunamadı.' };
      const before = room.status;
      this.rules.tick(room, Date.now());
      const error = operation(room);
      started = before !== 'PLAYING' && room.status === 'PLAYING';
      room.lastActivity = Date.now();
      await this.storage.saveRoom(roomId, room);
      return { room, error: error ?? undefined };
    });
    if (result.room) {
      this.scheduleRoom(result.room);
      if (started) this.io?.to(roomId).emit('game_started');
    }
    return result;
  }

  async updateManualColors(roomId: string, playerId: string, row: number, colors: TileColor[]): Promise<Room | null> {
    return this.storage.withRoomLock(roomId, async () => {
      const room = await this.storage.getRoom(roomId);
      const player = room?.players.get(playerId);
      if (!room || room.status !== 'PLAYING' || room.difficulty !== 'HARDCORE' || !player || player.isSpectator
        || !Number.isInteger(row) || colors.length !== 5 || !colors.every(c => ['empty', 'absent', 'present', 'correct'].includes(c))) return null;
      const relayTeam = room.gameMode === 'RELAY_RACE' && player.team ? room.teams?.[player.team] : undefined;
      const wordsLen = room.gameMode === 'DUEL'
        ? (room.duelState?.guessedWords.length ?? 0)
        : (relayTeam?.guessedWords.length ?? player.guessedWords.length);
      if (row < 0 || row >= wordsLen) return null;
      const target = relayTeam ?? player;
      (target.manualColors ??= createEmptyMatrix(room.maxGuesses))[row] = [...colors];
      await this.storage.saveRoom(roomId, room);
      return room;
    });
  }

  async handleDisconnect(socketId: string): Promise<Array<{ roomId: string; room: Room | null }>> {
    const roomIds = await this.storage.getPlayerRoomIds(socketId);
    const changes: Array<{ roomId: string; room: Room | null }> = [];

    for (const roomId of roomIds) {
      const room = await this.storage.withRoomLock(roomId, async () => {
        const currentRoom = await this.storage.getRoom(roomId);
        const player = currentRoom?.players.get(socketId);
        if (!currentRoom || !player) return null;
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

  serializeRoom(room: Room, viewerId?: string): SerializedRoom {
    const reveal = ['ROUND_END', 'GAME_OVER', 'MATCH_END'].includes(room.status);
    const viewer = viewerId ? room.players.get(viewerId) : undefined;
    const setterView = room.gameMode === 'SECRET_WORD' && room.roundOwners?.[room.currentRound] === viewerId;
    const hardcore = room.difficulty === 'HARDCORE' && !reveal;
    const players: Record<string, SerializedPlayer> = {};
    room.players.forEach(player => {
      const { sessionToken: _token, secretWord, disconnectTimeout: _timeout, guessedWords, ...visible } = player;
      players[player.id] = {
        ...visible,
        matrix: hardcore ? (player.manualColors ?? createEmptyMatrix(room.maxGuesses)) : player.matrix,
        guessedWords: reveal || player.id === viewerId || setterView ? [...guessedWords] : undefined,
        hasSubmittedSecretWord: Boolean(secretWord),
        ownSecretWord: player.id === viewerId ? secretWord : undefined,
        isSpectator: Boolean(player.isSpectator),
        isDisconnected: Boolean(player.isDisconnected),
        isReady: Boolean(player.isReady),
      };
    });
    const { players: _players, roundWords: _roundWords, targetWords, targetWord, teams, duelState, ...publicRoom } = room;
    return {
      ...publicRoom,
      players,
      targetWord: reveal ? targetWord : '',
      targetWords: room.status === 'GAME_OVER' || room.status === 'MATCH_END'
        ? ['WORD_RUSH', 'SURVIVAL'].includes(room.gameMode)
          ? targetWords?.slice(0, Math.max(0, ...[...room.players.values()].map(p => p.currentWordIndex ?? 0)) + 1)
          : targetWords
        : undefined,
      teams: teams ? Object.fromEntries(TEAM_NAMES.map(name => {
        const team = teams[name];
        return [name, { ...team,
          board: hardcore ? team.manualColors ?? createEmptyMatrix(room.maxGuesses) : team.board,
          guessedWords: reveal || viewer?.team === name ? [...team.guessedWords] : [],
        }];
      })) as Room['teams'] : undefined,
      duelState: duelState ? { ...duelState,
        board: hardcore ? (viewer?.manualColors ?? createEmptyMatrix(room.maxGuesses)) : duelState.board,
        guessedWords: viewer || reveal ? [...duelState.guessedWords] : [],
      } : undefined,
      timeRemaining: room.status === 'PLAYING' && !room.isDaily && room.gameMode !== 'SURVIVAL'
        ? this.getTimeRemaining(room) : room.timeRemaining,
    };
  }

  publishRoom(room: Room): void {
    room.players.forEach(player => this.io?.to(player.id).emit('room_updated', this.serializeRoom(room, player.id)));
  }

  private publishRoundEnded(room: Room): void {
    room.players.forEach(player => this.io?.to(player.id).emit('round_ended', {
      targetWord: room.targetWord,
      room: this.serializeRoom(room, player.id),
      nextRoundStartTime: room.nextRoundStartTime,
    }));
    this.publishRoom(room);
    void this.getPublicRooms().then(rooms => this.io?.emit('public_rooms_updated', rooms))
      .catch(error => console.error('[RoomManager] Public list failed:', error));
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

  private getTimeRemaining(room: Room): number {
    if (room.roundDuration === UNLIMITED_DURATION) return UNLIMITED_DURATION;
    return Math.max(0, room.roundDuration - Math.floor((Date.now() - room.roundStartTime) / 1_000));
  }

  private scheduleRoom(room: Room): void {
    const needsClock = ['WORD_SELECTION', 'ROUND_SELECTION'].includes(room.status)
      || (room.status === 'PLAYING' && !room.isDaily && (
        room.roundDuration !== UNLIMITED_DURATION
        || room.gameMode === 'SURVIVAL'
        || room.gameMode === 'RELAY_RACE'
        || room.gameMode === 'DUEL'
      ));
    if (needsClock) {
      this.startTimer(room.id);
    } else this.clearRoundTimer(room.id);
    if (room.status !== 'ROUND_END') {
      const old = this.nextRoundTimers.get(room.id);
      if (old) clearTimeout(old);
      this.nextRoundTimers.delete(room.id);
      return;
    }
    if (this.nextRoundTimers.has(room.id)) return;
    const round = room.currentRound;
    const timer = setTimeout(() => {
      this.nextRoundTimers.delete(room.id);
      void this.startRound(room.id, undefined, round).then(result => {
        if (result.room) {
          this.publishRoom(result.room);
          this.io?.to(room.id).emit('game_started');
          void this.getPublicRooms().then(rooms => this.io?.emit('public_rooms_updated', rooms))
            .catch(error => console.error('[RoomManager] Public list failed:', error));
        }
      }).catch(error => console.error('[RoomManager] Next round failed:', error));
    }, Math.max(0, (room.nextRoundStartTime ?? Date.now() + 10_000) - Date.now()));
    timer.unref();
    this.nextRoundTimers.set(room.id, timer);
  }

  private startTimer(roomId: string): void {
    if (this.roundTimers.has(roomId)) return;
    const timer = setInterval(() => {
      void this.tickRoom(roomId).catch(error => console.error('[RoomManager] Clock failed:', error));
    }, 1_000);
    timer.unref();
    this.roundTimers.set(roomId, timer);
  }

  async tickRoom(roomId: string, now = Date.now()): Promise<void> {
    let ended = false;
    let changed = false;
    let started = false;
    const room = await this.storage.withRoomLock(roomId, async () => {
      const current = await this.storage.getRoom(roomId);
      if (!current) return null;
      const before = current.status;
      const result = this.rules.tick(current, now);
      changed = result.changed;
      started = before !== 'PLAYING' && current.status === 'PLAYING';
      if (current.status === 'PLAYING' && (result.end || this.rules.allFinished(current))) {
        this.rules.finish(current, now);
        ended = true;
      }
      if (changed || ended) await this.storage.saveRoom(roomId, current);
      return current;
    });
    if (!room) { this.clearRoomTimers(roomId); return; }
    if (ended) this.publishRoundEnded(room);
    else if (changed) this.publishRoom(room);
    if (started) this.io?.to(roomId).emit('game_started');
    if (['PLAYING', 'WORD_SELECTION', 'ROUND_SELECTION'].includes(room.status)) {
      this.io?.to(roomId).emit('time_tick', { timeRemaining: room.timeRemaining });
    }
    this.scheduleRoom(room);
  }

  private remapPlayer(room: Room, oldId: string, newId: string): void {
    Object.values(room.teams ?? {}).forEach(team => {
      team.players = team.players.map(id => id === oldId ? newId : id);
      if (team.currentTurnPlayerId === oldId) team.currentTurnPlayerId = newId;
    });
    if (room.duelState) {
      const duel = room.duelState;
      if (duel.currentTurnPlayerId === oldId) duel.currentTurnPlayerId = newId;
      if (duel.roundStarterPlayerId === oldId) duel.roundStarterPlayerId = newId;
      if (oldId !== newId && oldId in duel.duelScores) {
        duel.duelScores[newId] = duel.duelScores[oldId];
        delete duel.duelScores[oldId];
      }
    }
    room.roundSelectionOrder = room.roundSelectionOrder?.map(id => id === oldId ? newId : id);
    if (room.roundOwners) Object.keys(room.roundOwners).forEach(slot => {
      if (room.roundOwners![Number(slot)] === oldId) room.roundOwners![Number(slot)] = newId;
    });
    if (room.previousMatchScores && oldId !== newId && oldId in room.previousMatchScores) {
      room.previousMatchScores[newId] = room.previousMatchScores[oldId];
      delete room.previousMatchScores[oldId];
    }
  }

  private removeModePlayer(room: Room, player: Player): void {
    const playerId = player.id;
    TEAM_NAMES.forEach(name => {
      const team = room.teams?.[name];
      if (!team) return;
      team.players = team.players.filter(id => id !== playerId);
      if (team.currentTurnPlayerId === playerId) this.rules.passRelayTurn(room, name, Date.now());
    });
    if (room.gameMode === 'DUEL' && ['PLAYING', 'ROUND_END'].includes(room.status) && room.players.size) {
      if (room.status === 'PLAYING') {
        const remaining = [...room.players.values()].find(p => !p.isSpectator);
        if (remaining && room.duelState) {
          room.duelState.duelScores[remaining.id] = (room.duelState.duelScores[remaining.id] ?? 0) + 1;
          remaining.roundScore = 1;
          room.duelState.turnExpiresAt = null;
        }
        this.rules.finish(room, Date.now());
      }
      room.status = 'GAME_OVER';
      room.nextRoundStartTime = null;
      room.timeRemaining = 0;
    }
    if (room.gameMode === 'SECRET_WORD' && !['LOBBY', 'GAME_OVER', 'MATCH_END'].includes(room.status)
      && [...room.players.values()].filter(p => !p.isSpectator).length < 2) {
      // A setter cannot play alone; do not impose the no-solvers penalty for a departure.
      room.status = 'GAME_OVER';
      room.nextRoundStartTime = null;
      room.timeRemaining = 0;
      delete room.phaseEndsAt;
      return;
    }
    this.rules.removeSelector(room, player, Date.now());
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

      const updatedRoom = await this.leaveRoom(roomId, socketId, disconnectedAt);
      if (updatedRoom) this.publishRoom(updatedRoom);
      this.io?.emit('public_rooms_updated', await this.getPublicRooms());
    } catch (error) {
      console.error(`[RoomManager] Failed to remove disconnected player from ${roomId}:`, error);
    }
  }

  async reconcileOrphanedPlayers(isStartup = false): Promise<Room[]> {
    const rooms = await this.storage.getAllRooms();
    if (!this.io || rooms.length === 0) return rooms;

    const liveIds = new Set<string>(this.io.sockets.sockets.keys());
    const adapterName = this.io.sockets.adapter?.constructor?.name;
    const isDistributedAdapter = Boolean(adapterName && adapterName !== 'Adapter');
    if (isDistributedAdapter) {
      try {
        const remoteSockets = await this.io.fetchSockets();
        remoteSockets.forEach(socket => liveIds.add(socket.id));
      } catch {
        if (!isStartup) return rooms;
      }
    }

    let changedAny = false;
    const latestRooms: Room[] = [];

    for (const candidate of rooms) {
      if (!isStartup && !['LOBBY', 'GAME_OVER', 'MATCH_END'].includes(candidate.status)) {
        latestRooms.push(candidate);
        continue;
      }
      if (!isStartup && Date.now() - candidate.lastActivity < 60_000) {
        latestRooms.push(candidate);
        continue;
      }

      const orphanedIds = Array.from(candidate.players.entries())
        .filter(([socketId, player]) => !player.isDisconnected && !liveIds.has(socketId))
        .map(([socketId]) => socketId);
      if (orphanedIds.length === 0) {
        latestRooms.push(candidate);
        continue;
      }

      const updated = await this.storage.withRoomLock(candidate.id, async () => {
        const room = await this.storage.getRoom(candidate.id);
        if (!room) return null;
        if (!isStartup && !['LOBBY', 'GAME_OVER', 'MATCH_END'].includes(room.status)) return null;
        let touched = false;
        const now = Date.now();
        const isAbandoned = now - room.lastActivity > 30 * 60_000;
        const markTime = isStartup && isAbandoned ? room.lastActivity : now;
        for (const socketId of orphanedIds) {
          if (this.io?.sockets.sockets.has(socketId)) continue;
          const player = room.players.get(socketId);
          if (!player || player.isDisconnected) continue;
          player.isDisconnected = true;
          player.disconnectedAt = markTime;
          touched = true;
        }
        if (!touched) return null;
        await this.storage.saveRoom(room.id, room);
        return room;
      });

      if (updated) {
        changedAny = true;
        this.scheduleStoredDisconnects(updated);
        latestRooms.push(updated);
      } else {
        latestRooms.push(candidate);
      }
    }

    if (changedAny) {
      this.io.emit('public_rooms_updated', await this.getPublicRooms());
    }

    return latestRooms;
  }

  private startDisconnectedSweep(): void {
    if (this.disconnectedSweepTimer) return;
    this.disconnectedSweepTimer = setInterval(() => {
      void this.reconcileOrphanedPlayers(false)
        .then(rooms => rooms.forEach(room => this.scheduleStoredDisconnects(room)))
        .catch(error => console.error('[RoomManager] Disconnected-player sweep failed:', error));
    }, DISCONNECTED_SWEEP_INTERVAL_MS);
    this.disconnectedSweepTimer.unref();
  }
}
