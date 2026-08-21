import { Room } from '../models/types';

export interface IRoomStorage {
  connect(): Promise<void>;
  isReady(): boolean;
  close(): Promise<void>;
  getRoom(roomId: string): Promise<Room | null>;
  saveRoom(roomId: string, room: Room): Promise<void>;
  deleteRoom(roomId: string): Promise<void>;
  getAllRooms(): Promise<Room[]>;
  getPublicRooms(): Promise<Room[]>;
  addPlayerToRoom(socketId: string, roomId: string): Promise<void>;
  removePlayerFromRoom(socketId: string, roomId: string): Promise<void>;
  getPlayerRoomIds(socketId: string): Promise<string[]>;
  withRoomLock<T>(roomId: string, operation: () => Promise<T>): Promise<T>;
}
