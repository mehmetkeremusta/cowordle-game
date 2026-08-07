import { Room, Player, TileColor } from '../models/types';
import { v4 as uuidv4 } from 'uuid';

const PALETTE = ['#F43F5E', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#06B6D4', '#EC4899', '#EAB308'];

export class RoomManager {
  private rooms: Map<string, Room> = new Map();

  constructor() {
    // 60 saniyede bir GC çalıştır (zombi odaları temizle)
    setInterval(() => this.gc(), 60000);
  }

  private generateRoomId(): string {
    let id;
    do {
      id = 'WDL-' + Math.floor(100 + Math.random() * 900);
    } while (this.rooms.has(id));
    return id;
  }

  public createRoom(nickname: string, socketId: string, isPublic: boolean, language: 'EN' | 'TR'): { room: Room, player: Player } {
    const roomId = this.generateRoomId();
    const availableColors = [...PALETTE];
    const color = availableColors.splice(Math.floor(Math.random() * availableColors.length), 1)[0];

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
      matrix: Array(6).fill(Array(5).fill('empty')),
    };

    const room: Room = {
      id: roomId,
      isPublic,
      language,
      status: 'LOBBY',
      currentRound: 0,
      targetWord: '',
      roundStartTime: 0,
      timeRemaining: 90,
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

    const color = room.availableColors.splice(Math.floor(Math.random() * room.availableColors.length), 1)[0];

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
      matrix: Array(6).fill(Array(5).fill('empty')),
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
          language: room.language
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

  public updateActivity(roomId: string) {
    const room = this.rooms.get(roomId);
    if (room) room.lastActivity = Date.now();
  }

  public updatePlayerMatrix(roomId: string, socketId: string, rowIndex: number, colors: TileColor[]): Room | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    const player = room.players.get(socketId);
    if (!player) return null;

    if (rowIndex >= 0 && rowIndex < 6) {
      player.matrix[rowIndex] = colors;
      player.attemptsCount = rowIndex + 1;
      room.lastActivity = Date.now();

      // Check if solved
      const isSolved = colors.every(c => c === 'correct');
      if (isSolved) {
        player.hasSolved = true;
        player.finishTimestamp = Date.now();
        // Base points based on attempts (60, 50, 40, 30, 20, 10)
        player.roundScore = (6 - rowIndex) * 10;
      } else if (rowIndex === 5) { // Failed (used 6 attempts)
        player.hasSolved = false;
        player.finishTimestamp = Date.now();
        player.roundScore = 0;
      }

      // Check if all players have finished
      if (room.status === 'PLAYING') {
        let allFinished = true;
        for (const p of room.players.values()) {
          if (!p.finishTimestamp) {
            allFinished = false;
            break;
          }
        }
        
        if (allFinished) {
          room.status = 'ROUND_END';
          for (const p of room.players.values()) {
            p.score += p.roundScore;
          }
        }
      }

      return room;
    }
    return null;
  }

  private gc() {
    const now = Date.now();
    for (const [id, room] of this.rooms.entries()) {
      // 10 dakika işlem görmeyen odaları temizle
      if (now - room.lastActivity > 10 * 60 * 1000) {
        console.log(`[GC] Zombi oda temizlendi: ${id}`);
        this.rooms.delete(id);
      }
    }
  }

  // Socket'e gönderilirken Map objesini düz JSON'a çevir ve private sessionToken'i gizle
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
        matrix: val.matrix
      };
    }
    return {
      id: room.id,
      isPublic: room.isPublic,
      language: room.language,
      status: room.status,
      currentRound: room.currentRound,
      timeRemaining: room.timeRemaining,
      availableColors: room.availableColors,
      players: serializedPlayers
    };
  }
}
