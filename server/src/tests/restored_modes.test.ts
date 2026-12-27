import assert from 'node:assert/strict';
import http from 'node:http';
import { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io as clientIO, Socket as ClientSocket } from 'socket.io-client';
import { GAME_MODES, TEAM_NAMES } from '../engines/ModeRules';
import { GameMode, Room } from '../models/types';
import { RoomManager, PrivateRoomOptions, SerializedRoom } from '../sockets/RoomManager';
import { MemoryRoomStorage } from '../storage';
import { setupSockets } from '../sockets';
import { InputValidator } from '../security/InputValidator';
import { RateLimiter } from '../security/RateLimiter';

let passed = 0;
function check(value: unknown, label: string): asserts value { assert.ok(value, label); passed++; console.log('PASS: ' + label); }
const storage = new MemoryRoomStorage();
const manager = new RoomManager(storage);
let sequence = 0;
async function fixture(mode: GameMode, count = 2, options: PrivateRoomOptions = {}) {
  const prefix = 'case' + sequence++;
  const ids = Array.from({ length: count }, (_, i) => prefix + '-' + i);
  const { room } = await manager.createRoom(ids[0], ids[0], true, 'TR', false, { gameMode: mode, ...options });
  for (const id of ids.slice(1)) check((await manager.joinRoom(room.id, id, id)).player, mode + ' joins player');
  return { roomId: room.id, ids };
}
async function snapshot(id: string): Promise<Room> {
  const room = await storage.getRoom(id); assert.ok(room); return room;
}
async function target(id: string, word = 'KALEM') { const room = await snapshot(id); room.targetWord = word; await storage.saveRoom(id, room); return room; }
async function start(id: string, host: string) { const result = await manager.startRound(id, host); check(result.room, 'Host starts room'); return result.room!; }

