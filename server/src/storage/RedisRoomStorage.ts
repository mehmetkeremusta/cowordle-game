import { Room } from '../models/types';
import { IRoomStorage } from './IRoomStorage';
import Redis from 'ioredis';
import { randomUUID } from 'crypto';
import { decodeRoom, encodeRoom } from './RoomCodec';

export class RedisRoomStorage implements IRoomStorage {
  private redis: Redis;
  private readonly PREFIX = 'cowordle:room:';
  private readonly INDEX_KEY = 'cowordle:rooms';
  private readonly PUBLIC_INDEX_KEY = 'cowordle:public-lobbies';
  private readonly LOCK_PREFIX = 'cowordle:lock:';
  private readonly PLAYER_PREFIX = 'cowordle:player-rooms:';

  constructor(redisUrl: string) {
    this.redis = new Redis(redisUrl);
    this.redis.on('error', error => {
      console.error('[RedisRoomStorage] Connection error:', error.message);
    });
  }

  async getRoom(roomId: string): Promise<Room | null> {
    const data = await this.redis.get(this.PREFIX + roomId);
    return data ? decodeRoom(data) : null;
  }

  async saveRoom(roomId: string, room: Room): Promise<void> {
    const transaction = this.redis
      .multi()
      .set(this.PREFIX + roomId, encodeRoom(room), 'EX', 86400)
      .sadd(this.INDEX_KEY, roomId);
    if (room.isPublic && room.status === 'LOBBY') {
      transaction.sadd(this.PUBLIC_INDEX_KEY, roomId);
    } else {
      transaction.srem(this.PUBLIC_INDEX_KEY, roomId);
    }
    await transaction.exec();
  }

  async deleteRoom(roomId: string): Promise<void> {
    await this.redis
      .multi()
      .del(this.PREFIX + roomId)
      .srem(this.INDEX_KEY, roomId)
      .srem(this.PUBLIC_INDEX_KEY, roomId)
      .exec();
  }

  async getAllRooms(): Promise<Room[]> {
    const roomIds = await this.redis.smembers(this.INDEX_KEY);
    if (roomIds.length === 0) return [];

    const data = await this.redis.mget(roomIds.map(roomId => this.PREFIX + roomId));
    const expiredRoomIds = roomIds.filter((_roomId, index) => data[index] === null);
    if (expiredRoomIds.length > 0) {
      await this.redis.srem(this.INDEX_KEY, ...expiredRoomIds);
    }

    return data.filter((value): value is string => value !== null).map(decodeRoom);
  }

  async getPublicRooms(): Promise<Room[]> {
    const roomIds = await this.redis.smembers(this.PUBLIC_INDEX_KEY);
    if (roomIds.length === 0) return [];
    const data = await this.redis.mget(roomIds.map(roomId => this.PREFIX + roomId));
    const staleIds = roomIds.filter((_roomId, index) => data[index] === null);
    if (staleIds.length > 0) await this.redis.srem(this.PUBLIC_INDEX_KEY, ...staleIds);
    return data
      .filter((value): value is string => value !== null)
      .map(decodeRoom)
      .filter(room => room.isPublic && room.status === 'LOBBY');
  }

  async addPlayerToRoom(socketId: string, roomId: string): Promise<void> {
    const key = this.PLAYER_PREFIX + socketId;
    await this.redis.multi().sadd(key, roomId).expire(key, 86_400).exec();
  }

  async removePlayerFromRoom(socketId: string, roomId: string): Promise<void> {
    await this.redis.srem(this.PLAYER_PREFIX + socketId, roomId);
  }

  async getPlayerRoomIds(socketId: string): Promise<string[]> {
    return this.redis.smembers(this.PLAYER_PREFIX + socketId);
  }

  async withRoomLock<T>(roomId: string, operation: () => Promise<T>): Promise<T> {
    const lockKey = this.LOCK_PREFIX + roomId;
    const token = randomUUID();
    const deadline = Date.now() + 5_000;

    while (Date.now() < deadline) {
      const acquired = await this.redis.set(lockKey, token, 'PX', 8_000, 'NX');
      if (acquired === 'OK') {
        try {
          return await operation();
        } finally {
          await this.redis.eval(
            "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
            1,
            lockKey,
            token,
          );
        }
      }

      await new Promise(resolve => setTimeout(resolve, 40));
    }

    throw new Error(`Room lock timeout: ${roomId}`);
  }
}
