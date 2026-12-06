export * from './IRoomStorage';
export * from './MemoryRoomStorage';
export * from './RedisRoomStorage';
export * from './CachedRedisRoomStorage';
export * from './RoomCodec';

import { CachedRedisRoomStorage } from './CachedRedisRoomStorage';
import { IRoomStorage } from './IRoomStorage';
import { MemoryRoomStorage } from './MemoryRoomStorage';
import { RedisRoomStorage } from './RedisRoomStorage';

export interface CreateRoomStorageOptions {
  multiInstance?: boolean;
  storageMode?: string;
}

export function createRoomStorage(
  redisUrl = process.env.REDIS_URL,
  options: CreateRoomStorageOptions = {},
): IRoomStorage {
  const mode = (options.storageMode ?? process.env.STORAGE_MODE ?? '').trim().toLowerCase();
  if (!redisUrl || mode === 'memory') {
    return new MemoryRoomStorage();
  }

  const multiInstance = options.multiInstance
    ?? (process.env.ENABLE_REDIS_ADAPTER === 'true' || process.env.MULTI_INSTANCE === 'true');
  return multiInstance ? new RedisRoomStorage(redisUrl) : new CachedRedisRoomStorage(redisUrl);
}
