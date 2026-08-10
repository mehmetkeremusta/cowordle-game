import { Room, Player, TileColor } from '../models/types';
import { v4 as uuidv4 } from 'uuid';
import { DictionaryEngine } from '../engines/DictionaryEngine';
import { WordleValidator, ValidationResult } from '../engines/WordleValidator';
import { InputValidator } from '../security/InputValidator';
import { Server } from 'socket.io';

const PALETTE = ['#F43F5E', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#06B6D4', '#EC4899', '#EAB308'];

export class RoomManager {
  private rooms: Map<string, Room> = new Map();
  private timers: Map<string, NodeJS.Timeout> = new Map();
  private dictionaryEngine: DictionaryEngine;
  private validator: WordleValidator;
  private io?: Server;

  constructor() {
    this.dictionaryEngine = DictionaryEngine.getInstance();
    this.validator = new WordleValidator();
    // 60 saniyede bir GC çalıştır (zombi odaları temizle)
    setInterval(() => this.gc(), 60000);
  }

  public setIO(io: Server) {
    this.io = io;
  }

  private generateRoomId(): string {
    let id;
    do {
      id = 'WDL-' + Math.floor(100 + Math.random() * 900);
    } while (this.rooms.has(id));
    return id;
  }

  public createRoom(nickname: string, socketId: string, isPublic: boolean, language: 'EN' | 'TR', roundDuration: number = 90, maxGuesses: number = 6, isHardMode: boolean = false): { room: Room, player: Player } {
    const roomId = this.generateRoomId();
    const availableColors = [...PALETTE];
    const color = availableColors.splice(Math.floor(Math.random() * availableColors.length), 1)[0];
    const validDuration = [90, 120, 150].includes(roundDuration) ? roundDuration : 90;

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
    };

    const room: Room = {
      id: roomId,
      isPublic,
      isHardMode,
      language,
      status: 'LOBBY',
      currentRound: 0,
      targetWord: '',
      roundDuration: validDuration,
      roundStartTime: 0,
      timeRemaining: validDuration,
      maxGuesses,
      players: new Map([[socketId, host]]),
      availableColors,
      lastActivity: Date.now(),
    };

    this.rooms.set(roomId, room);
    return { room, player: host };
  }

  public joinRoom(roomId: string, nickname: string, socketId: string): { room: Room | null, player: Player | null, error?: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { room: null, player: null, error: 'Oda bulunamadı veya süresi dolmuş.' };
    if (room.players.size >= 8) return { room: null, player: null, error: 'Oda şu anda tam kapasite dolu.' };
    if (room.status !== 'LOBBY') return { room: null, player: null, error: 'Oyun devam ediyor, şu an katılamazsınız.' };

    // Prevent duplicate nicknames
    for (const p of room.players.values()) {
      if (p.nickname.toLowerCase() === nickname.toLowerCase()) {
        return { room: null, player: null, error: 'Bu kullanıcı adı odada zaten kullanılıyor.' };
      }
    }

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
    };

    room.players.set(socketId, player);
    room.lastActivity = Date.now();
    return { room, player };
  }

  public leaveRoom(roomId: string, socketId: string): Room | null {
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
        this.checkAllPlayersFinished(roomId);
      }
    }
    return room || null;
  }

  public getPublicRooms() {
    const publicRooms: any[] = [];
    for (const room of this.rooms.values()) {
      if (room.isPublic && room.status === 'LOBBY') {
        publicRooms.push({
          id: room.id,
          playersCount: room.players.size,
          language: room.language,
          roundDuration: room.roundDuration || 90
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
        const updatedRoom = this.leaveRoom(roomId, socketId);
        changes.push({ roomId, room: updatedRoom });
      }
    }
    return changes;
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

    this.clearTimer(roomId);

    // Yeni tur veya Yeni Maç ayarları
    const isNewMatch = room.status === 'GAME_OVER' || room.currentRound >= 5;
    room.status = 'PLAYING';
    if (isNewMatch) {
      room.currentRound = 1;
    } else {
      room.currentRound += 1;
    }
    room.targetWord = this.dictionaryEngine.getRandomTargetWord(room.language);
    room.roundStartTime = Date.now();
    room.timeRemaining = room.roundDuration || 90;
    room.lastActivity = Date.now();

    console.log(`[RoomManager] 🎮 ${isNewMatch ? 'New Match Round 1' : `Round ${room.currentRound}`} started for room ${roomId}. Secret Target: [HIDDEN]`);

    // Oyuncu tur durumlarını sıfırla (yeni maçsa toplam puanı da sıfırla)
    for (const p of room.players.values()) {
      if (isNewMatch) {
        p.score = 0;
      }
      p.hasSolved = false;
      p.finishTimestamp = null;
      p.attemptsCount = 0;
      p.roundScore = 0;
      p.matrix = Array.from({ length: room.maxGuesses }, () => Array(5).fill('empty'));
      p.guessedWords = [];
    }

    // 90 saniyelik senkron sayaç başlat
    const timer = setInterval(() => {
      const currentRoom = this.rooms.get(roomId);
      if (!currentRoom || currentRoom.status !== 'PLAYING') {
        this.clearTimer(roomId);
        return;
      }

      currentRoom.timeRemaining -= 1;

      if (currentRoom.timeRemaining <= 0) {
        console.log(`[RoomManager] ⏰ Time up for room ${roomId}`);
        this.endRound(roomId);
      } else if (this.io) {
        this.io.to(roomId).emit('time_tick', { timeRemaining: currentRoom.timeRemaining });
      }
    }, 1000);

    this.timers.set(roomId, timer);
    return { room };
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
    if (player.finishTimestamp !== null) return { success: false, error: 'Bu tur için tahmin hakkınız tamamlandı.' };

    // Hard Mode Validation
    if (room.isHardMode && player.attemptsCount > 0) {
      const prevWord = player.guessedWords[player.attemptsCount - 1];
      const prevColors = player.matrix[player.attemptsCount - 1];
      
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

    // Anti-Cheat: Sunucu tarafında iki geçişli renk doğrulaması
    const validation = this.validator.evaluateGuess(room.targetWord, guessWord, room.language);
    if (!validation.isValidWord) {
      return { success: false, error: validation.errorMessage || 'Geçersiz kelime.' };
    }

    // Matrisi ve deneme sayısını güncelle
    player.matrix[rowIndex] = validation.colors;
    player.guessedWords[rowIndex] = guessWord;
    player.attemptsCount = rowIndex + 1;
    room.lastActivity = Date.now();

    if (validation.isSolved) {
      player.hasSolved = true;
      player.finishTimestamp = Date.now();
    } else if (rowIndex === room.maxGuesses - 1) {
      // hak doldu ve bilinemedi
      player.hasSolved = false;
      player.finishTimestamp = Date.now();
    }

    // Tüm oyuncuların bitirip bitirmediğini kontrol et
    this.checkAllPlayersFinished(roomId);

    return {
      success: true,
      validation,
      room
    };
  }

  /**
   * Tüm oyuncular tamamladı mı kontrolü
   */
  private checkAllPlayersFinished(roomId: string) {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'PLAYING') return;

    let allFinished = true;
    for (const p of room.players.values()) {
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

    // YENİ PUANLAMA ALGORİTMASI
    // 1. Kelimeyi Bilenler: Base (40) + Attempt Bonus (max 30) + Time Bonus (max 30)
    // 2. Bilemeyenler: Yeşil Harf (5) + Sarı Harf (2)

    for (const p of room.players.values()) {
      if (p.hasSolved) {
        const base = 40;
        const attemptBonus = Math.max(0, (room.maxGuesses - p.attemptsCount + 1) * 5); 
        
        const timeTakenMs = (p.finishTimestamp || Date.now()) - room.roundStartTime;
        const timeTakenSec = Math.floor(timeTakenMs / 1000);
        const timeRemainingSec = Math.max(0, room.roundDuration - timeTakenSec);
        const timeBonus = Math.round((timeRemainingSec / room.roundDuration) * 30);
        
        const awardedPoints = base + attemptBonus + timeBonus;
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
        
        const awardedPoints = greenPoints + yellowPoints;
        p.roundScore = awardedPoints;
        p.score += awardedPoints;
      }
    }

    // 5 tur tamamlandıysa GAME_OVER, aksi halde ROUND_END
    room.status = room.currentRound >= 5 ? 'GAME_OVER' : 'ROUND_END';
    room.lastActivity = Date.now();

    console.log(`[RoomManager] 🏆 Round ${room.currentRound} ended. Revealed solution: ${room.targetWord}`);

    if (this.io) {
      this.io.to(roomId).emit('round_ended', {
        targetWord: room.targetWord,
        room: this.serializeRoom(room),
        nextRoundStartTime: room.status === 'ROUND_END' ? Date.now() + 10000 : undefined
      });
      this.io.to(roomId).emit('room_updated', this.serializeRoom(room));
      this.io.emit('public_rooms_updated', this.getPublicRooms());
    }

    if (room.status === 'ROUND_END') {
      // 10 saniye sonra otomatik olarak yeni turu başlat
      setTimeout(() => {
        const currentRoom = this.rooms.get(roomId);
        if (currentRoom && currentRoom.status === 'ROUND_END') {
          const result = this.startRound(roomId);
          if (!result.error && result.room && this.io) {
            this.io.to(roomId).emit('room_updated', this.serializeRoom(result.room));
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
      if (now - room.lastActivity > 10 * 60 * 1000) {
        console.log(`[GC] Zombi oda temizlendi: ${id}`);
        this.clearTimer(id);
        this.rooms.delete(id);
      }
    }
  }

  /**
   * Socket'e gönderilirken private sessionToken ve canlı tur sırasında targetWord gizlenir
   */
  public serializeRoom(room: Room) {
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
        matrix: val.matrix,
        guessedWords: val.guessedWords
      };
    }

    // Anti-Cheat: Hedef kelime sadece tur veya maç bittiğinde ifşa edilir
    const revealTargetWord = room.status === 'ROUND_END' || room.status === 'GAME_OVER';

    return {
      id: room.id,
      isPublic: room.isPublic,
      language: room.language,
      status: room.status,
      currentRound: room.currentRound,
      roundDuration: room.roundDuration || 90,
      timeRemaining: room.timeRemaining,
      maxGuesses: room.maxGuesses,
      targetWord: revealTargetWord ? room.targetWord : '',
      availableColors: room.availableColors,
      players: serializedPlayers
    };
  }
}
