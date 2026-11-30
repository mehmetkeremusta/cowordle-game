import { Room } from '../models/types';
import { IRoomStorage } from './IRoomStorage';
import { decodeRoom, encodeRoom } from './RoomCodec';

export class MemoryRoomStorage implements IRoomStorage {
  private rooms: Map<string, string> = new Map();
  private lockTails = new Map<string, Promise<void>>();
  private playerRooms = new Map<string, Set<string>>();

  async connect(): Promise<void> {
    // Memory storage is immediately available.
  }

  isReady(): boolean {
    return true;
  }

  async close(): Promise<void> {
    // Memory storage has no external connections to close.
  }

  async getRoom(roomId: string): Promise<Room | null> {
    const room = this.rooms.get(roomId);
    return room ? decodeRoom(room) : null;
  }

  async saveRoom(roomId: string, room: Room): Promise<void> {
    this.rooms.set(roomId, encodeRoom(room));
  }

  async deleteRoom(roomId: string): Promise<void> {
    this.rooms.delete(roomId);
  }

  async getAllRooms(): Promise<Room[]> {
    return Array.from(this.rooms.values()).map(decodeRoom);
  }

  async getPublicRooms(): Promise<Room[]> {
    return (await this.getAllRooms()).filter(room => room.isPublic && (room.status === 'LOBBY' || room.status === 'GAME_OVER'));
  }

  async addPlayerToRoom(socketId: string, roomId: string): Promise<void> {
    const roomIds = this.playerRooms.get(socketId) ?? new Set<string>();
    roomIds.add(roomId);
    this.playerRooms.set(socketId, roomIds);
  }

  async removePlayerFromRoom(socketId: string, roomId: string): Promise<void> {
    const roomIds = this.playerRooms.get(socketId);
    if (!roomIds) return;
    roomIds.delete(roomId);
    if (roomIds.size === 0) this.playerRooms.delete(socketId);
  }

  async getPlayerRoomIds(socketId: string): Promise<string[]> {
    return Array.from(this.playerRooms.get(socketId) ?? []);
  }

  async withRoomLock<T>(roomId: string, operation: () => Promise<T>): Promise<T> {
    const previousTail = this.lockTails.get(roomId) ?? Promise.resolve();
    let releaseLock: () => void = () => undefined;
    const currentTail = new Promise<void>(resolve => {
      releaseLock = resolve;
    });

    const queuedTail = previousTail.then(() => currentTail);
    this.lockTails.set(roomId, queuedTail);
    await previousTail;

    try {
      return await operation();
    } finally {
      releaseLock();
      if (this.lockTails.get(roomId) === queuedTail) {
        this.lockTails.delete(roomId);
      }
    }
  }
}
