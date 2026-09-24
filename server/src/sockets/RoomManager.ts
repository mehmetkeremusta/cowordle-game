import { Room, Player, TileColor, TeamName } from '../models/types';
import { v4 as uuidv4 } from 'uuid';
import { DictionaryEngine } from '../engines/DictionaryEngine';
import { WordleValidator, ValidationResult } from '../engines/WordleValidator';
import { InputValidator } from '../security/InputValidator';
import { Server } from 'socket.io';
import { RedisRoomStorage } from '../storage/RedisRoomStorage';

const PALETTE = ['#F43F5E', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#06B6D4', '#EC4899', '#EAB308'];

export class RoomManager {
  private rooms: Map<string, Room> = new Map();
  private timers: Map<string, NodeJS.Timeout> = new Map();
  private disconnectTimers: Map<string, NodeJS.Timeout> = new Map();
  private dictionaryEngine: DictionaryEngine;
  private validator: WordleValidator;
  private io?: Server;
  private storage?: RedisRoomStorage;
  private pendingSaves: Map<string, Promise<void>> = new Map();

  constructor(storage?: RedisRoomStorage) {
    this.storage = storage;
    this.dictionaryEngine = DictionaryEngine.getInstance();
    this.validator = new WordleValidator();
    // 60 saniyede bir GC çalıştır (zombi odaları temizle)
    setInterval(() => this.gc(), 60000);
  }

  public setIO(io: Server) {
    this.io = io;
  }

  public async restoreRooms(): Promise<void> {
    if (!this.storage) return;
    for (const room of await this.storage.getAllRooms()) {
      if (Date.now() - room.lastActivity > 60 * 60 * 1000) {
        await this.storage.deleteRoom(room.id);
        continue;
      }
      const savedAt = (room as Room & { _savedAt?: number })._savedAt ?? Date.now();
      const downtime = Math.max(0, Math.floor((Date.now() - savedAt) / 1000));
      delete (room as Room & { _savedAt?: number })._savedAt;
      room.lastActivity = Date.now();
      this.rooms.set(room.id, room);
      if (room.status === 'PLAYING') {
        room.timeRemaining = Math.max(0, room.timeRemaining - downtime);
        if (room.gameMode === 'SURVIVAL') {
          for (const player of room.players.values()) {
            if (player.isSpectator || player.isEliminated) continue;
            player.survivalTotalTime = (player.survivalTotalTime ?? 0) + downtime;
            player.survivalTimeRemaining = Math.max(0, (player.survivalTimeRemaining ?? 0) - downtime);
            if (player.survivalTimeRemaining === 0) player.isEliminated = true;
          }
          if ([...room.players.values()].filter(player => !player.isSpectator && !player.isEliminated).length <= 1) {
            this.endRound(room.id);
            continue;
          }
        }
        if (room.timeRemaining === 0 && room.gameMode !== 'SURVIVAL') this.endRound(room.id);
        else this.startPlayingTimer(room.id);
      } else if (room.status === 'WORD_SELECTION') {
        room.timeRemaining = Math.max(0, room.timeRemaining - downtime);
        if (room.timeRemaining === 0) this.handleSecretWordSelectionTick(room.id);
        else this.timers.set(room.id, setInterval(() => this.handleSecretWordSelectionTick(room.id), 1000));
      } else if (room.status === 'ROUND_SELECTION') {
        room.timeRemaining = Math.max(0, room.timeRemaining - downtime);
        if (room.timeRemaining === 0) this.handleRoundSelectionTick(room.id);
        else this.timers.set(room.id, setInterval(() => this.handleRoundSelectionTick(room.id), 1000));
      } else if (room.status === 'ROUND_END') {
        setTimeout(() => {
          const result = this.startRound(room.id);
          if (result.room) {
            this.publishRoom(result.room);
            this.io?.to(room.id).emit('game_started');
          }
        }, 1000);
      }
    }
    console.log(`[RoomManager] Restored ${this.rooms.size} rooms`);
  }

  private persistRoom(room: Room): void {
    if (!this.storage) return;
    const snapshot = JSON.stringify({ ...room, players: [...room.players], _savedAt: Date.now() });
    const previous = this.pendingSaves.get(room.id) ?? Promise.resolve();
    const next = previous.catch(() => undefined).then(() => this.storage!.saveRoom(room.id, snapshot));
    this.pendingSaves.set(room.id, next);
    void next.catch(error => console.error('[RoomManager] Room save failed:', error));
  }

  private deletePersistedRoom(roomId: string): void {
    if (!this.storage) return;
    const previous = this.pendingSaves.get(roomId) ?? Promise.resolve();
    const next = previous.catch(() => undefined).then(() => this.storage!.deleteRoom(roomId));
    this.pendingSaves.set(roomId, next);
    void next.catch(error => console.error('[RoomManager] Room delete failed:', error));
  }

  private generateRoomId(prefix: string = 'WDL-'): string {
    let id;
    do {
      id = prefix + Math.floor(100 + Math.random() * 900);
    } while (this.rooms.has(id));
    return id;
  }

  public createRoom(
    nickname: string, 
    socketId: string, 
    isPublic: boolean, 
    language: 'EN' | 'TR', 
    roundDuration: number = 90, 
    maxGuesses: number = 6, 
    isHardMode: boolean = false, 
    gameMode: 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE' | 'SECRET_WORD' | 'DUEL' = 'CLASSIC', 
    isTeamPlay: boolean = false,
    difficulty: 'NORMAL' | 'HARDCORE' = 'NORMAL',
    chatEnabled: boolean = true,
    isDaily: boolean = false
  ): { room: Room, player: Player } {
    if (gameMode === 'DUEL') maxGuesses = 6;
    const roomId = this.generateRoomId(isDaily ? 'WRD-' : 'WDL-');
    const availableColors = [...PALETTE];
    const color = availableColors.splice(Math.floor(Math.random() * availableColors.length), 1)[0];
    const validDuration = isDaily ? 86400 : ([60, 90, 120, 150].includes(roundDuration) ? roundDuration : 90);

    const host: Player = {
      id: socketId,
      sessionToken: uuidv4(),
      nickname,
      score: 0,
      roundScore: 0,
      attemptsCount: 0,
      hasSolved: false,
      finishTimestamp: null,
      isHost: true,
      color,
      matrix: Array.from({ length: maxGuesses }, () => Array(5).fill('empty')),
      guessedWords: [],
      wordRushScore: 0,
      wordRushTotalGuesses: 0,
      lastWordRushSolveTime: 0,
      hardcoreCounts: [],
    };

    const room: Room = {
      id: roomId,
      isPublic,
      language,
      isHardMode,
      difficulty,
      status: isDaily ? 'PLAYING' : 'LOBBY',
      currentRound: isDaily ? 1 : 0,
      targetWord: isDaily ? this.dictionaryEngine.getDailyWord(language) : '',
      roundDuration: validDuration,
      roundStartTime: isDaily ? Date.now() : 0,
      timeRemaining: validDuration,
      maxGuesses,
      gameMode,
      isTeamPlay,
      chatEnabled,
      isDaily,
      totalRounds: isDaily ? 1 : (gameMode === 'WORD_RUSH' ? 1 : 5),
      players: new Map([[socketId, host]]),
      availableColors,
      lastActivity: Date.now(),
    };

    if (isDaily) {
      room.targetWords = [room.targetWord];
    }

    this.rooms.set(roomId, room);
    this.persistRoom(room);
    return { room, player: host };
  }

  public joinRoom(roomId: string, nickname: string, socketId: string): { room: Room | null, player: Player | null, error?: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { room: null, player: null, error: 'Oda bulunamadı veya süresi dolmuş.' };
    if (room.gameMode === 'DUEL' && room.players.size >= 2) return { room: null, player: null, error: 'Düello modu 2 kişiliktir. Oda şu anda dolu.' };
    if (room.players.size >= 8) return { room: null, player: null, error: 'Oda şu anda tam kapasite dolu.' };
    
    // Prevent duplicate nicknames
    for (const p of room.players.values()) {
      if (p.nickname.toLowerCase() === nickname.toLowerCase()) {
        return { room: null, player: null, error: 'Bu kullanıcı adı odada zaten kullanılıyor.' };
      }
    }

    const isLateJoin = !room.isDaily && room.status !== 'LOBBY';

    const color = room.availableColors.splice(Math.floor(Math.random() * room.availableColors.length), 1)[0] || PALETTE[0];

    const player: Player = {
      id: socketId,
      sessionToken: uuidv4(),
      nickname,
      score: 0,
      roundScore: 0,
      attemptsCount: 0,
      hasSolved: false,
      finishTimestamp: null,
      isHost: false,
      color,
      matrix: Array.from({ length: room.maxGuesses }, () => Array(5).fill('empty')),
      guessedWords: [],
      isSpectator: isLateJoin,
    };

    room.players.set(socketId, player);
    if (![...room.players.values()].some(candidate => candidate.isHost && this.io?.sockets.sockets.has(candidate.id))) {
      for (const candidate of room.players.values()) candidate.isHost = false;
      player.isHost = true;
    }
    room.lastActivity = Date.now();
    this.persistRoom(room);
    return { room, player };
  }

  public leaveRoom(roomId: string, socketId: string): Room | null {
    const pending = this.disconnectTimers.get(socketId);
    if (pending) clearTimeout(pending);
    this.disconnectTimers.delete(socketId);
    const room = this.rooms.get(roomId);
    if (room) {
      const player = room.players.get(socketId);
      if (player) {
        room.availableColors.push(player.color);
      }
      room.players.delete(socketId);
      room.lastActivity = Date.now();

      if (room.players.size === 0) {
        this.clearTimer(roomId);
        this.rooms.delete(roomId);
        this.deletePersistedRoom(roomId);
        return null;
      }

      // Host çıktıysa rastgele birine devret
      let hasHost = false;
      for (const p of room.players.values()) {
        if (p.isHost) {
          hasHost = true;
          break;
        }
      }
      if (!hasHost) {
        const newHost = room.players.values().next().value;
        if (newHost) newHost.isHost = true;
      }

      // Eğer oyundaki tüm oyuncular bitirdiyse turu kontrol et
      if (room.status === 'PLAYING') {
        if (room.gameMode === 'DUEL' && room.players.size < 2) {
           room.status = 'GAME_OVER';
           this.clearTimer(roomId);
        } else {
           this.checkAllPlayersFinished(roomId);
        }
      }
    }
    return room || null;
  }

  public getPublicRooms() {
    const publicRooms: any[] = [];
    for (const room of this.rooms.values()) {
      if (room.isPublic && (room.status === 'LOBBY' || room.status === 'GAME_OVER')) {
        publicRooms.push({
          id: room.id,
          playersCount: room.players.size,
          language: room.language,
          roundDuration: room.roundDuration || 90,
          gameMode: room.gameMode,
          isHardMode: room.isHardMode,
          difficulty: room.difficulty
        });
      }
    }
    return publicRooms;
  }

  public getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  public handleDisconnect(socketId: string): { roomId: string, room: Room | null }[] {
    const changes: { roomId: string, room: Room | null }[] = [];
    for (const [roomId, room] of this.rooms.entries()) {
      if (room.players.has(socketId)) {
        const pending = setTimeout(() => {
          this.disconnectTimers.delete(socketId);
          const updatedRoom = this.leaveRoom(roomId, socketId);
          if (updatedRoom) this.publishRoom(updatedRoom);
          this.io?.emit('public_rooms_updated', this.getPublicRooms());
        }, this.storage ? 30 * 60 * 1000 : 120000);
        this.disconnectTimers.set(socketId, pending);
        changes.push({ roomId, room });
      }
    }
    return changes;
  }

  public resumeRoom(roomId: string, sessionToken: string, socketId: string): { room: Room | null, player: Player | null } {
    const room = this.rooms.get(roomId);
    if (!room || !sessionToken) return { room: null, player: null };
    const entry = [...room.players.entries()].find(([, player]) => player.sessionToken === sessionToken);
    if (!entry) return { room: null, player: null };
    const [oldId, player] = entry;
    const pending = this.disconnectTimers.get(oldId);
    if (pending) clearTimeout(pending);
    this.disconnectTimers.delete(oldId);
    if (oldId !== socketId) {
      room.players.delete(oldId);
      player.id = socketId;
      room.players.set(socketId, player);
      for (const team of Object.values(room.teams || {})) {
        team.players = team.players.map(id => id === oldId ? socketId : id);
        if (team.currentTurnPlayerId === oldId) team.currentTurnPlayerId = socketId;
      }
      if (room.duelState) {
        if (room.duelState.currentTurnPlayerId === oldId) room.duelState.currentTurnPlayerId = socketId;
        if (room.duelState.roundStarterPlayerId === oldId) room.duelState.roundStarterPlayerId = socketId;
        if (oldId in room.duelState.duelScores) {
          room.duelState.duelScores[socketId] = room.duelState.duelScores[oldId];
          delete room.duelState.duelScores[oldId];
        }
      }
      room.roundSelectionOrder = room.roundSelectionOrder?.map(id => id === oldId ? socketId : id);
      if (room.roundOwners) for (const slot of Object.keys(room.roundOwners)) {
        if (room.roundOwners[Number(slot)] === oldId) room.roundOwners[Number(slot)] = socketId;
      }
      if (room.previousMatchScores && oldId in room.previousMatchScores) {
        room.previousMatchScores[socketId] = room.previousMatchScores[oldId];
        delete room.previousMatchScores[oldId];
      }
    }
    room.lastActivity = Date.now();
    this.persistRoom(room);
    return { room, player };
  }

  public changeColor(roomId: string, socketId: string, newColor: string): Room | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    const player = room.players.get(socketId);
    if (!player) return null;

    const colorIndex = room.availableColors.indexOf(newColor);
    if (colorIndex !== -1) {
      room.availableColors.splice(colorIndex, 1);
      room.availableColors.push(player.color);
      player.color = newColor;
      room.lastActivity = Date.now();
      return room;
    }
    return null;
  }

  public changeTeam(roomId: string, requesterId: string, targetPlayerId: string, newTeam: TeamName): Room | null {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'LOBBY' || (room.gameMode !== 'RELAY_RACE' && !room.isTeamPlay)) return null;
    
    const requester = room.players.get(requesterId);
    if (!requester) return null;
    
    // Sadece host başkasının takımını değiştirebilir. Kendi takımı ise değiştirebilir.
    if (requesterId !== targetPlayerId && !requester.isHost) return null;
    
    const targetPlayer = room.players.get(targetPlayerId);
    if (!targetPlayer) return null;
    
    targetPlayer.team = newTeam;
    room.lastActivity = Date.now();
    return room;
  }

  /**
   * Turu Başlat (Host tarafından tetiklenir)
   */
  public startRound(roomId: string, socketId?: string): { room: Room | null, error?: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { room: null, error: 'Oda bulunamadı.' };

    if (socketId) {
      const player = room.players.get(socketId);
      if (!player || !player.isHost) {
        return { room: null, error: 'Yalnızca oda kurucusu oyunu başlatabilir.' };
      }
    }

    if (room.gameMode === 'SURVIVAL' && room.players.size < 2) {
      return { room: null, error: 'Hayatta Kalma modunu başlatmak için en az 2 oyuncu olmalıdır.' };
    }
    if (room.gameMode === 'SECRET_WORD' && room.players.size < 2) {
      return { room: null, error: 'Gizli Kelime modunu başlatmak için en az 2 oyuncu olmalıdır.' };
    }
    if (room.gameMode === 'DUEL' && room.players.size !== 2) {
      return { room: null, error: 'Düello modunu başlatmak için odada tam 2 kişi olmalıdır.' };
    }

    this.clearTimer(roomId);

    // Yeni tur veya Yeni Maç ayarları
    let isNewMatch = room.status === 'GAME_OVER' || room.currentRound >= 5;
    if (room.gameMode === 'SECRET_WORD') {
      isNewMatch = (room.status === 'GAME_OVER' || room.currentRound === 0 || room.currentRound >= (room.totalRounds || room.players.size)) && room.status !== 'ROUND_SELECTION';
    }

    if (room.gameMode === 'SECRET_WORD' && isNewMatch) {
      room.status = 'WORD_SELECTION';
      room.currentRound = 0;
      room.totalRounds = room.players.size;
      room.timeRemaining = 30;
      room.roundSelectionOrder = [];
      room.currentSelectorIndex = 0;
      room.roundOwners = {};
      
      for (const p of room.players.values()) {
        p.secretWord = undefined;
        p.selectedRound = undefined;
        p.isSpectator = false;
        p.score = 0;
        p.roundScore = 0;
        p.attemptsCount = 0;
        p.hasSolved = false;
        p.finishTimestamp = null;
        p.matrix = Array.from({ length: room.maxGuesses }, () => Array(5).fill('empty'));
        p.guessedWords = [];
      }
      room.lastActivity = Date.now();
      const timer = setInterval(() => this.handleSecretWordSelectionTick(roomId), 1000);
      this.timers.set(roomId, timer);
      return { room };
    }

    room.status = 'PLAYING';
    
    if (room.gameMode === 'WORD_RUSH' || room.gameMode === 'SURVIVAL') {
      // Kelime Yağmuru ve Hayatta Kalma: Sadece 1 tur
      room.currentRound = 1;
      if (room.gameMode === 'WORD_RUSH') {
        room.roundDuration = 180; // 3 dakika sabitleyelim
        room.timeRemaining = 180;
      } else {
        room.timeRemaining = room.roundDuration || 90;
      }
      // Çok sayıda hedef kelime oluştur (Örneğin 100 tane, ki kimse bitiremesin)
      room.targetWords = this.dictionaryEngine.getRandomTargetWords(room.language, 100);
      room.targetWord = room.targetWords[0];
    } else if (room.gameMode === 'SECRET_WORD') {
      if (isNewMatch) {
        room.currentRound = 1;
        room.targetWords = [];
      } else {
        room.currentRound += 1;
      }
      const ownerId = room.roundOwners?.[room.currentRound];
      const owner = ownerId ? room.players.get(ownerId) : null;
      room.targetWord = owner?.secretWord || this.dictionaryEngine.getRandomTargetWord(room.language);
      if (!room.targetWords) room.targetWords = [];
      room.targetWords.push(room.targetWord);
      room.timeRemaining = room.roundDuration || 90;
    } else {
      if (isNewMatch) {
        room.currentRound = 1;
        room.targetWords = [];
      } else {
        room.currentRound += 1;
      }
      room.targetWord = room.isDaily 
        ? this.dictionaryEngine.getDailyWord(room.language) 
        : this.dictionaryEngine.getRandomTargetWord(room.language);
      
      if (!room.targetWords) room.targetWords = [];
      room.targetWords.push(room.targetWord);
      room.timeRemaining = room.roundDuration || 90;
    }
    
    room.roundStartTime = Date.now();
    room.lastActivity = Date.now();

    console.log(`[RoomManager] 🎮 ${isNewMatch ? 'New Match Round 1' : `Round ${room.currentRound}`} started for room ${roomId}. Secret Target: [HIDDEN]`);

    if (isNewMatch) {
      room.previousMatchScores = {};
      for (const [pid, p] of room.players.entries()) {
        room.previousMatchScores[pid] = p.score;
      }
    }

    // Oyuncu tur durumlarını sıfırla (yeni maçsa toplam puanı da sıfırla)
    const redPlayers: string[] = [];
    const bluePlayers: string[] = [];
    const greenPlayers: string[] = [];
    const yellowPlayers: string[] = [];
    
    for (const p of room.players.values()) {
      if (isNewMatch || room.gameMode === 'WORD_RUSH' || room.gameMode === 'SURVIVAL' || room.gameMode === 'RELAY_RACE') {
        p.score = 0;
        p.wordRushScore = 0;
        p.wordRushTotalGuesses = 0;
        p.lastWordRushSolveTime = 0;
        p.currentWordIndex = 0;
        p.isEliminated = false;
        p.survivalTimeRemaining = room.roundDuration || 60;
        p.survivalTotalTime = 0;
        p.isSpectator = false;
        if (!p.team && (room.gameMode === 'RELAY_RACE' || room.isTeamPlay)) {
          p.team = ['RED', 'BLUE', 'GREEN', 'YELLOW'][Math.floor(Math.random() * 4)] as TeamName;
        }
      }
      p.matrix = Array.from({ length: room.maxGuesses }, () => Array(5).fill('empty'));
      p.guessedWords = [];
      p.attemptsCount = 0;
      p.hasSolved = false;
      p.finishTimestamp = null;
      p.roundScore = 0;
      
      if ((room.gameMode === 'RELAY_RACE' || room.isTeamPlay) && p.team === 'RED') redPlayers.push(p.id);
      if ((room.gameMode === 'RELAY_RACE' || room.isTeamPlay) && p.team === 'BLUE') bluePlayers.push(p.id);
      if ((room.gameMode === 'RELAY_RACE' || room.isTeamPlay) && p.team === 'GREEN') greenPlayers.push(p.id);
      if ((room.gameMode === 'RELAY_RACE' || room.isTeamPlay) && p.team === 'YELLOW') yellowPlayers.push(p.id);
    }
    
    if (room.gameMode === 'RELAY_RACE' || room.isTeamPlay) {
      const now = Date.now();
      room.teams = {
        RED: {
          players: redPlayers,
          board: Array.from({ length: room.maxGuesses }, () => Array(5).fill('empty')),
          guessedWords: [],
          currentTurnPlayerId: redPlayers.length > 0 ? redPlayers[0] : null,
          turnExpiresAt: redPlayers.length > 0 ? now + 15000 : null,
          hasSolved: false,
          score: isNewMatch ? 0 : (room.teams?.RED.score || 0),
          attemptsCount: 0
        },
        BLUE: {
          players: bluePlayers,
          board: Array.from({ length: room.maxGuesses }, () => Array(5).fill('empty')),
          guessedWords: [],
          currentTurnPlayerId: bluePlayers.length > 0 ? bluePlayers[0] : null,
          turnExpiresAt: bluePlayers.length > 0 ? now + 15000 : null,
          hasSolved: false,
          score: isNewMatch ? 0 : (room.teams?.BLUE.score || 0),
          attemptsCount: 0
        },
        GREEN: {
          players: greenPlayers,
          board: Array.from({ length: room.maxGuesses }, () => Array(5).fill('empty')),
          guessedWords: [],
          currentTurnPlayerId: greenPlayers.length > 0 ? greenPlayers[0] : null,
          turnExpiresAt: greenPlayers.length > 0 ? now + 15000 : null,
          hasSolved: false,
          score: isNewMatch ? 0 : (room.teams?.GREEN?.score || 0),
          attemptsCount: 0
        },
        YELLOW: {
          players: yellowPlayers,
          board: Array.from({ length: room.maxGuesses }, () => Array(5).fill('empty')),
          guessedWords: [],
          currentTurnPlayerId: yellowPlayers.length > 0 ? yellowPlayers[0] : null,
          turnExpiresAt: yellowPlayers.length > 0 ? now + 15000 : null,
          hasSolved: false,
          score: isNewMatch ? 0 : (room.teams?.YELLOW?.score || 0),
          attemptsCount: 0
        }
      };
    }

    if (room.gameMode === 'DUEL') {
      const pIds = Array.from(room.players.keys());
      let starter = pIds[0];
      if (isNewMatch) {
        starter = pIds[Math.floor(Math.random() * pIds.length)];
      } else if (room.duelState?.roundStarterPlayerId) {
        starter = pIds.find(id => id !== room.duelState!.roundStarterPlayerId) || pIds[0];
      }
      
      const prevScores = isNewMatch ? {} : (room.duelState?.duelScores || {});
      if (isNewMatch) {
        for (const pid of pIds) prevScores[pid] = 0;
      }
      
      room.duelState = {
        board: Array.from({ length: 6 }, () => Array(5).fill('empty')),
        guessedWords: [],
        currentTurnPlayerId: starter,
        roundStarterPlayerId: starter,
        turnExpiresAt: Date.now() + 20000,
        duelScores: prevScores
      };
    }

    // Senkron sayaç başlat
    this.startPlayingTimer(roomId);
    return { room };
  }

  private startPlayingTimer(roomId: string): void {
    const timer = setInterval(() => {
      const currentRoom = this.rooms.get(roomId);
      if (!currentRoom || currentRoom.status !== 'PLAYING') {
        this.clearTimer(roomId);
        return;
      }

      if (currentRoom.gameMode === 'SURVIVAL') {
        let aliveCount = 0;
        let activePlayersCount = 0;
        for (const p of currentRoom.players.values()) {
          if (p.isSpectator) continue;
          activePlayersCount++;
          if (!p.isEliminated) {
            p.survivalTotalTime = (p.survivalTotalTime || 0) + 1;
            p.survivalTimeRemaining = (p.survivalTimeRemaining || 0) - 1;
            if (p.survivalTimeRemaining <= 0) {
              p.isEliminated = true;
              p.survivalTimeRemaining = 0;
            } else {
              aliveCount++;
            }
          }
        }
        
        if (this.io) {
          this.publishRoom(currentRoom);
        }

        if (aliveCount <= (activePlayersCount > 1 ? 1 : 0)) {
           console.log(`[RoomManager] ⏱️ Survival over for room ${roomId}`);
           this.endRound(roomId);
        }
      } else {
        currentRoom.timeRemaining -= 1;
        
        if (currentRoom.gameMode === 'RELAY_RACE' && currentRoom.teams) {
          const now = Date.now();
          let teamUpdated = false;
          // Check RED team turn timeout
          if (currentRoom.teams.RED.currentTurnPlayerId && currentRoom.teams.RED.turnExpiresAt && now >= currentRoom.teams.RED.turnExpiresAt && !currentRoom.teams.RED.hasSolved) {
            this.passRelayTurn(currentRoom, 'RED');
            teamUpdated = true;
          }
          // Check BLUE team turn timeout
          if (currentRoom.teams.BLUE.currentTurnPlayerId && currentRoom.teams.BLUE.turnExpiresAt && now >= currentRoom.teams.BLUE.turnExpiresAt && !currentRoom.teams.BLUE.hasSolved) {
            this.passRelayTurn(currentRoom, 'BLUE');
            teamUpdated = true;
          }
          
          if (teamUpdated && this.io) {
            this.publishRoom(currentRoom);
          }
        }
        
        if (currentRoom.gameMode === 'DUEL' && currentRoom.duelState) {
          const now = Date.now();
          if (currentRoom.duelState.turnExpiresAt && now >= currentRoom.duelState.turnExpiresAt) {
            const pIds = Array.from(currentRoom.players.keys());
            const loserId = currentRoom.duelState.currentTurnPlayerId;
            const winnerId = pIds.find(id => id !== loserId);
            if (winnerId) {
              currentRoom.duelState.duelScores[winnerId] = (currentRoom.duelState.duelScores[winnerId] || 0) + 1;
            }
            console.log(`[RoomManager] ⏱️ Duel Turn Timeout for room ${roomId}`);
            this.endRound(roomId);
            return;
          }
        }

        if (currentRoom.timeRemaining <= 0) {
          console.log(`[RoomManager] ⏱️ Time up for room ${roomId}`);
          this.endRound(roomId);
        } else if (this.io) {
          this.io.to(roomId).emit('time_tick', { timeRemaining: currentRoom.timeRemaining });
        }
      }
    }, 1000);

    this.timers.set(roomId, timer);
  }

  public passRelayTurn(room: Room, teamName: TeamName) {
    if (!room.teams) return;
    const team = room.teams[teamName];
    if (team.hasSolved) return;

    // Bul takımdaki tüm oyuncuları sıraya diz
    const teamPlayers = team.players;
    if (teamPlayers.length === 0) return;

    const currentIndex = teamPlayers.findIndex(pid => pid === team.currentTurnPlayerId);
    let nextIndex = 0;
    if (currentIndex !== -1 && currentIndex + 1 < teamPlayers.length) {
      nextIndex = currentIndex + 1;
    }

    team.currentTurnPlayerId = teamPlayers[nextIndex];
    team.turnExpiresAt = Date.now() + 15000;
  }

  /**
   * Tahmin Gönderme & Anti-Cheat Doğrulama
   */
  public processGuess(roomId: string, socketId: string, guessWord: string, rowIndex: number): {
    success: boolean;
    validation?: ValidationResult;
    room?: Room;
    error?: string;
  } {
    const room = this.rooms.get(roomId);
    if (!room) return { success: false, error: 'Oda bulunamadı.' };
    if (room.status !== 'PLAYING') return { success: false, error: 'Oyun şu an aktif değil.' };

    const player = room.players.get(socketId);
    if (!player) return { success: false, error: 'Oyuncu bulunamadı.' };
    
    // Relay Race Mode kontrolleri
    let teamState = null;
    let actualAttemptsCount = player.attemptsCount;
    let actualGuessedWords = player.guessedWords;
    let actualMatrix = player.matrix;

    if (room.gameMode === 'RELAY_RACE') {
      if (!player.team || !room.teams) return { success: false, error: 'Takım bulunamadı.' };
      teamState = room.teams[player.team];
      
      if (teamState.currentTurnPlayerId !== socketId) {
        return { success: false, error: 'Şu an sizin sıranız değil.' };
      }
      if (teamState.hasSolved) {
        return { success: false, error: 'Takımınız bu kelimeyi zaten buldu.' };
      }
      
      actualAttemptsCount = teamState.attemptsCount;
      actualGuessedWords = teamState.guessedWords;
      actualMatrix = teamState.board;
      
      // Tahmin edilen index kontrolü (takım tahtasında rowIndex)
      if (rowIndex !== actualAttemptsCount) {
         return { success: false, error: 'Senkronizasyon hatası.' };
      }
    } else if (room.gameMode === 'DUEL' && room.duelState) {
      if (room.duelState.currentTurnPlayerId !== socketId) {
        return { success: false, error: 'Şu an sizin sıranız değil.' };
      }
      actualAttemptsCount = room.duelState.guessedWords.length;
      actualGuessedWords = room.duelState.guessedWords;
      actualMatrix = room.duelState.board;
      
      if (rowIndex !== actualAttemptsCount) {
         return { success: false, error: 'Senkronizasyon hatası.' };
      }
    } else {
      if (player.finishTimestamp !== null) return { success: false, error: 'Bu tur için tahmin hakkınız tamamlandı.' };
      if (rowIndex !== player.attemptsCount) {
         return { success: false, error: 'Senkronizasyon hatası.' };
      }
    }

    // Hard Mode Validation
    if (room.isHardMode && actualAttemptsCount > 0) {
      const prevWord = actualGuessedWords[actualAttemptsCount - 1];
      const prevColors = actualMatrix[actualAttemptsCount - 1];
      
      const currentNorm = InputValidator.validateGuessWord(guessWord, room.language).normalized;
      const prevNorm = InputValidator.validateGuessWord(prevWord, room.language).normalized;

      for (let i = 0; i < 5; i++) {
        if (prevColors[i] === 'correct' && currentNorm[i] !== prevNorm[i]) {
          return { success: false, error: `${i + 1}. harf '${prevNorm[i]}' olmalıdır (Zor Mod).` };
        }
        if (prevColors[i] === 'present' && !currentNorm.includes(prevNorm[i])) {
          return { success: false, error: `Tahmininiz '${prevNorm[i]}' harfini içermelidir (Zor Mod).` };
        }
      }
    }

    // Word Rush ve Survival için hedef kelime farklı (havuzdan)
    let targetWord = room.targetWord;
    if (room.gameMode === 'WORD_RUSH' || room.gameMode === 'SURVIVAL') {
      const wIndex = player.currentWordIndex || 0;
      targetWord = room.targetWords ? room.targetWords[wIndex] : room.targetWord;
    }  
    const validation = this.validator.evaluateGuess(targetWord, guessWord, room.language);
    if (!validation.isValidWord) {
      return { success: false, error: validation.errorMessage || 'Geçersiz kelime.' };
    }

    let returnedColors = validation.colors;
    let counts = undefined;

    const actualColors = [...validation.colors];

    if (room.difficulty === 'HARDCORE') {
      counts = { correct: 0, present: 0, absent: 0 };
      for (const color of actualColors) {
        if (color === 'correct') counts.correct++;
        else if (color === 'present') counts.present++;
        else if (color === 'absent') counts.absent++;
      }
      player.hardcoreCounts = player.hardcoreCounts || [];
      player.hardcoreCounts[rowIndex] = counts;
      
      // Sadece istemciye döndürülen cevabı maskele
      returnedColors = Array(5).fill('empty');
      (validation as any).colors = returnedColors; // Client response için
      (validation as any).hardcoreCounts = counts;
    }

    // Matrisi ve deneme sayısını güncelle (Sunucuda GERÇEK renkleri sakla)
    if (room.gameMode === 'RELAY_RACE' && teamState) {
      teamState.board[rowIndex] = actualColors;
      teamState.guessedWords[rowIndex] = guessWord;
      teamState.attemptsCount += 1;
    } else if (room.gameMode === 'DUEL' && room.duelState) {
      room.duelState.board[rowIndex] = validation.colors;
      room.duelState.guessedWords[rowIndex] = guessWord;
    } else {
      player.matrix[rowIndex] = actualColors;
      player.guessedWords[rowIndex] = guessWord;
      player.attemptsCount += 1;
      if (room.gameMode === 'WORD_RUSH') {
        player.wordRushTotalGuesses = (player.wordRushTotalGuesses || 0) + 1;
      }
    }
    
    // Survival bonus time (Gerçek renklerle hesapla)
    let bonusTime = 0;
    if (room.gameMode === 'SURVIVAL' && !player.isEliminated) {
      for (const color of actualColors) {
        if (color === 'correct') bonusTime += 3;
        else if (color === 'present') bonusTime += 1;
      }
      player.survivalTimeRemaining = (player.survivalTimeRemaining || 0) + bonusTime;
    }

    room.lastActivity = Date.now();

    let shouldResetBoard = false;

    if (validation.isSolved) {
      if (room.gameMode === 'WORD_RUSH' || room.gameMode === 'SURVIVAL') {
        if (room.gameMode === 'WORD_RUSH') player.wordRushScore = (player.wordRushScore || 0) + 1;
        else player.score = (player.score || 0) + 1;
        
        player.currentWordIndex = (player.currentWordIndex || 0) + 1;
        player.lastWordRushSolveTime = Date.now();
        player.attemptsCount = 0;
        player.matrix = Array.from({ length: room.maxGuesses }, () => Array(5).fill('empty'));
        player.guessedWords = [];
        shouldResetBoard = true;
      } else if (room.gameMode === 'RELAY_RACE' && teamState) {
        teamState.hasSolved = true;
        teamState.finishTimestamp = Date.now();
        // Tur sonu kontrolü
      } else if (room.gameMode === 'DUEL' && room.duelState) {
        room.duelState.duelScores[socketId] = (room.duelState.duelScores[socketId] || 0) + 1;
        player.hasSolved = true;
        player.roundScore = 1;
        player.finishTimestamp = Date.now();
        this.endRound(roomId);
        return { success: true, validation, room };
      } else {
        player.hasSolved = true;
        player.finishTimestamp = Date.now();
      }
    } else if (rowIndex === room.maxGuesses - 1) {
      // hak doldu ve bilinemedi
      if (room.gameMode === 'WORD_RUSH' || room.gameMode === 'SURVIVAL') {
        validation.failedWord = targetWord;
        player.currentWordIndex = (player.currentWordIndex || 0) + 1;
        player.attemptsCount = 0;
        player.matrix = Array.from({ length: room.maxGuesses }, () => Array(5).fill('empty'));
        player.guessedWords = [];
        shouldResetBoard = true;
        
        if (room.gameMode === 'SURVIVAL' && player.survivalTimeRemaining !== undefined) {
          player.survivalTimeRemaining = Math.max(0, player.survivalTimeRemaining - 15);
        }
      } else if (room.gameMode === 'RELAY_RACE' && teamState) {
        teamState.hasSolved = false; // Bulunamadı ama bitti
        teamState.finishTimestamp = Date.now();
      } else if (room.gameMode === 'DUEL' && room.duelState) {
        player.hasSolved = false;
        player.roundScore = 0;
        player.finishTimestamp = Date.now();
        this.endRound(roomId);
        return { success: true, validation, room };
      } else {
        player.hasSolved = false;
        player.finishTimestamp = Date.now();
      }
    } else {
      if (room.gameMode === 'DUEL' && room.duelState) {
        const pIds = Array.from(room.players.keys());
        room.duelState.currentTurnPlayerId = pIds.find(id => id !== socketId) || socketId;
        room.duelState.turnExpiresAt = Date.now() + 20000;
      }
    }
    
    // Relay Race sırasını geçir
    if (room.gameMode === 'RELAY_RACE' && player.team) {
      this.passRelayTurn(room, player.team);
    }

    // Tüm oyuncuların bitirip bitirmediğini kontrol et
    if (room.gameMode === 'RELAY_RACE') {
       const activeTeams = Object.values(room.teams || {}).filter(t => t.players.length > 0);
       const allActiveTeamsFinished = activeTeams.length > 0 && activeTeams.every(t => t.hasSolved || t.attemptsCount === room.maxGuesses);

       if (allActiveTeamsFinished) {
           this.endRound(roomId);
       }
    } else if (room.gameMode !== 'WORD_RUSH' && room.gameMode !== 'SURVIVAL' && room.gameMode !== 'DUEL') {
      this.checkAllPlayersFinished(roomId);
    }

    return {
      success: true,
      validation: { ...validation, shouldResetBoard, bonusTime },
      room
    };
  }

  /**
   * Tüm oyuncular tamamladı mı kontrolü
   */
  private checkAllPlayersFinished(roomId: string) {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'PLAYING') return;
    if (room.isDaily) return; // Günün Kelimesi modu GAME_OVER'a geçmez, odada kalır

    let allFinished = true;
    for (const p of room.players.values()) {
      if (p.isSpectator) continue;
      if (room.gameMode === 'SECRET_WORD' && room.roundOwners?.[room.currentRound] === p.id) continue;
      if (p.finishTimestamp === null) {
        allFinished = false;
        break;
      }
    }

    if (allFinished) {
      console.log(`[RoomManager] 🏁 All players finished in room ${roomId}. Ending round.`);
      this.endRound(roomId);
    }
  }

  /**
   * Turu Sonlandır ve AGENTS.md Puanlama Hiyerarşisini Uygula
   */
  public endRound(roomId: string) {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'PLAYING') return;

    this.clearTimer(roomId);

    if (room.gameMode === 'WORD_RUSH' || room.gameMode === 'SURVIVAL') {
      room.status = 'GAME_OVER';
      for (const p of room.players.values()) {
        if (room.gameMode === 'WORD_RUSH') {
           p.score = p.wordRushScore || 0;
        }
      }
    } else if (room.gameMode === 'DUEL' && room.duelState) {
      for (const p of room.players.values()) {
        p.score = room.duelState.duelScores[p.id] || 0;
      }
    } else {
      if (room.gameMode === 'RELAY_RACE' && room.teams) {
        for (const team of Object.values(room.teams)) {
          if (team.hasSolved) {
            const base = 40;
            const attemptBonus = Math.max(0, (room.maxGuesses - team.attemptsCount + 1) * 5); 
            
            const timeTakenMs = (team.finishTimestamp || Date.now()) - room.roundStartTime;
            const timeTakenSec = Math.floor(timeTakenMs / 1000);
            const timeRemainingSec = Math.max(0, room.roundDuration - timeTakenSec);
            const timeBonus = Math.round((timeRemainingSec / room.roundDuration) * 30);
            
            const awardedPoints = base + attemptBonus + timeBonus;
            team.roundScore = awardedPoints;
            team.score += awardedPoints;
          } else {
            const foundGreens = new Set<number>();
            const foundYellows = new Set<string>();

            for (let i = 0; i < team.attemptsCount; i++) {
              const guess = team.guessedWords[i];
              const colors = team.board[i];
              if (!guess || !colors) continue;
              for (let j = 0; j < 5; j++) {
                if (colors[j] === 'correct') {
                  foundGreens.add(j);
                } else if (colors[j] === 'present') {
                  foundYellows.add(guess[j]);
                }
              }
            }

            const greenPoints = foundGreens.size * 5;
            const yellowPoints = foundYellows.size * 2;
            const awardedPoints = greenPoints + yellowPoints;
            team.roundScore = awardedPoints;
            team.score += awardedPoints;
          }
        }
      } else {
        for (const p of room.players.values()) {
          if (p.hasSolved) {
            const base = 40;
            const attemptBonus = Math.max(0, (room.maxGuesses - p.attemptsCount + 1) * 5); 
            
            const timeTakenMs = (p.finishTimestamp || Date.now()) - room.roundStartTime;
            const timeTakenSec = Math.floor(timeTakenMs / 1000);
            const timeRemainingSec = Math.max(0, room.roundDuration - timeTakenSec);
            const timeBonus = Math.round((timeRemainingSec / room.roundDuration) * 30);
            
            const awardedPoints = room.isDaily ? 0 : base + attemptBonus + timeBonus;
            p.roundScore = awardedPoints;
            p.score += awardedPoints;
          } else {
            const foundGreens = new Set<number>(); // Doğru bilinen pozisyon indeksleri
            const foundYellows = new Set<string>(); // Doğru bilinen ama yeri yanlış olan harfler

            for (let i = 0; i < p.attemptsCount; i++) {
              const guess = p.guessedWords[i];
              const colors = p.matrix[i];
              
              if (!guess || !colors) continue;
              
              for (let j = 0; j < 5; j++) {
                if (colors[j] === 'correct') {
                  foundGreens.add(j);
                } else if (colors[j] === 'present') {
                  foundYellows.add(guess[j]);
                }
              }
            }

            const greenPoints = foundGreens.size * 5;
            const yellowPoints = foundYellows.size * 2;
            
            const awardedPoints = room.isDaily ? 0 : greenPoints + yellowPoints;
            p.roundScore = awardedPoints;
            p.score += awardedPoints;
          }
        }
        
        // Klasik takım modunda takımın toplam puanı, oyuncularının toplam puanlarının ortalamasıdır
        if (room.isTeamPlay && room.teams) {
          for (const team of Object.values(room.teams)) {
            if (team.players.length > 0) {
              let teamTotalScore = 0;
              let teamTotalRoundScore = 0;
              for (const pId of team.players) {
                const player = room.players.get(pId);
                if (player) {
                  teamTotalScore += player.score;
                  teamTotalRoundScore += player.roundScore;
                }
              }
              team.score = Math.round(teamTotalScore / team.players.length);
              team.roundScore = Math.round(teamTotalRoundScore / team.players.length);
            }
          }
        }
      }
    }

    if (room.gameMode === 'SECRET_WORD') {
      const ownerId = room.roundOwners?.[room.currentRound];
      const owner = ownerId ? room.players.get(ownerId) : null;
      if (owner) {
        let finders = 0;
        let nonFinders = 0;
        let totalAttemptsOfFinders = 0;
        
        for (const p of room.players.values()) {
          if (p.id === ownerId) continue;
          if (p.hasSolved) {
            finders++;
            totalAttemptsOfFinders += p.attemptsCount;
          } else {
            nonFinders++;
          }
        }
        
        const guesserCount = Math.max(1, room.players.size - 1);
        const minFindersRequired = 1; // Kelime en az 1 kişi tarafından bilinmeli
        if (finders < minFindersRequired) {
          owner.roundScore = -50;
          owner.score -= 50;
        } else {
          // Maksimum ödül 100 puan. En az 1 kişi bilmek zorunda olduğu için max bilemeyen = guesserCount - 1
          let totalBonus = 0;
          if (guesserCount > 1) {
            const maxFailsAllowed = guesserCount - 1;
            totalBonus = Math.round(nonFinders * (100 / maxFailsAllowed));
          }
          owner.roundScore = totalBonus;
          owner.score += totalBonus;
        }
      }
    }

    let isGameOver = room.currentRound >= 5 || room.gameMode === 'WORD_RUSH' || room.gameMode === 'SURVIVAL' || room.isDaily;
    if (room.gameMode === 'SECRET_WORD') {
      isGameOver = room.currentRound >= (room.totalRounds || room.players.size);
    }
    room.status = isGameOver ? 'GAME_OVER' : 'ROUND_END';

    // DUEL Tie-breaker check
    if (room.gameMode === 'DUEL' && room.currentRound >= 5 && room.duelState) {
      const scores = Object.values(room.duelState.duelScores);
      if (scores.length === 2 && scores[0] === scores[1]) {
        // Beraberlik var, ekstra tur oynanacak
        room.status = 'ROUND_END';
      }
    }
    room.lastActivity = Date.now();

    console.log(`[RoomManager] 🏆 Round ${room.currentRound} ended. Revealed solution: ${room.targetWord}`);

    if (this.io) {
      this.io.to(roomId).emit('round_ended', {
        targetWord: room.targetWord,
        room: this.serializeRoom(room),
        nextRoundStartTime: room.status === 'ROUND_END' ? Date.now() + 10000 : undefined
      });
      this.publishRoom(room);
      this.io.emit('public_rooms_updated', this.getPublicRooms());
    }

    if (room.status === 'ROUND_END') {
      // 10 saniye sonra otomatik olarak yeni turu başlat
      setTimeout(() => {
        const currentRoom = this.rooms.get(roomId);
        if (currentRoom && currentRoom.status === 'ROUND_END') {
          const result = this.startRound(roomId);
          if (!result.error && result.room && this.io) {
            this.publishRoom(result.room);
            this.io.to(roomId).emit('game_started');
            this.io.emit('public_rooms_updated', this.getPublicRooms());
          }
        }
      }, 10000);
    }
  }

  private clearTimer(roomId: string) {
    const timer = this.timers.get(roomId);
    if (timer) {
      clearInterval(timer);
      this.timers.delete(roomId);
    }
  }

  private gc() {
    const now = Date.now();
    for (const [id, room] of this.rooms.entries()) {
      const timeout = room.isDaily ? 24 * 60 * 60 * 1000 : (this.storage ? 60 * 60 * 1000 : 10 * 60 * 1000);
      if (now - room.lastActivity > timeout) {
        console.log(`[GC] Zombi oda temizlendi: ${id}`);
        this.clearTimer(id);
        this.rooms.delete(id);
        this.deletePersistedRoom(id);
      }
    }
  }

  public submitSecretWord(roomId: string, socketId: string, word: string): { room: Room | null, error?: string } {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'WORD_SELECTION') return { room: null, error: 'Oda şu an kelime seçim aşamasında değil.' };
    
    const player = room.players.get(socketId);
    if (!player) return { room: null, error: 'Oyuncu bulunamadı.' };

    const cleanWord = word.trim().toLocaleUpperCase(room.language === 'TR' ? 'tr-TR' : 'en-US');
    if (!this.dictionaryEngine.isValidWord(cleanWord, room.language)) {
      return { room: null, error: room.language === 'TR' ? 'Girilen kelime sözlükte bulunamadı.' : 'Word not found in dictionary.' };
    }

    player.secretWord = cleanWord;

    let allSubmitted = true;
    for (const p of room.players.values()) {
      if (!p.secretWord) {
        allSubmitted = false;
        break;
      }
    }

    if (allSubmitted) {
      this.transitionToRoundSelection(roomId);
    }

    return { room };
  }

  private handleSecretWordSelectionTick(roomId: string) {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'WORD_SELECTION') {
      this.clearTimer(roomId);
      return;
    }

    room.timeRemaining -= 1;
    if (room.timeRemaining <= 0) {
      for (const p of room.players.values()) {
        if (!p.secretWord) {
          p.secretWord = this.dictionaryEngine.getRandomTargetWord(room.language);
        }
      }
      this.transitionToRoundSelection(roomId);
    } else if (this.io) {
      this.io.to(roomId).emit('time_tick', { timeRemaining: room.timeRemaining });
    }
  }

  private transitionToRoundSelection(roomId: string) {
    const room = this.rooms.get(roomId);
    if (!room) return;
    this.clearTimer(roomId);

    room.status = 'ROUND_SELECTION';
    room.timeRemaining = 15; // Give them 15 seconds each
    
    let sortedPlayers: Player[];
    if (room.previousMatchScores && Object.keys(room.previousMatchScores).length > 0) {
      sortedPlayers = Array.from(room.players.values()).sort((a, b) => {
        const scoreA = room.previousMatchScores![a.id] || 0;
        const scoreB = room.previousMatchScores![b.id] || 0;
        return scoreB - scoreA;
      });
    } else {
      sortedPlayers = Array.from(room.players.values()).sort(() => Math.random() - 0.5);
    }

    room.roundSelectionOrder = sortedPlayers.map(p => p.id);
    room.currentSelectorIndex = 0;
    room.roundOwners = {};

    if (room.roundSelectionOrder.length <= 1) {
      // Sadece 1 oyuncu varsa direkt otomatik ata ve baslat
      const lastPlayerId = room.roundSelectionOrder[0];
      if (lastPlayerId) {
        const player = room.players.get(lastPlayerId);
        if (player) {
          room.roundOwners[1] = lastPlayerId;
          player.selectedRound = 1;
        }
      }
      room.currentSelectorIndex = 1;
      this.startRound(roomId);
      if (this.io) {
        this.publishRoom(room);
        this.io.to(roomId).emit('game_started');
      }
      return;
    }

    room.lastActivity = Date.now();
    const timer = setInterval(() => this.handleRoundSelectionTick(roomId), 1000);
    this.timers.set(roomId, timer);

    if (this.io) {
      this.publishRoom(room);
    }
  }

  public selectRoundSlot(roomId: string, socketId: string, slotIndex: number): { room: Room | null, error?: string } {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'ROUND_SELECTION') return { room: null, error: 'Şu an tur seçim aşamasında değiliz.' };
    
    const order = room.roundSelectionOrder || [];
    const currentIndex = room.currentSelectorIndex || 0;
    const activePlayerId = order[currentIndex];
    
    if (socketId !== activePlayerId) {
      return { room: null, error: 'Şu an sıra sizde değil.' };
    }

    if (!room.roundOwners) room.roundOwners = {};
    if (room.roundOwners[slotIndex]) {
      return { room: null, error: 'Bu tur zaten seçilmiş.' };
    }

    const player = room.players.get(socketId);
    if (player) player.selectedRound = slotIndex;
    room.roundOwners[slotIndex] = socketId;

    this.advanceRoundSelection(roomId);
    return { room };
  }

  private handleRoundSelectionTick(roomId: string) {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'ROUND_SELECTION') {
      this.clearTimer(roomId);
      return;
    }

    room.timeRemaining -= 1;
    if (room.timeRemaining <= 0) {
      const order = room.roundSelectionOrder || [];
      const currentIndex = room.currentSelectorIndex || 0;
      const activePlayerId = order[currentIndex];
      
      const player = room.players.get(activePlayerId);
      if (player && room.roundOwners) {
        for (let i = 1; i <= (room.totalRounds || room.players.size); i++) {
          if (!room.roundOwners[i]) {
            room.roundOwners[i] = activePlayerId;
            player.selectedRound = i;
            break;
          }
        }
      }
      this.advanceRoundSelection(roomId);
    } else if (this.io) {
      this.io.to(roomId).emit('time_tick', { timeRemaining: room.timeRemaining });
    }
  }

  private advanceRoundSelection(roomId: string) {
    const room = this.rooms.get(roomId);
    if (!room) return;
    
    room.currentSelectorIndex = (room.currentSelectorIndex || 0) + 1;
    
    if (room.roundSelectionOrder && room.currentSelectorIndex === room.roundSelectionOrder.length - 1) {
      // Son oyuncu kaldYYYnda kalan son boY turu otomatik ata
      const lastPlayerId = room.roundSelectionOrder[room.currentSelectorIndex];
      const player = room.players.get(lastPlayerId);
      if (player && room.roundOwners) {
        for (let i = 1; i <= (room.totalRounds || room.players.size); i++) {
          if (!room.roundOwners[i]) {
            room.roundOwners[i] = lastPlayerId;
            player.selectedRound = i;
            break;
          }
        }
      }
      room.currentSelectorIndex++; // Son oyuncuyu da ge
    }

    if (room.currentSelectorIndex >= (room.roundSelectionOrder?.length || 0)) {
      this.clearTimer(roomId);
      this.startRound(roomId);
      if (this.io) {
        this.publishRoom(room);
        this.io.to(roomId).emit('game_started');
      }
    } else {
      room.timeRemaining = 15;
      if (this.io) {
        this.publishRoom(room);
      }
    }
  }

  /**
   * Socket'e gönderilirken private sessionToken ve canlı tur sırasında targetWord gizlenir
   */
  public publishRoom(room: Room): void {
    this.persistRoom(room);
    for (const playerId of room.players.keys()) {
      this.io?.to(playerId).emit('room_updated', this.serializeRoom(room, playerId));
    }
  }

  public serializeRoom(room: Room, viewerId?: string) {
    const revealTargetWord = room.status === 'ROUND_END' || room.status === 'GAME_OVER';
    const serializedPlayers: any = {};
    for (const [key, val] of room.players.entries()) {
      serializedPlayers[key] = {
        id: val.id,
        nickname: val.nickname,
        score: val.score,
        roundScore: val.roundScore,
        attemptsCount: val.attemptsCount,
        hasSolved: val.hasSolved,
        finishTimestamp: val.finishTimestamp,
        isHost: val.isHost,
        color: val.color,
        matrix: (room.difficulty === 'HARDCORE' && room.status === 'PLAYING') 
          ? val.matrix.map(row => Array(5).fill('empty')) 
          : val.matrix,
        guessedWords: revealTargetWord || key === viewerId ? val.guessedWords : undefined,
        wordRushScore: val.wordRushScore,
        wordRushTotalGuesses: val.wordRushTotalGuesses,
        lastWordRushSolveTime: val.lastWordRushSolveTime,
        survivalTimeRemaining: val.survivalTimeRemaining,
        survivalTotalTime: val.survivalTotalTime,
        isEliminated: val.isEliminated,
        isSpectator: val.isSpectator,
        team: val.team,
        currentWordIndex: val.currentWordIndex,
        hardcoreCounts: val.hardcoreCounts,
        hasSubmittedSecretWord: Boolean(val.secretWord),
        selectedRound: val.selectedRound
      };
    }

    // Anti-Cheat: Hedef kelime sadece tur veya maç bittiğinde ifşa edilir

    return {
      id: room.id,
      isPublic: room.isPublic,
      language: room.language,
      isHardMode: room.isHardMode,
      difficulty: room.difficulty,
      isTeamPlay: room.isTeamPlay,
      chatEnabled: room.chatEnabled,
      gameMode: room.gameMode,
      isDaily: room.isDaily,
      status: room.status,
      currentRound: room.currentRound,
      roundDuration: room.roundDuration || 90,
      timeRemaining: room.timeRemaining,
      maxGuesses: room.maxGuesses,
      targetWord: revealTargetWord ? room.targetWord : '',
      targetWords: room.status === 'GAME_OVER' ? room.targetWords : undefined,
      availableColors: room.availableColors,
      totalRounds: room.totalRounds,
      roundSelectionOrder: room.roundSelectionOrder,
      currentSelectorIndex: room.currentSelectorIndex,
      roundOwners: room.roundOwners,
      players: serializedPlayers,
      teams: room.teams
        ? Object.fromEntries(
            Object.entries(room.teams).map(([teamName, tState]) => [
              teamName,
              {
                ...tState,
                guessedWords: revealTargetWord || room.players.get(viewerId ?? '')?.team === teamName
                  ? tState.guessedWords : [],
                board: (room.difficulty === 'HARDCORE' && room.status === 'PLAYING') 
                  ? tState.board.map(row => Array(5).fill('empty')) 
                  : tState.board
              }
            ])
          )
        : undefined,
      duelState: room.duelState
    };
  }
}