async function testRules() {
  for (const mode of GAME_MODES) {
    const { roomId, ids } = await fixture(mode, 2, { roundDuration: 120, maxGuesses: 8, isHardMode: true, chatEnabled: true });
    check(!(await manager.startRound(roomId, 'outsider')).room, mode + ' rejects outsider start');
    const started = await start(roomId, ids[0]);
    check(started.gameMode === mode && started.isHardMode && started.chatEnabled, mode + ' keeps mode and options');
    check(started.maxGuesses === (mode === 'DUEL' ? 6 : 8), mode + ' has the correct board size');
    check(manager.serializeRoom(started).targetWord === '', mode + ' hides target before round end');
    if (mode === 'SECRET_WORD') check(started.status === 'WORD_SELECTION', 'Secret Word enters word selection');
  }
  const match = await manager.quickMatch('QuickPlayer', 'quick-player', 'TR');
  check(match.room?.gameMode === 'CLASSIC' && match.room.roundDuration === 90 && match.room.maxGuesses === 6 && !match.room.isHardMode, 'Quick Match does not join a custom mode/rule room');
  check(match.room?.chatEnabled === false, 'Default rooms disable chat unless opted in');

  const lobby = await fixture('CLASSIC', 2);
  const toggled = await manager.toggleReady(lobby.roomId, lobby.ids[1]);
  check(toggled?.players.get(lobby.ids[1])?.isReady === true, 'Guest can toggle ready in lobby');
  const blockedUpdate = await manager.updateRoomSettings(lobby.roomId, lobby.ids[1], { gameMode: 'WORD_RUSH' });
  check(!blockedUpdate.room, 'Non-host cannot update room settings');
  const updated = await manager.updateRoomSettings(lobby.roomId, lobby.ids[0], {
    language: 'EN', gameMode: 'CLASSIC', roundDuration: 120, maxGuesses: 7, isHardMode: true, isTeamPlay: true, chatEnabled: true,
  });
  check(updated.room?.language === 'EN' && updated.room.roundDuration === 120 && updated.room.maxGuesses === 7 && updated.room.isHardMode && updated.room.isTeamPlay && updated.room.chatEnabled, 'Host updates room settings in lobby');
  check(!InputValidator.validateNickname('<   >').isValid, 'Nickname validator rejects whitespace-only HTML-stripped names');
  const rejoin = await fixture('CLASSIC', 2);
  await start(rejoin.roomId, rejoin.ids[0]);
  await target(rejoin.roomId);
  check((await manager.processGuess(rejoin.roomId, rejoin.ids[1], 'KELAM', 0)).success, 'Guest guesses before rejoining');
  const sameSocketGuest = await manager.joinRoom(rejoin.roomId, 'renamed-guest', rejoin.ids[1]);
  check(sameSocketGuest.player?.attemptsCount === 1 && sameSocketGuest.player.guessedWords[0] === 'KELAM' && sameSocketGuest.player.nickname === rejoin.ids[1],
    'Rejoining on the same socket under a new nickname keeps the used guesses');
  const rejoinedHost = await manager.joinRoom(rejoin.roomId, 'renamed-host', rejoin.ids[0]);
  check(rejoinedHost.player?.isHost === true && rejoinedHost.room?.players.size === 2, 'Host rejoining on the same socket stays host');
  const hostToken = (await snapshot(rejoin.roomId)).players.get(rejoin.ids[0])!.sessionToken;
  const crossed = await manager.joinRoom(rejoin.roomId, 'crossed', rejoin.ids[1], hostToken);
  check(crossed.player?.attemptsCount === 1 && crossed.room?.players.size === 2, 'A seated socket cannot replace another seat with its token');
  const rushLobby = await fixture('WORD_RUSH', 1);
  const switchedFromRush = await manager.updateRoomSettings(rushLobby.roomId, rushLobby.ids[0], { gameMode: 'CLASSIC', roundDuration: 180 });
  check(switchedFromRush.room?.roundDuration === 90, 'Switching away from WORD_RUSH sanitizes 180s duration back to 90s');
  const duelEnd = await fixture('DUEL', 2);
  await start(duelEnd.roomId, duelEnd.ids[0]);
  const duelSnap = await snapshot(duelEnd.roomId);
  duelSnap.status = 'ROUND_END';
  await storage.saveRoom(duelEnd.roomId, duelSnap);
  const afterDuelLeave = await manager.leaveRoom(duelEnd.roomId, duelEnd.ids[1]);
  check(afterDuelLeave?.status === 'GAME_OVER', 'Leaving DUEL during ROUND_END transitions cleanly to GAME_OVER');
  const secretDisc = await fixture('SECRET_WORD', 2);
  await start(secretDisc.roomId, secretDisc.ids[0]);
  await manager.submitSecretWord(secretDisc.roomId, secretDisc.ids[0], 'KALEM');
  await manager.submitSecretWord(secretDisc.roomId, secretDisc.ids[1], 'KELAM');
  const secretState = await snapshot(secretDisc.roomId);
  const firstSelector = secretState.roundSelectionOrder![0];
  const secondSelector = secretState.roundSelectionOrder![1];
  await manager.selectRoundSlot(secretDisc.roomId, firstSelector, 1);
  await manager.selectRoundSlot(secretDisc.roomId, secondSelector, 2);
  const playingSecret = await snapshot(secretDisc.roomId);
  const ownerId = playingSecret.roundOwners![1];
  const guesserId = secretDisc.ids.find(id => id !== ownerId)!;
  await manager.handleDisconnect(guesserId);
  await manager.tickRoom(secretDisc.roomId, Date.now() + 1000);
  const stillPlayingSecret = await snapshot(secretDisc.roomId);
  check(stillPlayingSecret.status === 'PLAYING' && stillPlayingSecret.players.get(ownerId)?.roundScore === 0, 'Brief guesser disconnect in SECRET_WORD does not abort round or penalize setter');
  check(updated.room?.players.get(lobby.ids[1])?.isReady === false, 'Updating room settings resets guest ready state');
  check(updated.room?.players.get(lobby.ids[1])?.matrix.length === 7, 'Updating maxGuesses resizes player boards');
  const transferred = await manager.transferHost(lobby.roomId, lobby.ids[0], lobby.ids[1]);
  check(transferred.room?.players.get(lobby.ids[1])?.isHost === true && transferred.room?.players.get(lobby.ids[0])?.isHost === false, 'Host can transfer host role in lobby');
  const startedLobby = await start(lobby.roomId, lobby.ids[1]);
  await target(lobby.roomId, 'APPLE');
  await manager.processGuess(lobby.roomId, lobby.ids[0], 'APPLE', 0);
  await manager.processGuess(lobby.roomId, lobby.ids[1], 'APPLE', 0);
  const afterRound = await snapshot(lobby.roomId);
  check((afterRound.players.get(lobby.ids[0])?.roundSummaries?.length ?? 0) === 1 && afterRound.players.get(lobby.ids[0])?.roundSummaries?.[0].solved === true, 'Finished round records player emoji summary');
  check(startedLobby.status === 'PLAYING', 'New host starts the game cleanly');

  const ghostStorage = new MemoryRoomStorage();
  const ghostManager = new RoomManager(ghostStorage);
  try {
    const ghostCreated = await ghostManager.createRoom('GhostHost', 'ghost-socket', true, 'TR');
    check((await ghostManager.getPublicRooms()).some(r => r.id === ghostCreated.room.id && r.playersCount === 1), 'Active public room appears with 1 connected player');
    await ghostManager.handleDisconnect('ghost-socket');
    check(!(await ghostManager.getPublicRooms()).some(r => r.id === ghostCreated.room.id), 'Public room with 0 connected players is hidden immediately');
    const freshQuick = await ghostManager.quickMatch('RealPlayer', 'real-socket', 'TR');
    check(freshQuick.room?.id !== ghostCreated.room.id, 'Quick Match does not join a room with 0 connected players');
  } finally {
    ghostManager.shutdown();
  }

  const hardcore = await fixture('CLASSIC', 2, { difficulty: 'HARDCORE' });
  await start(hardcore.roomId, hardcore.ids[0]); await target(hardcore.roomId);
  const partial = await manager.processGuess(hardcore.roomId, hardcore.ids[0], 'KELAM', 0);
  check(partial.success && partial.validation?.colors.every(c => c === 'empty'), 'Hardcore acknowledgement masks all positions');
  check(partial.validation?.hardcoreCounts && Object.values(partial.validation.hardcoreCounts).reduce((a, b) => a + b, 0) === 5, 'Hardcore returns five counted clues');
  const real = (await snapshot(hardcore.roomId)).players.get(hardcore.ids[0])!.matrix[0];
  await manager.updateManualColors(hardcore.roomId, hardcore.ids[0], 0, ['correct', 'correct', 'correct', 'correct', 'correct']);
  check(JSON.stringify((await snapshot(hardcore.roomId)).players.get(hardcore.ids[0])!.matrix[0]) === JSON.stringify(real), 'Manual annotations cannot alter scoring/validation colors');
  const own = manager.serializeRoom(await snapshot(hardcore.roomId), hardcore.ids[0]);
  const other = manager.serializeRoom(await snapshot(hardcore.roomId), hardcore.ids[1]);
  check(own.players[hardcore.ids[0]].guessedWords?.[0] === 'KELAM' && other.players[hardcore.ids[0]].guessedWords === undefined, 'Only the player receives their guess letters');
  check(!JSON.stringify(other).includes('sessionToken'), 'Snapshots contain no session tokens');
  await manager.processGuess(hardcore.roomId, hardcore.ids[1], 'KALEM', 0);
  await manager.processGuess(hardcore.roomId, hardcore.ids[0], 'KALEM', 1);
  check((await snapshot(hardcore.roomId)).players.get(hardcore.ids[0])!.score === 95, 'Hardcore manual colors do not change the 95-point second-attempt score');

  const unlimited = await fixture('CLASSIC', 1, { roundDuration: 86400 });
  const unlimitedStart = await start(unlimited.roomId, unlimited.ids[0]);
  await manager.tickRoom(unlimited.roomId, unlimitedStart.roundStartTime + 86400_000 * 2);
  check((await snapshot(unlimited.roomId)).status === 'PLAYING' && (await snapshot(unlimited.roomId)).timeRemaining === 86400, 'Unlimited rooms never run down the round clock');

  const relay = await fixture('RELAY_RACE', 4);
  for (let i = 0; i < 4; i++) await manager.changeTeam(relay.roomId, relay.ids[0], relay.ids[i], TEAM_NAMES[i]);
  check(!(await manager.changeTeam(relay.roomId, relay.ids[1], relay.ids[0], 'BLUE')), 'Non-host cannot move another player between teams');
  for (let round = 1; round <= 2; round++) {
    await start(relay.roomId, relay.ids[0]); await target(relay.roomId);
    for (const id of relay.ids) check((await manager.processGuess(relay.roomId, id, 'KALEM', 0)).success, 'Relay team solves shared board');
    const ended = await snapshot(relay.roomId);
    check(ended.status === 'ROUND_END' && TEAM_NAMES.every(name => ended.teams![name].score === round * 100 && ended.teams![name].roundScore === 100), 'All four relay teams retain cumulative scores after round ' + round);
  }
  const rotation = await fixture('RELAY_RACE', 4);
  for (const id of rotation.ids.slice(0,2)) await manager.changeTeam(rotation.roomId, rotation.ids[0], id, 'GREEN');
  for (const id of rotation.ids.slice(2)) await manager.changeTeam(rotation.roomId, rotation.ids[0], id, 'YELLOW');
  await start(rotation.roomId, rotation.ids[0]); await target(rotation.roomId);
  check(!(await manager.processGuess(rotation.roomId, rotation.ids[1], 'KALEM', 0)).success, 'Relay rejects out-of-turn guess');
  const clockRoom = await snapshot(rotation.roomId);
  clockRoom.teams!.GREEN.turnExpiresAt = Date.now() - 1;
  clockRoom.teams!.YELLOW.turnExpiresAt = Date.now() - 1;
  await storage.saveRoom(clockRoom.id, clockRoom); await manager.tickRoom(clockRoom.id);
  const rotated = await snapshot(clockRoom.id);
  check(rotated.teams!.GREEN.currentTurnPlayerId === rotation.ids[1] && rotated.teams!.YELLOW.currentTurnPlayerId === rotation.ids[3], 'Turn timeouts rotate GREEN and YELLOW as well as RED and BLUE');
  const token = rotated.players.get(rotation.ids[1])!.sessionToken;
  await manager.handleDisconnect(rotation.ids[1]);
  const rejoined = await manager.joinRoom(rotation.roomId, rotation.ids[1], 'relay-reconnected', token);
  check(rejoined.room?.teams!.GREEN.currentTurnPlayerId === 'relay-reconnected' && rejoined.room.teams!.GREEN.players.includes('relay-reconnected'), 'Relay reconnect remaps team membership and turn ownership');
  check((await manager.processGuess(rotation.roomId, 'relay-reconnected', 'KALEM', 0)).success, 'Reconnected relay player can play their turn');

  const teamClassic = await fixture('CLASSIC', 3, { isTeamPlay: true });
  await manager.changeTeam(teamClassic.roomId, teamClassic.ids[0], teamClassic.ids[1], 'RED');
  await start(teamClassic.roomId, teamClassic.ids[0]); await target(teamClassic.roomId);
  await manager.processGuess(teamClassic.roomId, teamClassic.ids[0], 'KALEM', 0);
  await manager.processGuess(teamClassic.roomId, teamClassic.ids[1], 'KELAM', 0);
  await manager.processGuess(teamClassic.roomId, teamClassic.ids[1], 'KALEM', 1);
  await manager.processGuess(teamClassic.roomId, teamClassic.ids[2], 'KALEM', 0);
  check((await snapshot(teamClassic.roomId)).teams!.RED.score === 98, 'Classic team score is the rounded average of member points');

  const duel = await fixture('DUEL');
  check(!(await manager.joinRoom(duel.roomId, 'Third', 'third')).player, 'Duel rejects a third player');
  await start(duel.roomId, duel.ids[0]); await target(duel.roomId);
  check(!(await manager.processGuess(duel.roomId, duel.ids[1], 'KALEM', 0)).success, 'Duel rejects out-of-turn guess');
  await manager.processGuess(duel.roomId, duel.ids[0], 'KELAM', 0);
  check((await snapshot(duel.roomId)).duelState!.currentTurnPlayerId === duel.ids[1], 'Duel hands over after a valid guess');
  await manager.processGuess(duel.roomId, duel.ids[1], 'KALEM', 1);
  check((await snapshot(duel.roomId)).players.get(duel.ids[1])!.score === 1, 'Duel awards one won round instead of Classic points');
  const round2 = await start(duel.roomId, duel.ids[0]);
  check(round2.duelState!.currentTurnPlayerId === duel.ids[1], 'Duel alternates the starting player');
  await manager.tickRoom(duel.roomId, round2.duelState!.turnExpiresAt! + 1);
  const tie = await snapshot(duel.roomId);
  check(tie.players.get(duel.ids[0])!.score === 1, 'Duel turn timeout awards the opponent once');
  await manager.tickRoom(duel.roomId, round2.duelState!.turnExpiresAt! + 2);
  check((await snapshot(duel.roomId)).players.get(duel.ids[0])!.score === 1, 'Repeated clock ticks do not duplicate the timeout award');
  await start(duel.roomId, duel.ids[0]);
  const overtime = await snapshot(duel.roomId); overtime.currentRound = 5;
  await storage.saveRoom(overtime.id, overtime);
  for (let row = 0; row < 6; row++) {
    const state = await snapshot(duel.roomId);
    const wrong = state.targetWord === 'KELAM' ? 'KALEM' : 'KELAM';
    await manager.processGuess(duel.roomId, state.duelState!.currentTurnPlayerId!, wrong, row);
  }
  const drawn = await snapshot(duel.roomId);
  check(drawn.status === 'ROUND_END' && drawn.totalRounds === 6, 'A tied Duel schedules a real sixth tiebreak round');
  check((await start(duel.roomId, duel.ids[0])).currentRound === 6, 'Duel tiebreak does not reset match scores');

  const rush = await fixture('WORD_RUSH', 1);
  const rushStart = await start(rush.roomId, rush.ids[0]);
  check(rushStart.roundDuration === 180 && rushStart.totalRounds === 1, 'Word Rush uses a single three-minute round');
  const firstWord = rushStart.targetWords![0];
  const solved = await manager.processGuess(rush.roomId, rush.ids[0], firstWord, 0);
  check(solved.validation?.shouldResetBoard && solved.room?.players.get(rush.ids[0])!.currentWordIndex === 1, 'Word Rush advances to the next word and resets the board');
  check(solved.room?.players.get(rush.ids[0])!.score === 1, 'Word Rush shows live solved-word score');
  const currentTarget = solved.room!.targetWords![1], wrong = currentTarget === 'KELAM' ? 'KALEM' : 'KELAM';
  for (let row = 0; row < 6; row++) await manager.processGuess(rush.roomId, rush.ids[0], wrong, row);
  const failedRush = await snapshot(rush.roomId);
  check(failedRush.players.get(rush.ids[0])!.currentWordIndex === 2 && failedRush.players.get(rush.ids[0])!.score === 1, 'Word Rush exhaustion advances without awarding a solved word');
  await manager.tickRoom(rush.roomId, rushStart.roundStartTime + 180_001);
  check((await snapshot(rush.roomId)).status === 'GAME_OVER', 'Word Rush finishes when its clock expires');
  check(manager.serializeRoom(await snapshot(rush.roomId)).targetWords?.length === 3, 'Word Rush final screen includes only reached words, not the unused future pool');

  const survival = await fixture('SURVIVAL');
  const survivalStart = await start(survival.roomId, survival.ids[0]);
  const survivalSolved = await manager.processGuess(survival.roomId, survival.ids[0], survivalStart.targetWords![0], 0);
  check(survivalSolved.validation?.bonusTime === 15, 'Survival awards three seconds for each green clue');
  await manager.tickRoom(survival.roomId, survivalStart.roundStartTime + 90_001);
  const survivor = await snapshot(survival.roomId);
  check(survivor.status === 'GAME_OVER' && !survivor.players.get(survival.ids[0])!.isEliminated && survivor.players.get(survival.ids[1])!.isEliminated, 'Survival ends with the actual last surviving player');

  const secret = await fixture('SECRET_WORD', 3);
  await start(secret.roomId, secret.ids[0]);
  for (const id of secret.ids) check(!(await manager.submitSecretWord(secret.roomId, id, 'KALEM')).error, 'Setter submits a valid secret');
  let phase = await snapshot(secret.roomId);
  check(phase.status === 'ROUND_SELECTION', 'All secrets submitted transitions into round selection');
  check(!JSON.stringify(manager.serializeRoom(phase)).includes('KALEM'), 'No secret word or private round-word map leaks in public snapshots');
  check((await manager.selectRoundSlot(secret.roomId, secret.ids[0], 0)).error, 'Round selection rejects slot zero');
  check((await manager.selectRoundSlot(secret.roomId, secret.ids[1], 2)).error, 'Round selection enforces turn order');
  await manager.selectRoundSlot(secret.roomId, secret.ids[0], 1);
  await manager.selectRoundSlot(secret.roomId, secret.ids[1], 2);
  phase = await snapshot(secret.roomId);
  check(phase.status === 'PLAYING' && phase.currentRound === 1 && phase.roundOwners?.[3] === secret.ids[2], 'Last available slot is assigned automatically');
  check(!(await manager.processGuess(secret.roomId, secret.ids[0], 'KALEM', 0)).success, 'Word setter cannot guess their own word');
  await manager.processGuess(secret.roomId, secret.ids[1], 'KALEM', 0);
  for (let row = 0; row < 6; row++) await manager.processGuess(secret.roomId, secret.ids[2], 'KELAM', row);
  const secretEnd = await snapshot(secret.roomId);
  check(secretEnd.players.get(secret.ids[0])!.roundScore === 100, 'Setter earns the original 100-point metric when one of two guessers fails');
  await start(secret.roomId, secret.ids[0]);
  for (const id of [secret.ids[0], secret.ids[2]]) for (let row = 0; row < 6; row++) await manager.processGuess(secret.roomId, id, 'KELAM', row);
  check((await snapshot(secret.roomId)).players.get(secret.ids[1])!.roundScore === -50, 'Setter gets the original -50 penalty if nobody solves');

  const departingSelector = await fixture('SECRET_WORD', 4);
  await start(departingSelector.roomId, departingSelector.ids[0]);
  for (const id of departingSelector.ids) await manager.submitSecretWord(departingSelector.roomId, id, 'KALEM');
  await manager.selectRoundSlot(departingSelector.roomId, departingSelector.ids[0], 4);
  await manager.leaveRoom(departingSelector.roomId, departingSelector.ids[1]);
  const afterDeparture = await snapshot(departingSelector.roomId);
  check(afterDeparture.totalRounds === 4 && afterDeparture.roundOwners?.[4] === departingSelector.ids[0], 'Departing selector cannot discard an already-chosen high-numbered slot');
  check(afterDeparture.roundSelectionOrder?.[afterDeparture.currentSelectorIndex!] === departingSelector.ids[2], 'Selection moves to the correct remaining player');
  await manager.selectRoundSlot(departingSelector.roomId, departingSelector.ids[2], 2);
  const selectionComplete = await snapshot(departingSelector.roomId);
  check(selectionComplete.status === 'PLAYING' && Object.keys(selectionComplete.roundOwners ?? {}).length === 4, 'Selection completes with every slot assigned after a participant leaves');
  check(!JSON.stringify(manager.serializeRoom(selectionComplete)).includes('KALEM'), 'Departing setter word remains private');

  const selectionTimeout = await fixture('SECRET_WORD');
  const waitingForWords = await start(selectionTimeout.roomId, selectionTimeout.ids[0]);
  await manager.tickRoom(selectionTimeout.roomId, waitingForWords.phaseEndsAt! + 1);
  const waitingForSlots = await snapshot(selectionTimeout.roomId);
  check(waitingForSlots.status === 'ROUND_SELECTION', 'Word-selection timeout assigns valid words automatically');
  await manager.tickRoom(selectionTimeout.roomId, waitingForSlots.phaseEndsAt! + 1);
  check((await snapshot(selectionTimeout.roomId)).status === 'PLAYING', 'Round-selection timeout advances into a playable round');
  await manager.leaveRoom(selectionTimeout.roomId, selectionTimeout.ids[1]);
  const setterAlone = await snapshot(selectionTimeout.roomId);
  check(setterAlone.status === 'GAME_OVER' && setterAlone.players.get(selectionTimeout.ids[0])!.score === 0,
    'Last Secret Word opponent leaving ends the match without penalizing the remaining setter');

  const daily = await manager.createRoom('DailyHost', 'daily-host', false, 'TR', true);
  const dailyStart = await start(daily.room.id, 'daily-host');
  await manager.processGuess(daily.room.id, 'daily-host', dailyStart.targetWord, 0);
  const dailyJoin = await manager.joinRoom(daily.room.id, 'DailyGuest', 'daily-guest');
  check(dailyJoin.player && !dailyJoin.player.isSpectator && dailyJoin.room?.status === 'PLAYING', 'Daily co-op remains joinable after host finishes');
  check((await snapshot(daily.room.id)).players.get('daily-host')!.score === 0, 'Daily co-op has no point/time competition');

  // Public room visibility & active mid-game join rules
  const liveClassic = await fixture('CLASSIC', 2);
  await start(liveClassic.roomId, liveClassic.ids[0]); await target(liveClassic.roomId);
  check((await manager.getPublicRooms()).some(r => r.id === liveClassic.roomId && r.status === 'PLAYING'), 'Started public CLASSIC room remains visible in public rooms');
  const lateClassic = await manager.joinRoom(liveClassic.roomId, 'LateClassic', 'late-classic');
  check(Boolean(lateClassic.player) && lateClassic.player!.score === 0 && lateClassic.player!.isSpectator, 'Late joiner enters active CLASSIC room with 0 points as a spectator');
  check(!(await manager.processGuess(liveClassic.roomId, 'late-classic', 'KALEM', 0)).success, 'Late CLASSIC joiner cannot guess in the active round');
  await manager.processGuess(liveClassic.roomId, liveClassic.ids[1], 'KELAM', 0);
  await manager.leaveRoom(liveClassic.roomId, liveClassic.ids[1]);
  const returned = await manager.joinRoom(liveClassic.roomId, liveClassic.ids[1], liveClassic.ids[1]);
  check(returned.player?.isSpectator, 'Leaving and rejoining mid-round does not grant a fresh board');
  check(!(await manager.processGuess(liveClassic.roomId, liveClassic.ids[1], 'KALEM', 0)).success, 'Returning CLASSIC player cannot guess the known word');
  await manager.processGuess(liveClassic.roomId, liveClassic.ids[0], 'KALEM', 0);
  const lateRoundEnd = await snapshot(liveClassic.roomId);
  check(lateRoundEnd.status === 'ROUND_END' && lateRoundEnd.players.get('late-classic')!.score === 0, 'Spectators neither block the round end nor score');
  const betweenRounds = await manager.joinRoom(liveClassic.roomId, 'BetweenRounds', 'between-rounds');
  check(!betweenRounds.player?.isSpectator, 'Joining between rounds is not spectating');
  const nextClassic = (await manager.startRound(liveClassic.roomId, undefined, 1)).room!;
  check(nextClassic.currentRound === 2 && [...nextClassic.players.values()].every(p => !p.isSpectator), 'Spectators become players in the next CLASSIC round');
  await target(liveClassic.roomId);
  check((await manager.processGuess(liveClassic.roomId, 'late-classic', 'KALEM', 0)).success, 'Late CLASSIC joiner can guess in the next round');

  const lateTeam = await fixture('CLASSIC', 2, { isTeamPlay: true });
  await start(lateTeam.roomId, lateTeam.ids[0]);
  const teamGuest = await manager.joinRoom(lateTeam.roomId, 'LateTeam', 'late-team');
  const guestTeam = teamGuest.player!.team!;
  check(teamGuest.player!.isSpectator && !teamGuest.room!.teams![guestTeam].players.includes('late-team'), 'Late team joiner spectates outside the active roster');
  for (const id of lateTeam.ids) await manager.processGuess(lateTeam.roomId, id, (await snapshot(lateTeam.roomId)).targetWord, 0);
  const nextTeam = (await manager.startRound(lateTeam.roomId, undefined, 1)).room!;
  check(nextTeam.teams![guestTeam].players.includes('late-team'), 'Late team joiner is on the roster in the next round');

  const abandoned = await fixture('CLASSIC', 1, { roundDuration: 86_400 });
  await start(abandoned.roomId, abandoned.ids[0]);
  await manager.joinRoom(abandoned.roomId, 'Waiting', 'waiting-spectator');
  await manager.leaveRoom(abandoned.roomId, abandoned.ids[0]);
  const abandonedRoom = await snapshot(abandoned.roomId);
  check(abandonedRoom.status === 'ROUND_END' && abandonedRoom.players.get('waiting-spectator')!.isHost, 'Untimed round ends when only spectators remain');

  const liveRush = await fixture('WORD_RUSH', 1);
  const liveRushStart = await start(liveRush.roomId, liveRush.ids[0]);
  check((await manager.getPublicRooms()).some(r => r.id === liveRush.roomId && r.status === 'PLAYING'), 'Started public WORD_RUSH room remains visible in public rooms');
  const lateRush = await manager.joinRoom(liveRush.roomId, 'LateRush', 'late-rush');
  check(Boolean(lateRush.player) && lateRush.player!.score === 0 && !lateRush.player!.isSpectator, 'Late joiner enters active WORD_RUSH room with 0 points');
  check((await manager.processGuess(liveRush.roomId, 'late-rush', liveRushStart.targetWords![0], 0)).success, 'Late WORD_RUSH joiner can solve words immediately');

  const liveRelay = await fixture('RELAY_RACE', 2);
  await start(liveRelay.roomId, liveRelay.ids[0]); await target(liveRelay.roomId);
  check((await manager.getPublicRooms()).some(r => r.id === liveRelay.roomId && r.status === 'PLAYING'), 'Started public RELAY_RACE room remains visible in public rooms');
  const lateRelay = await manager.joinRoom(liveRelay.roomId, 'LateRelay', 'late-relay');
  check(Boolean(lateRelay.player) && !lateRelay.player!.isSpectator && Boolean(lateRelay.player!.team), 'Late RELAY_RACE joiner is assigned to a team as an active player');
  check(lateRelay.room?.teams?.[lateRelay.player!.team!]?.players.includes('late-relay'), 'Late RELAY_RACE joiner is registered on their team roster');
  check((await manager.processGuess(liveRelay.roomId, 'late-relay', 'KALEM', 0)).success, 'Late RELAY_RACE joiner can play on their newly active team');

  const liveSurvival = await fixture('SURVIVAL', 2);
  await start(liveSurvival.roomId, liveSurvival.ids[0]);
  check(!(await manager.getPublicRooms()).some(r => r.id === liveSurvival.roomId), 'Started SURVIVAL room is hidden from public rooms');
  check(!(await manager.joinRoom(liveSurvival.roomId, 'LateSurvival', 'late-survival')).player, 'Started SURVIVAL room rejects new mid-game players');

  const liveSecret = await fixture('SECRET_WORD', 2);
  await start(liveSecret.roomId, liveSecret.ids[0]);
  check(!(await manager.getPublicRooms()).some(r => r.id === liveSecret.roomId), 'Started SECRET_WORD room is hidden from public rooms');
  check(!(await manager.joinRoom(liveSecret.roomId, 'LateSecret', 'late-secret')).player, 'Started SECRET_WORD room rejects new mid-game players');

  const concurrent = await fixture('CLASSIC', 1);
  await start(concurrent.roomId, concurrent.ids[0]); await target(concurrent.roomId);
  const secondManager = new RoomManager(storage);
  const replies = await Promise.all([manager, secondManager].map(m => m.processGuess(concurrent.roomId, concurrent.ids[0], 'KALEM', 0)));
  check(replies.filter(r => r.success).length === 1 && (await snapshot(concurrent.roomId)).players.get(concurrent.ids[0])!.score === 100, 'Two managers cannot double-award a concurrent guess');
  secondManager.shutdown();
  const restart = new RoomManager(storage); await restart.initialize();
  check((await restart.getRoom(secret.roomId))?.roundOwners?.[1] === secret.ids[0], 'Persisted snapshots recover secret ownership and scoring across manager restart');
  restart.shutdown();
}

