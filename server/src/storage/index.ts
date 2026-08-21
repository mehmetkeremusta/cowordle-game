export * from './IRoomStorage';
export * from './MemoryRoomStorage';
export * from './RedisRoomStorage';
export * from './RoomCodec';

import { IRoomStorage } from './IRoomStorage';
import { MemoryRoomStorage } from './MemoryRoomStorage';
import { RedisRoomStorage } from './RedisRoomStorage';

export function createRoomStorage(redisUrl = process.env.REDIS_URL): IRoomStorage {
  return redisUrl ? new RedisRoomStorage(redisUrl) : new MemoryRoomStorage();
}
