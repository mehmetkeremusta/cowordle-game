import { randomBytes, randomUUID } from 'crypto';
import { Room } from '../models/types';
import { RedisRoomStorage } from '../storage';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`PASS: ${message}`);
}

function createTestRoom(roomId: string): Room {
  const socketId = `redis-test-${randomUUID()}`;
  return {
    id: roomId,
    isPublic: true,
    language: 'EN',
    gameMode: 'CLASSIC',
    status: 'LOBBY',
    currentRound: 0,
    targetWord: '',
    targetWords: [],
    roundDuration: 90,
    roundStartTime: 0,
    timeRemaining: 90,
    maxGuesses: 6,
    totalRounds: 5,
    players: new Map([[socketId, {
      id: socketId,
      sessionToken: randomUUID(),
      nickname: 'RedisTest',
      score: 0,
      roundScore: 0,
      attemptsCount: 0,
      hasSolved: false,
      finishTimestamp: null,
      isHost: true,
      color: '#F43F5E',
      matrix: Array.from({ length: 6 }, () => Array<'empty'>(5).fill('empty')),
      guessedWords: [],
      isSpectator: false,
      isDisconnected: false,
    }]]),
    availableColors: [],
    lastActivity: Date.now(),
  };
}

async function run(): Promise<void> {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) throw new Error('REDIS_URL is required for the Redis integration test.');

  const roomId = `WDL-${randomBytes(3).toString('hex').toUpperCase()}`;
  const primaryStorage = new RedisRoomStorage(redisUrl);
  const secondStorage = new RedisRoomStorage(redisUrl);
  const room = createTestRoom(roomId);
  const socketId = room.players.keys().next().value as string;

  try {
    await Promise.all([primaryStorage.connect(), secondStorage.connect()]);
    assert(primaryStorage.isReady() && secondStorage.isReady(), 'Independent Redis clients become ready');

    await primaryStorage.saveRoom(roomId, room);
    await primaryStorage.addPlayerToRoom(socketId, roomId);
    const restored = await secondStorage.getRoom(roomId);
    assert(restored?.players instanceof Map, 'Room state is shared across Redis clients');
    assert(restored?.players.get(socketId)?.sessionToken === room.players.get(socketId)?.sessionToken,
      'Session token survives the Redis round-trip');
    assert((await secondStorage.getPublicRooms()).some(candidate => candidate.id === roomId),
      'Public lobby index is visible from another Redis client');

    await Promise.all(Array.from({ length: 8 }, () => primaryStorage.withRoomLock(roomId, async () => {
      const current = await primaryStorage.getRoom(roomId);
      if (!current) throw new Error('Test room disappeared during lock verification.');
      current.currentRound += 1;
      await primaryStorage.saveRoom(roomId, current);
    })));
    assert((await secondStorage.getRoom(roomId))?.currentRound === 8,
      'Distributed room lock serializes concurrent mutations');
  } finally {
    await primaryStorage.removePlayerFromRoom(socketId, roomId).catch(() => undefined);
    await primaryStorage.deleteRoom(roomId).catch(() => undefined);
    await Promise.all([primaryStorage.close(), secondStorage.close()]);
  }

  assert(!primaryStorage.isReady() && !secondStorage.isReady(), 'Redis clients close cleanly');
  console.log('Redis integration tests passed.');
}

void run().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
