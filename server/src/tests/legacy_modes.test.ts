import http from 'http';
import { Server } from 'socket.io';
import { io as createClient, Socket as ClientSocket } from 'socket.io-client';
import { setupSockets } from '../sockets';

type GameMode = 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE' | 'SECRET_WORD' | 'DUEL';
type RoomStatus = 'LOBBY' | 'PLAYING' | 'WORD_SELECTION';

interface PlayerSnapshot {
  hasSubmittedSecretWord?: boolean;
  guessedWords?: string[];
  attemptsCount?: number;
}

interface RoomSnapshot {
  id: string;
  gameMode: GameMode;
  difficulty?: 'NORMAL' | 'HARDCORE';
  status: RoomStatus;
  players: Record<string, PlayerSnapshot>;
}

interface AckResponse {
  success: boolean;
  error?: string;
  room?: RoomSnapshot;
  player?: { id: string; sessionToken: string; nickname: string };
}

const assert = (condition: boolean, message: string) => {
  if (!condition) {
    throw new Error(`FAIL: ${message}`);
  }
  console.log(`PASS: ${message}`);
};

const emitAck = <T>(socket: ClientSocket, event: string, data: unknown) =>
  new Promise<T>((resolve) => socket.emit(event, data, resolve));

const waitForRoom = (
  socket: ClientSocket,
  predicate: (room: RoomSnapshot) => boolean
) => new Promise<RoomSnapshot>((resolve, reject) => {
  const timeout = setTimeout(() => {
    socket.off('room_updated', handler);
    reject(new Error('Timed out while waiting for room update'));
  }, 3000);

  const handler = (room: RoomSnapshot) => {
    if (!predicate(room)) return;
    clearTimeout(timeout);
    socket.off('room_updated', handler);
    resolve(room);
  };

  socket.on('room_updated', handler);
});

const connectClient = (url: string) => new Promise<ClientSocket>((resolve, reject) => {
  const socket = createClient(url, { transports: ['websocket'], forceNew: true });
  socket.once('connect', () => resolve(socket));
  socket.once('connect_error', reject);
});

const run = async () => {
  console.log('Starting Legacy mode integration tests...');
  const httpServer = http.createServer();
  const io = new Server(httpServer, { cors: { origin: true } });
  setupSockets(io);

  await new Promise<void>((resolve) => httpServer.listen(3100, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:3100';

  const scenarios: Array<{
    mode: GameMode;
    difficulty: 'NORMAL' | 'HARDCORE';
    expectedStatus: RoomStatus;
  }> = [
    { mode: 'CLASSIC', difficulty: 'NORMAL', expectedStatus: 'PLAYING' },
    { mode: 'CLASSIC', difficulty: 'HARDCORE', expectedStatus: 'PLAYING' },
    { mode: 'WORD_RUSH', difficulty: 'NORMAL', expectedStatus: 'PLAYING' },
    { mode: 'SURVIVAL', difficulty: 'NORMAL', expectedStatus: 'PLAYING' },
    { mode: 'RELAY_RACE', difficulty: 'NORMAL', expectedStatus: 'PLAYING' },
    { mode: 'SECRET_WORD', difficulty: 'NORMAL', expectedStatus: 'WORD_SELECTION' },
    { mode: 'DUEL', difficulty: 'NORMAL', expectedStatus: 'PLAYING' },
  ];

  try {
    for (const [index, scenario] of scenarios.entries()) {
      const host = await connectClient(url);
      const guest = await connectClient(url);

      try {
        const created = await emitAck<AckResponse>(host, 'create_room', {
          nickname: `Host${index}`,
          isPublic: false,
          language: 'TR',
          roundDuration: 90,
          maxGuesses: 6,
          isHardMode: false,
          gameMode: scenario.mode,
          isTeamPlay: false,
          difficulty: scenario.difficulty,
          chatEnabled: false,
        });

        assert(created.success && Boolean(created.room), `${scenario.mode} room is created`);
        const roomId = created.room!.id;

        const joined = await emitAck<AckResponse>(guest, 'join_room', {
          roomId,
          nickname: `Guest${index}`,
        });
        assert(joined.success, `${scenario.mode} accepts a second player`);

        const updatePromise = waitForRoom(
          host,
          (room) => room.id === roomId && room.status === scenario.expectedStatus
        );
        const started = await emitAck<AckResponse>(host, 'start_game', roomId);
        assert(started.success, `${scenario.mode} start command succeeds`);
        const updatedRoom = await updatePromise;
        assert(updatedRoom.gameMode === scenario.mode, `${scenario.mode} remains selected after start`);
        assert(updatedRoom.status === scenario.expectedStatus, `${scenario.mode} enters ${scenario.expectedStatus}`);

        if (scenario.difficulty === 'HARDCORE') {
          assert(updatedRoom.difficulty === 'HARDCORE', 'Hardcore difficulty survives serialization');
        }

        if (scenario.mode === 'CLASSIC') {
          const ownUpdate = waitForRoom(host, room => room.players[host.id!]?.attemptsCount === 1);
          const opponentUpdate = waitForRoom(guest, room => room.players[host.id!]?.attemptsCount === 1);
          const guessed = await emitAck<AckResponse>(host, 'submit_guess', { roomId, guessWord: 'KALEM', rowIndex: 0 });
          assert(guessed.success, 'Valid Classic guess is accepted');
          const [own, opponent] = await Promise.all([ownUpdate, opponentUpdate]);
          assert(own.players[host.id!].guessedWords?.[0] === 'KALEM', 'Own snapshot retains guess letters');
          assert(opponent.players[host.id!].guessedWords === undefined, 'Opponent snapshot never receives live guess letters');
        }

        if (scenario.mode === 'SECRET_WORD') {
          const secretUpdate = waitForRoom(
            host,
            (room) => Boolean(room.players[host.id!]?.hasSubmittedSecretWord)
          );
          const submitted = await emitAck<AckResponse>(host, 'submit_secret_word', {
            roomId,
            word: 'KALEM',
          });
          assert(submitted.success, 'Secret Word accepts a valid private word');
          const secretRoom = await secretUpdate;
          const serialized = JSON.stringify(secretRoom);
          assert(!serialized.includes('KALEM'), 'Secret Word value is not leaked in room broadcasts');
          assert(!serialized.includes('secretWord'), 'Private secretWord field is not serialized');
        }

        if (scenario.mode === 'CLASSIC' && scenario.difficulty === 'NORMAL') {
          const oldId = guest.id!;
          const token = joined.player!.sessionToken;
          guest.close();
          const resumedClient = await connectClient(url);
          try {
            const rejected = await emitAck<AckResponse>(resumedClient, 'resume_room', { roomId, sessionToken: 'wrong-token' });
            assert(!rejected.success, 'Invalid reconnect token is rejected');
            const resumed = await emitAck<AckResponse>(resumedClient, 'resume_room', { roomId, sessionToken: token });
            assert(resumed.success && resumed.player?.id === resumedClient.id, 'Disconnected player resumes with a new socket');
            assert(!resumed.room?.players[oldId] && Boolean(resumed.room?.players[resumedClient.id!]), 'Room player identity is remapped');
          } finally {
            resumedClient.close();
          }
        }
      } finally {
        host.close();
        guest.close();
      }
    }
  } finally {
    io.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  }

  console.log('All Legacy mode integration tests passed.');
};

run()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
