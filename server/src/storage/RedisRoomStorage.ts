import { Room } from '../models/types';
import { IRoomStorage } from './IRoomStorage';
import Redis from 'ioredis';
import { randomUUID } from 'crypto';
import { decodeRoom, encodeRoom } from './RoomCodec';

export interface RedisRoomStorageOptions {
  enableReadyCheck?: boolean;
  maxRetriesPerRequest?: number;
  maxReconnectDelayMs?: number;
}

const STABLE_CONNECTION_MS = 60_000;

export class RedisRoomStorage implements IRoomStorage {
  private redis: Redis;
  private closed = false;
  private lastConnectionError: string | null = null;
  private reconnectFailures = 0;
  private readyAt = 0;
  private readonly PREFIX = 'cowordle:room:';
  private readonly INDEX_KEY = 'cowordle:rooms';
  private readonly PUBLIC_INDEX_KEY = 'cowordle:public-lobbies';
  private readonly LOCK_PREFIX = 'cowordle:lock:';
  private readonly PLAYER_PREFIX = 'cowordle:player-rooms:';

  constructor(redisUrl: string, options: RedisRoomStorageOptions = {}) {
    this.redis = new Redis(redisUrl, {
      lazyConnect: true,
      enableReadyCheck: options.enableReadyCheck ?? true,
      connectTimeout: 10_000,
      maxRetriesPerRequest: options.maxRetriesPerRequest ?? 2,
      // CLIENT SETINFO spends commands on every reconnect without any benefit here.
      disableClientInfo: true,
      retryStrategy: () => this.nextReconnectDelay(options.maxReconnectDelayMs ?? 2_000),
    });
    this.redis.on('ready', () => {
      this.readyAt = Date.now();
      this.lastConnectionError = null;
    });
    this.redis.on('close', () => {
      this.lastConnectionError ??= 'Connection closed by server';
    });
    this.redis.on('error', error => {
      // Node reports some refused connections with a code but an empty message.
      const code = (error as NodeJS.ErrnoException).code;
      this.lastConnectionError = [code, error.message].filter(Boolean).join(' ') || error.name;
      console.error('[RedisRoomStorage] Connection error:', error.message);
    });
  }

  async connect(): Promise<void> {
    if (this.redis.status === 'ready') {
      this.closed = false;
      return;
    }
    if (this.redis.status !== 'wait') {
      throw new Error(`Redis storage cannot connect from status: ${this.redis.status}`);
    }
    await this.redis.connect();
    this.closed = false;
  }

  isReady(): boolean {
    return !this.closed && this.redis.status === 'ready';
  }

  /**
   * ioredis resets its own attempt counter on every handshake, so a server that accepts
   * and then drops connections (quota exhausted) would be retried several times a second.
   */
  private nextReconnectDelay(maxDelayMs: number): number {
    if (this.readyAt && Date.now() - this.readyAt >= STABLE_CONNECTION_MS) this.reconnectFailures = 0;
    this.readyAt = 0;
    const delay = Math.min(200 * 2 ** Math.min(this.reconnectFailures, 20), maxDelayMs);
    this.reconnectFailures += 1;
    return delay;
  }

  getLastConnectionError(): string | null {
    return this.lastConnectionError;
  }

  /** Verifies that Redis accepts writes, not just that the socket is open. */
  async probe(): Promise<void> {
    await this.redis.set('cowordle:health', '1', 'EX', 3_600);
  }

  async close(): Promise<void> {
    this.closed = true;
    if (this.redis.status === 'end') return;
    if (this.redis.status === 'wait') {
      this.redis.disconnect();
      return;
    }
    try {
      await this.redis.quit();
    } catch {
      // The connection is force-closed below if QUIT cannot complete.
    } finally {
      this.redis.disconnect();
    }
  }

  async getRoom(roomId: string): Promise<Room | null> {
    const data = await this.redis.get(this.PREFIX + roomId);
    return data ? decodeRoom(data) : null;
  }

  private assertExec(results: Array<[Error | null, unknown]> | null, label: string): void {
    if (!results) throw new Error(`Redis transaction aborted (${label})`);
    const failed = results.find(([error]) => error !== null);
    if (failed?.[0]) throw failed[0];
  }

  async saveRoom(roomId: string, room: Room): Promise<void> {
    const transaction = this.redis
      .multi()
      .set(this.PREFIX + roomId, encodeRoom(room), 'EX', 86400)
      .sadd(this.INDEX_KEY, roomId);
    if (room.isPublic) {
      transaction.sadd(this.PUBLIC_INDEX_KEY, roomId);
    } else {
      transaction.srem(this.PUBLIC_INDEX_KEY, roomId);
    }
    this.assertExec(await transaction.exec(), 'saveRoom');
  }

  async deleteRoom(roomId: string): Promise<void> {
    this.assertExec(
      await this.redis
        .multi()
        .del(this.PREFIX + roomId)
        .srem(this.INDEX_KEY, roomId)
        .srem(this.PUBLIC_INDEX_KEY, roomId)
        .exec(),
      'deleteRoom',
    );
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
      .filter(room => room.isPublic);
  }

  async addPlayerToRoom(socketId: string, roomId: string): Promise<void> {
    const key = this.PLAYER_PREFIX + socketId;
    this.assertExec(await this.redis.multi().sadd(key, roomId).expire(key, 86_400).exec(), 'addPlayerToRoom');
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
          try {
            await this.redis.eval(
              "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
              1,
              lockKey,
              token,
            );
          } catch (unlockError) {
            console.error(`[RedisRoomStorage] Failed to release lock for ${roomId}:`, unlockError);
          }
        }
      }

      await new Promise(resolve => setTimeout(resolve, 40));
    }

    throw new Error(`Room lock timeout: ${roomId}`);
  }
}
