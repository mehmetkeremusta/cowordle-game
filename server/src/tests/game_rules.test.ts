import targetWords from '../dictionaries/target_words_tr.json';
import { RoomManager } from '../sockets/RoomManager';
import { MemoryRoomStorage } from '../storage';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`PASS: ${message}`);
}

async function run(): Promise<void> {
  const storage = new MemoryRoomStorage();
  const manager = new RoomManager(storage);
  const created = await manager.createRoom('Host', 'host', true, 'TR');
  await manager.joinRoom(created.room.id, 'Fast', 'fast');
  await manager.joinRoom(created.room.id, 'Careful', 'careful');
  await manager.joinRoom(created.room.id, 'Unsolved', 'unsolved');

  const started = await manager.startRound(created.room.id, 'host');
  assert(Boolean(started.room), 'Host can start a Classic round');
  assert(started.room?.roundDuration === 90 && started.room.maxGuesses === 6, 'Classic rules are fixed at 90 seconds and 6 guesses');
  assert(manager.serializeRoom(started.room!).targetWord === '', 'Serialized active room never exposes the target word');

  const target = started.room!.targetWord;
  const miss = targetWords.find(word => word !== target)!;
  await manager.processGuess(created.room.id, 'fast', target, 0);
  await new Promise(resolve => setTimeout(resolve, 3));
  await manager.processGuess(created.room.id, 'host', target, 0);
  await manager.processGuess(created.room.id, 'careful', miss, 0);
  await manager.processGuess(created.room.id, 'careful', target, 1);
  for (let row = 0; row < 6; row += 1) {
    await manager.processGuess(created.room.id, 'unsolved', miss, row);
  }

  const ended = await manager.getRoom(created.room.id);
  assert(ended?.status === 'ROUND_END', 'Round ends when every active player has finished');
  assert(ended?.players.get('fast')?.roundScore === 100, 'Earlier solve wins when attempt counts are equal');
  assert(ended?.players.get('host')?.roundScore === 75, 'Second equal-attempt solve receives 75 points');
  assert(ended?.players.get('careful')?.roundScore === 50, 'More attempts rank below fewer attempts');
  assert(ended?.players.get('unsolved')?.roundScore === 0, 'Unsolved player receives zero points');
  assert(manager.serializeRoom(ended!).targetWord === target, 'Target is revealed only after the round ends');

  console.log('Game rule tests passed.');
}

void run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
