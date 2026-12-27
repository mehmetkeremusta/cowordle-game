import { Room } from '../models/types';
import { IRoomStorage } from './IRoomStorage';
import { MemoryRoomStorage } from './MemoryRoomStorage';
import { RedisRoomStorage } from './RedisRoomStorage';
import { encodeRoom } from './RoomCodec';

const DEFAULT_DEGRADED_RETRY_MS = 10 * 60_000;
const RECOVERY_CHECK_MS = 60_000;

export type PersistenceState = 'connected' | 'degraded' | 'closed';
export type PersistenceIssue =
  | 'quota' | 'auth' | 'dns' | 'refused' | 'reset' | 'closed' | 'timeout' | 'tls' | 'readonly' | 'unknown';

/** Reduces a Redis error to a category that is safe to publish on /health. */
export function classifyRedisError(message: string): PersistenceIssue {
  if (/max requests limit|quota|max daily/i.test(message)) return 'quota';
  if (/WRONGPASS|NOAUTH|invalid password|unauthorized/i.test(message)) return 'auth';
  if (/ENOTFOUND|EAI_AGAIN/i.test(message)) return 'dns';
  if (/ECONNREFUSED/i.test(message)) return 'refused';
  if (/ECONNRESET|EPIPE/i.test(message)) return 'reset';
  if (/closed by server/i.test(message)) return 'closed';
  if (/certificate|SSL|TLS/i.test(message)) return 'tls';
  if (/READONLY|NOPERM/i.test(message)) return 'readonly';
  if (/ETIMEDOUT|timed? ?out/i.test(message)) return 'timeout';
  return 'unknown';
}

/**
 * Single-instance write-through cache backed by Redis snapshots.
 * Reads, locks, public lobby listings, and player-to-room lookups stay in memory
 * (0 Redis commands), while mutations persist snapshots to Redis for restart recovery.
 * If Redis is unavailable or exceeds its free-tier command quota, operations degrade
 * gracefully to memory until the retry cooldown expires.
 */
export class CachedRedisRoomStorage implements IRoomStorage {
  private readonly memory = new MemoryRoomStorage();
  private readonly redis: RedisRoomStorage;
  private readonly persistedPayloads = new Map<string, string>();
  private closed = false;
  private degraded = false;
  private retryAfter = 0;
  private lastIssue: PersistenceIssue | null = null;
  /** Rooms whose latest save or delete has not reached Redis yet. */
  private readonly pendingRooms = new Set<string>();
  private recoveryTimer: NodeJS.Timeout | null = null;
  private recovering = false;

  constructor(
    redisUrl: string,
    private readonly degradedRetryMs = DEFAULT_DEGRADED_RETRY_MS,
    backingRedis?: RedisRoomStorage,
  ) {
    this.redis = backingRedis ?? new RedisRoomStorage(redisUrl, {
      enableReadyCheck: false,
      maxRetriesPerRequest: 1,
      maxReconnectDelayMs: 5 * 60_000,
    });
  }

  getPersistenceState(): PersistenceState {
    if (this.closed) return 'closed';
    return this.degraded || !this.redis.isReady() ? 'degraded' : 'connected';
  }

  getPersistenceIssue(): PersistenceIssue | null {
    if (this.getPersistenceState() !== 'degraded') return null;
    if (this.lastIssue && this.lastIssue !== 'unknown') return this.lastIssue;
    const connectionError = this.redis.getLastConnectionError();
    return connectionError ? classifyRedisError(connectionError) : 'unknown';
  }

  private markDegraded(context: string, error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    if (!this.degraded) {
      console.warn(`[CachedRedisRoomStorage] ${context} failed (${message}); degrading to memory cache for ${Math.round(this.degradedRetryMs / 1000)}s`);
    }
    this.degraded = true;
    this.lastIssue = classifyRedisError(message);
    this.retryAfter = Date.now() + this.degradedRetryMs;
  }

  private async ensureRedisAvailable(): Promise<boolean> {
    if (this.closed) return false;
    if (this.degraded && Date.now() < this.retryAfter) return false;

    if (!this.redis.isReady()) {
      try {
        await this.redis.connect();
      } catch (error) {
        this.markDegraded('reconnect', error);
        return false;
      }
    }

    return true;
  }

