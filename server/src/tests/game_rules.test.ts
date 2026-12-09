import targetWords from '../dictionaries/target_words_tr.json';
import { Player } from '../models/types';
import { RoomManager } from '../sockets/RoomManager';
import { MemoryRoomStorage } from '../storage';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`PASS: ${message}`);
}

function expectedPartialClueScore(player: Player): number {
  const greenPositions = new Set<number>();
  const yellowLetters = new Set<string>();
  for (let rowIndex = 0; rowIndex < player.attemptsCount; rowIndex += 1) {
    const guess = player.guessedWords[rowIndex] ?? '';
    const colors = player.matrix[rowIndex] ?? [];
    colors.forEach((color, columnIndex) => {
      if (color === 'correct') greenPositions.add(columnIndex);
      if (color === 'present' && guess[columnIndex]) yellowLetters.add(guess[columnIndex]);
    });
  }
  return (greenPositions.size * 5) + (yellowLetters.size * 2);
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

  const fixedRoundStart = Date.now() - 30_000;
  const scoringRoom = await storage.getRoom(created.room.id);
  if (!scoringRoom) throw new Error('FAIL: Scoring fixture room is missing');
  scoringRoom.roundStartTime = fixedRoundStart;
  await storage.saveRoom(scoringRoom.id, scoringRoom);

  const target = started.room!.targetWord;
  const targetLetters = new Set(Array.from(target));
  const miss = targetWords.find(word => word !== target && Array.from(word).some(letter => targetLetters.has(letter)))!;
  await manager.processGuess(created.room.id, 'fast', target, 0);
  await new Promise(resolve => setTimeout(resolve, 3));
  await manager.processGuess(created.room.id, 'host', target, 0);
  await manager.processGuess(created.room.id, 'careful', miss, 0);
  await manager.processGuess(created.room.id, 'careful', target, 1);
  const deterministicFinishRoom = await storage.getRoom(created.room.id);
  if (!deterministicFinishRoom) throw new Error('FAIL: Scoring finish-time fixture is missing');
  for (const playerId of ['fast', 'host', 'careful']) {
    const scoringPlayer = deterministicFinishRoom.players.get(playerId);
    if (scoringPlayer) scoringPlayer.finishTimestamp = fixedRoundStart + 30_000;
  }
  await storage.saveRoom(deterministicFinishRoom.id, deterministicFinishRoom);
  for (let row = 0; row < 6; row += 1) {
    await manager.processGuess(created.room.id, 'unsolved', miss, row);
  }

  const ended = await manager.getRoom(created.room.id);
  const unsolvedPlayer = ended?.players.get('unsolved');
  if (!unsolvedPlayer) throw new Error('FAIL: Unsolved player fixture is missing');
  assert(ended?.status === 'ROUND_END', 'Round ends when every active player has finished');
  assert(ended?.players.get('fast')?.roundScore === 90, 'One-attempt solve after 30 seconds receives 40 base + 30 attempt + 20 time points');
  assert(ended?.players.get('host')?.roundScore === 90, 'Equivalent attempt and time performance receives the same score');
  assert(ended?.players.get('careful')?.roundScore === 85, 'A second-attempt solve loses one five-point attempt bonus step');
  assert(
    unsolvedPlayer.roundScore > 0 && unsolvedPlayer.roundScore === expectedPartialClueScore(unsolvedPlayer),
    'Unsolved player receives partial points for unique green positions and yellow letters',
  );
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

  // Strict hard mode: yellow cannot stay in the same column, gray is forbidden, and duplicates stay solvable.
  const strictHard = await manager.createRoom('Strict Host', 'strict-host', false, 'TR', false, {
    isHardMode: true,
  });
  await manager.startRound(strictHard.room.id, 'strict-host');
  const strictRoom = await storage.getRoom(strictHard.room.id);
  if (!strictRoom) throw new Error('FAIL: Strict hard-mode room missing');
  strictRoom.targetWord = 'KALEM';
  await storage.saveRoom(strictRoom.id, strictRoom);

  const firstYellowGuess = await manager.processGuess(strictHard.room.id, 'strict-host', 'MERAK', 0);
  assert(firstYellowGuess.success === true, 'Strict hard mode accepts initial guess MERAK against KALEM');

  const yellowSameSpot = await manager.processGuess(strictHard.room.id, 'strict-host', 'MASAL', 1);
  assert(
    yellowSameSpot.success === false && Boolean(yellowSameSpot.error?.includes('sarı harf aynı yerde kullanılamaz')),
    'Strict hard mode rejects reusing a yellow letter in the exact same column',
  );

  const grayRoom = await manager.createRoom('Gray Host', 'gray-host', false, 'TR', false, {
    isHardMode: true,
  });
  await manager.startRound(grayRoom.room.id, 'gray-host');
  const graySnap = await storage.getRoom(grayRoom.room.id);
  if (!graySnap) throw new Error('FAIL: Gray hard-mode room missing');
  graySnap.targetWord = 'KALEM';
  await storage.saveRoom(graySnap.id, graySnap);

  await manager.processGuess(grayRoom.room.id, 'gray-host', 'KAVUN', 0);
  const grayUsed = await manager.processGuess(grayRoom.room.id, 'gray-host', 'KAZAN', 1);
  assert(
    grayUsed.success === false && Boolean(grayUsed.error?.includes('elendi')),
    'Strict hard mode rejects reusing an eliminated gray letter',
  );

  const dupRoom = await manager.createRoom('Dup Host', 'dup-host', false, 'TR', false, {
    isHardMode: true,
  });
  await manager.startRound(dupRoom.room.id, 'dup-host');
  const dupSnap = await storage.getRoom(dupRoom.room.id);
  if (!dupSnap) throw new Error('FAIL: Duplicate hard-mode room missing');
  dupSnap.targetWord = 'KALEM';
  await storage.saveRoom(dupSnap.id, dupSnap);

  // ARABA against KALEM: A(yellow@0), R(gray), A(gray@2), B(gray), A(gray@4) -> target has exactly 1 A.
  await manager.processGuess(dupRoom.room.id, 'dup-host', 'ARABA', 0);
  const tooManyA = await manager.processGuess(dupRoom.room.id, 'dup-host', 'MASAL', 1);
  assert(
    tooManyA.success === false && Boolean(tooManyA.error?.includes('en fazla 1 kez')),
    'Strict hard mode enforces exact letter cap when a duplicate letter is both yellow and gray',
  );
  const absentSpotA = targetWords.find(w => w[2] === 'A' && !w.includes('R') && !w.includes('B') && [...w].filter(c => c === 'A').length === 1);
  if (!absentSpotA) throw new Error('FAIL: Absent-position duplicate test word not found');
  const placedAtAbsentSpot = await manager.processGuess(dupRoom.room.id, 'dup-host', absentSpotA, 1);
  assert(
    placedAtAbsentSpot.success === false && Boolean(placedAtAbsentSpot.error?.startsWith('Zor mod:')),
    'Strict hard mode rejects placing a partially-gray duplicate letter into its gray column',
  );
  const validSolveAfterDup = await manager.processGuess(dupRoom.room.id, 'dup-host', 'KALEM', 1);
  assert(
    validSolveAfterDup.success === true && validSolveAfterDup.validation?.isSolved === true,
    'Strict hard mode still allows the valid solution when a letter was both yellow and gray',
  );

  manager.shutdown();

  console.log('Game rule tests passed.');
}

void run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
