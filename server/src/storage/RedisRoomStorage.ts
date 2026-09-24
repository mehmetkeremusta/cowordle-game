import Redis from 'ioredis';
import { Player, Room } from '../models/types';

const ROOM_PREFIX = 'cowordle:legacy:room:';
const INDEX_KEY = 'cowordle:legacy:rooms';

export class RedisRoomStorage {
  private redis: Redis;

  constructor(url: string) {
    this.redis = new Redis(url, {
      lazyConnect: true,
      connectTimeout: 10000,
      maxRetriesPerRequest: 2,
      retryStrategy: attempt => Math.min(attempt * 200, 2000),
    });
    this.redis.on('error', error => console.error('[Redis] Connection error:', error.message));
  }

  async connect(): Promise<void> {
    await this.redis.connect();
  }

  async getAllRooms(): Promise<Room[]> {
    const ids = await this.redis.smembers(INDEX_KEY);
    if (!ids.length) return [];
    const values = await this.redis.mget(ids.map(id => ROOM_PREFIX + id));
    const stale = ids.filter((_id, index) => values[index] === null);
    if (stale.length) await this.redis.srem(INDEX_KEY, ...stale);
    return values.filter((value): value is string => value !== null).map(value => {
      const parsed = JSON.parse(value) as Omit<Room, 'players'> & { players: Array<[string, Player]> };
      return { ...parsed, players: new Map(parsed.players) } as Room;
    });
  }

  async saveRoom(id: string, value: string): Promise<void> {
    const results = await this.redis.multi().set(ROOM_PREFIX + id, value, 'EX', 86400).sadd(INDEX_KEY, id).exec();
    if (!results || results.some(([error]) => error)) throw new Error(`Could not save room ${id}`);
  }

  async deleteRoom(id: string): Promise<void> {
    const results = await this.redis.multi().del(ROOM_PREFIX + id).srem(INDEX_KEY, id).exec();
    if (!results || results.some(([error]) => error)) throw new Error(`Could not delete room ${id}`);
  }
}