  private markRecovered(): void {
    if (this.degraded) {
      console.log('[CachedRedisRoomStorage] Redis persistence recovered');
    }
    this.degraded = false;
    this.lastIssue = null;
    this.retryAfter = 0;
  }

  /**
   * Retries Redis without waiting for player activity, then writes the room changes
   * that were kept only in memory during the outage.
   */
  async recoverPersistence(): Promise<void> {
    if (this.closed || this.recovering) return;
    if (!this.degraded && this.pendingRooms.size === 0) return;
    this.recovering = true;
    try {
      if (!(await this.ensureRedisAvailable())) return;
      await this.redis.probe();
      for (const roomId of Array.from(this.pendingRooms)) {
        await this.memory.withRoomLock(roomId, async () => {
          const room = await this.memory.getRoom(roomId);
          if (room) {
            await this.redis.saveRoom(roomId, room);
            this.persistedPayloads.set(roomId, encodeRoom(room));
          } else {
            await this.redis.deleteRoom(roomId);
          }
          this.pendingRooms.delete(roomId);
        });
      }
      this.markRecovered();
    } catch (error) {
      this.markDegraded('recovery', error);
    } finally {
      this.recovering = false;
    }
  }

  async connect(): Promise<void> {
    this.closed = false;
    await this.memory.connect();
    if (!this.recoveryTimer) {
      this.recoveryTimer = setInterval(() => void this.recoverPersistence(), RECOVERY_CHECK_MS);
      this.recoveryTimer.unref();
    }

    try {
      await this.redis.connect();
      const restoredRooms = await this.redis.getAllRooms();
      for (const room of restoredRooms) {
        await this.memory.saveRoom(room.id, room);
        this.persistedPayloads.set(room.id, encodeRoom(room));
        for (const socketId of room.players.keys()) {
          await this.memory.addPlayerToRoom(socketId, room.id);
        }
      }
      this.markRecovered();
      console.log(`[CachedRedisRoomStorage] Hydrated ${restoredRooms.length} room(s) from Redis`);
    } catch (error) {
      this.markDegraded('startup hydration', error);
    }
  }

  isReady(): boolean {
    return !this.closed;
  }

  async close(): Promise<void> {
    this.closed = true;
    if (this.recoveryTimer) clearInterval(this.recoveryTimer);
    this.recoveryTimer = null;
    await this.memory.close();
    await this.redis.close().catch(() => undefined);
  }

  async getRoom(roomId: string): Promise<Room | null> {
    return this.memory.getRoom(roomId);
  }

  async saveRoom(roomId: string, room: Room): Promise<void> {
    await this.memory.saveRoom(roomId, room);
    const payload = encodeRoom(room);
    if (this.persistedPayloads.get(roomId) === payload && !this.degraded) {
      return;
    }
    this.pendingRooms.add(roomId);
    if (!(await this.ensureRedisAvailable())) return;

    try {
      await this.redis.saveRoom(roomId, room);
      this.pendingRooms.delete(roomId);
      this.persistedPayloads.set(roomId, payload);
      this.markRecovered();
    } catch (error) {
      this.markDegraded(`saveRoom(${roomId})`, error);
    }
  }

  async deleteRoom(roomId: string): Promise<void> {
    await this.memory.deleteRoom(roomId);
    this.persistedPayloads.delete(roomId);
    this.pendingRooms.add(roomId);
    if (!(await this.ensureRedisAvailable())) return;

    try {
      await this.redis.deleteRoom(roomId);
      this.pendingRooms.delete(roomId);
      this.markRecovered();
    } catch (error) {
      this.markDegraded(`deleteRoom(${roomId})`, error);
    }
  }

  async getAllRooms(): Promise<Room[]> {
    return this.memory.getAllRooms();
  }

  async getPublicRooms(): Promise<Room[]> {
    return this.memory.getPublicRooms();
  }

  async addPlayerToRoom(socketId: string, roomId: string): Promise<void> {
    await this.memory.addPlayerToRoom(socketId, roomId);
  }

  async removePlayerFromRoom(socketId: string, roomId: string): Promise<void> {
    await this.memory.removePlayerFromRoom(socketId, roomId);
  }

  async getPlayerRoomIds(socketId: string): Promise<string[]> {
    return this.memory.getPlayerRoomIds(socketId);
  }

  async withRoomLock<T>(roomId: string, operation: () => Promise<T>): Promise<T> {
    return this.memory.withRoomLock(roomId, operation);
  }
}
