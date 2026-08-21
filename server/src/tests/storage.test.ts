import { Room } from '../models/types';
import { MemoryRoomStorage } from '../storage';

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

  console.log('Storage tests passed.');
}

void run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
