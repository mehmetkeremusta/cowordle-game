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
  assert(started.room?.roundDuration === 90 && started.room.maxGuesses === 6, 'Public Classic rules stay fixed at 90 seconds and 6 guesses');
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

  const solo = await manager.createRoom('Solo Host', 'solo-host', false, 'TR');
  const soloStarted = await manager.startRound(solo.room.id, 'solo-host');
  if (!soloStarted.room) throw new Error('FAIL: Solo round could not be started');
  const soloGuess = await manager.processGuess(solo.room.id, 'solo-host', soloStarted.room.targetWord, 0);
  const soloEnded = await manager.getRoom(solo.room.id);
  const serializedSolo = soloEnded ? manager.serializeRoom(soloEnded) : null;
  assert(soloGuess.success && soloEnded?.status === 'ROUND_END', 'A solved single-player private round ends normally');
  assert(
    soloEnded?.players.get('solo-host')?.roundScore === 100
      && soloEnded.players.get('solo-host')?.score === 100,
    'A solo winner receives 100 round points and 100 total points',
  );
  assert(serializedSolo?.players['solo-host']?.score === 100, 'Serialized round results preserve the awarded score for the client');

  const custom = await manager.createRoom('Custom Host', 'custom-host', false, 'TR', false, {
    roundDuration: 120,
    maxGuesses: 8,
    isHardMode: true,
  });
  const customGuest = await manager.joinRoom(custom.room.id, 'Custom Guest', 'custom-guest');
  assert(
    custom.room.roundDuration === 120 && custom.room.maxGuesses === 8 && custom.room.isHardMode === true,
    'Private Classic rooms preserve duration, guess-count, and hard-mode settings',
  );
  assert(custom.player.matrix.length === 8 && customGuest.player?.matrix.length === 8, 'Custom guess count sizes every player board');

  const customStarted = await manager.startRound(custom.room.id, 'custom-host');
  assert(
    customStarted.room?.roundDuration === 120
      && customStarted.room.maxGuesses === 8
      && customStarted.room.isHardMode === true,
    'Private settings remain active when the round starts',
  );

  const hardModeRoom = await storage.getRoom(custom.room.id);
  const hardModePlayer = hardModeRoom?.players.get('custom-host');
  const previousGuess = targetWords[0];
  const violatingGuess = targetWords.find(word => word[0] !== previousGuess[0]);
  if (!hardModeRoom || !hardModePlayer || !violatingGuess) throw new Error('FAIL: Hard-mode test fixture could not be prepared');
  hardModePlayer.guessedWords = [previousGuess];
  hardModePlayer.matrix[0] = ['correct', 'absent', 'absent', 'absent', 'absent'];
  hardModePlayer.attemptsCount = 1;
  await storage.saveRoom(hardModeRoom.id, hardModeRoom);

  const hardModeRejected = await manager.processGuess(hardModeRoom.id, hardModePlayer.id, violatingGuess, 1);
  assert(
    hardModeRejected.success === false && Boolean(hardModeRejected.error?.startsWith('Zor mod:')),
    'Hard mode rejects a guess that moves a previously confirmed letter',
  );

  manager.shutdown();

  console.log('Game rule tests passed.');
}

void run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
