import { Room } from '../models/types';
import { CachedRedisRoomStorage, classifyRedisError, MemoryRoomStorage, RedisRoomStorage } from '../storage';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`PASS: ${message}`);
}

async function run(): Promise<void> {
  const storage = new MemoryRoomStorage();
  const room: Room = {
  id: 'WDL-TEST01',
  isPublic: true,
  language: 'TR',
  gameMode: 'CLASSIC',
  status: 'LOBBY',
  currentRound: 0,
  targetWord: '',
  roundDuration: 90,
  roundStartTime: 0,
  timeRemaining: 90,
  maxGuesses: 6,
  players: new Map([['socket-1', {
    id: 'socket-1',
    sessionToken: 'session-1',
    nickname: 'Oyuncu',
    score: 0,
    roundScore: 0,
    attemptsCount: 0,
    hasSolved: false,
    finishTimestamp: null,
    isHost: true,
    color: '#16A34A',
    matrix: Array.from({ length: 6 }, () => Array<'empty'>(5).fill('empty')),
    guessedWords: [],
  }]]),
  availableColors: [],
  lastActivity: Date.now(),
  };

  await storage.saveRoom(room.id, room);
  const restored = await storage.getRoom(room.id);
  assert(restored?.players instanceof Map, 'Player collection survives storage round-trip as a Map');
  assert(restored?.players.get('socket-1')?.nickname === 'Oyuncu', 'Player data survives storage round-trip');

  if (restored) restored.players.get('socket-1')!.nickname = 'Changed';
  const loadedAgain = await storage.getRoom(room.id);
  assert(loadedAgain?.players.get('socket-1')?.nickname === 'Oyuncu', 'Storage reads return isolated copies');

  await storage.addPlayerToRoom('socket-1', room.id);
  assert((await storage.getPlayerRoomIds('socket-1'))[0] === room.id, 'Player-to-room index resolves disconnects without scanning every room');
  await storage.removePlayerFromRoom('socket-1', room.id);
  assert((await storage.getPlayerRoomIds('socket-1')).length === 0, 'Player-to-room index removes departed players');

  let activeOperations = 0;
  let maximumConcurrency = 0;
  let completedOperations = 0;
  await Promise.all(Array.from({ length: 20 }, () => storage.withRoomLock(room.id, async () => {
    activeOperations += 1;
    maximumConcurrency = Math.max(maximumConcurrency, activeOperations);
    await new Promise(resolve => setTimeout(resolve, 2));
    completedOperations += 1;
    activeOperations -= 1;
  })));
  assert(maximumConcurrency === 1, 'Room lock serializes concurrent mutations');
  assert(completedOperations === 20, 'Room lock completes every queued mutation');

  // Verify CachedRedisRoomStorage: startup hydration, zero-read Redis hits, write deduplication, and quota degradation.
  const remoteRooms = new Map<string, Room>([[room.id, room]]);
  let remoteReads = 0;
  let remoteWrites = 0;
  let remoteDeletes = 0;
  let failRemote = false;

  const fakeRedis = {
    async connect() {
      if (failRemote) throw new Error('ERR max requests limit exceeded');
    },
    isReady() {
      return !failRemote;
    },
    getLastConnectionError() {
      return null;
    },
    async probe() {
      if (failRemote) throw new Error('ERR max requests limit exceeded');
    },
    async close() {
      // no-op
    },
    async getAllRooms() {
      remoteReads += 1;
      if (failRemote) throw new Error('ERR max requests limit exceeded');
      return Array.from(remoteRooms.values());
    },
    async saveRoom(roomId: string, nextRoom: Room) {
      remoteWrites += 1;
      if (failRemote) throw new Error('ERR max requests limit exceeded');
      remoteRooms.set(roomId, nextRoom);
    },
    async deleteRoom(roomId: string) {
      remoteDeletes += 1;
      if (failRemote) throw new Error('ERR max requests limit exceeded');
      remoteRooms.delete(roomId);
    },
  } as unknown as RedisRoomStorage;

  const cached = new CachedRedisRoomStorage('redis://unused', 60_000, fakeRedis);
  await cached.connect();
  assert(remoteReads === 1, 'CachedRedisRoomStorage hydrates from Redis once on connect');
  assert(cached.getPersistenceState() === 'connected', 'CachedRedisRoomStorage reports connected persistence');
  assert((await cached.getPlayerRoomIds('socket-1'))[0] === room.id, 'CachedRedisRoomStorage rebuilds player index from hydrated rooms');

  // Reads and locks must not hit Redis.
  await cached.getRoom(room.id);
  await cached.getAllRooms();
  await cached.getPublicRooms();
  await cached.withRoomLock(room.id, async () => cached.getRoom(room.id));
  assert(remoteReads === 1, 'CachedRedisRoomStorage serves reads and locks from memory without Redis calls');

  // Identical payload write should be deduplicated.
  await cached.saveRoom(room.id, room);
  assert(remoteWrites === 0, 'CachedRedisRoomStorage skips redundant Redis writes for unchanged room payloads');

  // Changed payload writes once to Redis.
  const updatedRoom: Room = { ...room, currentRound: 1 };
  await cached.saveRoom(room.id, updatedRoom);
  assert(remoteWrites === 1, 'CachedRedisRoomStorage persists changed room snapshots to Redis');

  // Simulate Upstash quota exceeded: writes degrade cleanly to memory and stay in cooldown.
  failRemote = true;
  await cached.saveRoom(room.id, { ...updatedRoom, currentRound: 2 });
  assert(cached.getPersistenceState() === 'degraded', 'CachedRedisRoomStorage degrades gracefully when Redis quota is exceeded');
  assert((await cached.getRoom(room.id))?.currentRound === 2, 'Room state remains available in memory when Redis degrades');
  const writesAfterFirstFailure = remoteWrites;
  await cached.saveRoom(room.id, { ...updatedRoom, currentRound: 3 });
  assert(remoteWrites === writesAfterFirstFailure, 'CachedRedisRoomStorage respects cooldown instead of hammering quota-exhausted Redis');

  failRemote = false;
  const deletingCache = new CachedRedisRoomStorage('redis://unused', 0, fakeRedis);
  await deletingCache.connect();
  await deletingCache.deleteRoom(room.id);
  assert(remoteDeletes === 1 && (await deletingCache.getRoom(room.id)) === null, 'CachedRedisRoomStorage deletes rooms from both memory and Redis');

  // Recovery must not depend on another room save, and must write what the outage skipped.
  const idleCache = new CachedRedisRoomStorage('redis://unused', 0, fakeRedis);
  remoteRooms.set('WDL-OLD', { ...room, id: 'WDL-OLD' });
  await idleCache.connect();
  failRemote = true;
  await idleCache.saveRoom(room.id, { ...room, currentRound: 7 });
  await idleCache.deleteRoom('WDL-OLD');
  await idleCache.recoverPersistence();
  assert(idleCache.getPersistenceState() === 'degraded' && idleCache.getPersistenceIssue() === 'quota', 'A failed recovery stays degraded and reports a safe reason');
  failRemote = false;
  await idleCache.recoverPersistence();
  assert(idleCache.getPersistenceState() === 'connected' && idleCache.getPersistenceIssue() === null, 'Redis persistence recovers without player activity');
  assert(remoteRooms.get(room.id)?.currentRound === 7, 'Recovery persists rooms changed during the outage');
  assert(!remoteRooms.has('WDL-OLD'), 'Recovery removes rooms deleted during the outage');
  assert(classifyRedisError('getaddrinfo ENOTFOUND secret-host.upstash.io') === 'dns', 'Redis errors are published as categories without hostnames');
  assert(classifyRedisError('ECONNREFUSED') === 'refused', 'Refused connections are recognised without an error message');
  await idleCache.close();
  await cached.close();
  await deletingCache.close();

  console.log('Storage tests passed.');
}

void run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