interface Ack { success: boolean; error?: string; room?: SerializedRoom; player?: { id: string; sessionToken: string; matrix: string[][] }; colors?: string[]; }
function emit(socket: ClientSocket, event: string, data: unknown): Promise<Ack> {
  return new Promise((resolve, reject) => socket.timeout(3000).emit(event, data, (error: Error | null, reply: Ack) => error ? reject(error) : resolve(reply)));
}
async function networkTests() {
  const server = http.createServer();
  const io = new Server(server);
  const store = new MemoryRoomStorage();
  const networkManager = setupSockets(io, store);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const clients: ClientSocket[] = [];
  try {
    for (let i = 0; i < 3; i++) {
      const socket = clientIO('http://127.0.0.1:' + (server.address() as AddressInfo).port, { transports: ['websocket'], forceNew: true });
      clients.push(socket);
      await new Promise<void>((resolve, reject) => { socket.once('connect', resolve); socket.once('connect_error', reject); });
    }
    const [host, guest, outsider] = clients;
    const orphan = await networkManager.createRoom('OrphanHost', 'dead-socket-from-old-boot', true, 'TR');
    check((await networkManager.getPublicRooms()).some(r => r.id === orphan.room.id), 'Orphaned room exists before startup reconciliation');
    await networkManager.reconcileOrphanedPlayers(true);
    check(!(await networkManager.getPublicRooms()).some(r => r.id === orphan.room.id), 'Startup reconciliation hides orphaned Redis rooms immediately');
    assert.ok(host.id);
    const hostId = host.id;
    const activeGame = await networkManager.createRoom('ActiveHost', hostId, false, 'TR');
    await networkManager.startRound(activeGame.room.id, hostId);
    const activeSnap = await store.getRoom(activeGame.room.id);
    assert.ok(activeSnap);
    activeSnap.lastActivity = Date.now() - 120_000;
    await store.saveRoom(activeGame.room.id, activeSnap);
    await networkManager.reconcileOrphanedPlayers(false);
    check(!(await store.getRoom(activeGame.room.id))?.players.get(hostId)?.isDisconnected, 'Periodic sweep never disconnects a live playing player');
    const healed = await store.getRoom(activeGame.room.id);
    assert.ok(healed);
    healed.players.get(hostId)!.isDisconnected = true;
    await store.saveRoom(activeGame.room.id, healed);
    const guessAfterHeal = await networkManager.processGuess(activeGame.room.id, hostId, 'KALEM', 0);
    check(guessAfterHeal.success && !guessAfterHeal.room?.players.get(hostId)?.isDisconnected, 'Live guess heals stale disconnected flag instead of blocking the round');
    await networkManager.leaveRoom(activeGame.room.id, hostId);
    for (const mode of GAME_MODES) {
      RateLimiter.getInstance().reset();
      const created = await emit(host, 'create_room', { nickname: 'NetworkHost', isPublic: true, gameMode: mode, difficulty: 'HARDCORE', chatEnabled: true, language: 'TR' });
      check(created.success && created.room?.gameMode === mode, mode + ' socket create accepts restored mode');
      const id = created.room!.id;
      check((await emit(guest, 'join_room', { roomId: id, nickname: 'NetworkGuest' })).success, mode + ' socket join succeeds');
      check((await emit(host, 'start_game', id)).success, mode + ' socket start succeeds');
      if (mode === 'SECRET_WORD') {
        check((await emit(host, 'submit_secret_word', { roomId: id, word: 'KALEM' })).success, 'Secret selection socket accepts valid word');
        check(!(await emit(outsider, 'submit_secret_word', { roomId: id, word: 'KALEM' })).success, 'Secret selection socket rejects non-member');
      } else {
        const state = await store.getRoom(id); assert.ok(state);
        state.targetWord = 'KALEM';
        if (state.targetWords?.length) state.targetWords[0] = 'KALEM';
        await store.saveRoom(id, state);
        const guessed = await emit(host, 'submit_guess', { roomId: id, guessWord: 'KELAM', rowIndex: 0 });
        check(guessed.success && guessed.colors?.every(color => color === 'empty'), mode + ' socket guess preserves Hardcore secrecy');
        const returned = await emit(host, 'join_room', { roomId: id, nickname: 'NetworkHost', sessionToken: created.player!.sessionToken });
        check(returned.player?.matrix[0].every(color => color === 'empty'), mode + ' reconnect acknowledgement cannot expose real colors');
      }
      check(!(await emit(outsider, 'send_chat_message', { roomId: id, message: 'forbidden' })).success, 'Chat rejects a non-member');
      RateLimiter.getInstance().reset();
      const message = new Promise<{ message: string }>(resolve => guest.once('chat_message_received', resolve));
      check((await emit(host, 'send_chat_message', { roomId: id, message: 'Hello friends' })).success, 'Room member can send chat');
      check((await message).message === 'Hello friends', 'Chat reaches the other room member');
      host.emit('leave_room', id); guest.emit('leave_room', id);
    }
    RateLimiter.getInstance().reset();
    const resumedDaily = await emit(host, 'create_room', {
      nickname: 'DailyResumeHost',
      isPublic: false,
      language: 'TR',
      isDaily: true,
      savedGuesses: ['KALEM', 'KELAM'],
    });
    check(resumedDaily.success && resumedDaily.room?.isDaily === true, 'Daily socket create returns an active daily room');
    const dailyPlayerSnap = resumedDaily.room?.players[hostId];
    check((dailyPlayerSnap?.attemptsCount ?? 0) >= 1 && dailyPlayerSnap?.guessedWords?.[0] === 'KALEM', 'Daily create_room replays savedGuesses to prevent attempt resets');
    const dailyCheck = await new Promise<{ exists: boolean; isDaily?: boolean }>((resolve, reject) =>
      guest.timeout(3000).emit('check_room', resumedDaily.room!.id, (err: Error | null, reply: { exists: boolean; isDaily?: boolean }) => err ? reject(err) : resolve(reply)),
    );
    check(dailyCheck.exists && dailyCheck.isDaily === true, 'check_room exposes isDaily flag for daily rooms');
    host.emit('leave_room', resumedDaily.room!.id);
  } finally {
    clients.forEach(socket => socket.close());
    networkManager.shutdown();
    await new Promise<void>(resolve => io.close(() => resolve()));
  }
}

async function run() {
  try { await testRules(); await networkTests(); console.log('Restored mode checks: ' + passed + ' passed.'); }
  finally { manager.shutdown(); }
}
void run().catch(error => { console.error(error); process.exitCode = 1; });
