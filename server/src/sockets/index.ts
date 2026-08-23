import { Server, Socket } from 'socket.io';
import { InputValidator } from '../security/InputValidator';
import { RateLimiter } from '../security/RateLimiter';
import { createRoomStorage, IRoomStorage } from '../storage';
import { RoomManager } from './RoomManager';

type Language = 'EN' | 'TR';
type Ack<T> = (response: T) => void;
type BasicResponse = { success: boolean; error?: string };
type RoomResponse = BasicResponse & { room?: ReturnType<RoomManager['serializeRoom']>; player?: unknown };

interface CreateRoomRequest {
  nickname?: unknown;
  isPublic?: unknown;
  language?: unknown;
  isDaily?: unknown;
  roundDuration?: unknown;
  maxGuesses?: unknown;
  isHardMode?: unknown;
}

interface JoinRoomRequest {
  roomId?: unknown;
  nickname?: unknown;
  sessionToken?: unknown;
}

interface GuessRequest {
  roomId?: unknown;
  guessWord?: unknown;
  rowIndex?: unknown;
}

function respond<T>(callback: Ack<T> | undefined, response: T): void {
  if (typeof callback === 'function') callback(response);
}

function parseLanguage(value: unknown): Language {
  return value === 'EN' ? 'EN' : 'TR';
}

export const setupSockets = (io: Server, storage: IRoomStorage = createRoomStorage()): RoomManager => {
  const roomManager = new RoomManager(storage);
  roomManager.setIO(io);
  const rateLimiter = RateLimiter.getInstance();

  io.on('connection', (socket: Socket) => {
    console.log(`[Socket.io] Client connected: ${socket.id}`);

    socket.on('get_public_rooms', async (callback?: Ack<Array<Record<string, unknown>>>) => {
      respond(callback, await roomManager.getPublicRooms());
    });

    socket.on('create_room', async (data: CreateRoomRequest, callback?: Ack<RoomResponse>) => {
      const limitCheck = rateLimiter.checkLimit(socket.id, 'create_room');
      if (!limitCheck.allowed) return respond(callback, { success: false, error: limitCheck.error });

      const nickname = InputValidator.validateNickname(data?.nickname);
      if (!nickname.isValid) return respond(callback, { success: false, error: nickname.error });

      try {
        const isDaily = Boolean(data?.isDaily);
        const created = await roomManager.createRoom(
          nickname.sanitized,
          socket.id,
          Boolean(data?.isPublic),
          parseLanguage(data?.language),
          isDaily,
          {
            roundDuration: typeof data?.roundDuration === 'number' ? data.roundDuration : undefined,
            maxGuesses: typeof data?.maxGuesses === 'number' ? data.maxGuesses : undefined,
            isHardMode: Boolean(data?.isHardMode),
          },
        );
        socket.join(created.room.id);

        let responseRoom = created.room;
        if (isDaily) {
          const started = await roomManager.startRound(created.room.id, socket.id);
          if (started.room) responseRoom = started.room;
        }

        respond(callback, {
          success: true,
          room: roomManager.serializeRoom(responseRoom),
          player: created.player,
        });
        io.emit('public_rooms_updated', await roomManager.getPublicRooms());
      } catch (error) {
        console.error('[Socket.io] create_room failed:', error);
        respond(callback, { success: false, error: 'Oda oluşturulamadı. Lütfen tekrar deneyin.' });
      }
    });

    socket.on('quick_match', async (
      data: { nickname?: unknown; language?: unknown },
      callback?: Ack<RoomResponse>,
    ) => {
      const limitCheck = rateLimiter.checkLimit(socket.id, 'join_room');
      if (!limitCheck.allowed) return respond(callback, { success: false, error: limitCheck.error });

      const nickname = InputValidator.validateNickname(data?.nickname);
      if (!nickname.isValid) return respond(callback, { success: false, error: nickname.error });

      try {
        const result = await roomManager.quickMatch(nickname.sanitized, socket.id, parseLanguage(data?.language));
        if (!result.room || !result.player) {
          return respond(callback, { success: false, error: result.error ?? 'Eşleşme bulunamadı.' });
        }
        socket.join(result.room.id);
        respond(callback, {
          success: true,
          room: roomManager.serializeRoom(result.room),
          player: result.player,
        });
        io.to(result.room.id).emit('room_updated', roomManager.serializeRoom(result.room));
        io.emit('public_rooms_updated', await roomManager.getPublicRooms());
      } catch (error) {
        console.error('[Socket.io] quick_match failed:', error);
        respond(callback, { success: false, error: 'Hızlı eşleşme başlatılamadı.' });
      }
    });

    socket.on('check_room', async (rawRoomId: unknown, callback?: Ack<Record<string, unknown>>) => {
      const roomId = InputValidator.validateRoomId(rawRoomId);
      if (!roomId.isValid) return respond(callback, { exists: false });
      const room = await roomManager.getRoom(roomId.roomId);
      respond(callback, room
        ? { exists: true, language: room.language, isFull: room.players.size >= 8, status: room.status }
        : { exists: false });
    });

    socket.on('join_room', async (data: JoinRoomRequest, callback?: Ack<RoomResponse>) => {
      const limitCheck = rateLimiter.checkLimit(socket.id, 'join_room');
      if (!limitCheck.allowed) return respond(callback, { success: false, error: limitCheck.error });

      const roomId = InputValidator.validateRoomId(data?.roomId);
      if (!roomId.isValid) return respond(callback, { success: false, error: roomId.error });
      const nickname = InputValidator.validateNickname(data?.nickname);
      if (!nickname.isValid) return respond(callback, { success: false, error: nickname.error });
      const sessionToken = typeof data?.sessionToken === 'string' ? data.sessionToken : undefined;

      const result = await roomManager.joinRoom(roomId.roomId, nickname.sanitized, socket.id, sessionToken);
      if (!result.room || !result.player) {
        return respond(callback, { success: false, error: result.error ?? 'Odaya katılınamadı.' });
      }

      socket.join(result.room.id);
      respond(callback, {
        success: true,
        room: roomManager.serializeRoom(result.room),
        player: result.player,
      });
      io.to(result.room.id).emit('room_updated', roomManager.serializeRoom(result.room));
      io.emit('public_rooms_updated', await roomManager.getPublicRooms());
    });

    socket.on('leave_room', async (rawRoomId: unknown) => {
      const roomId = InputValidator.validateRoomId(rawRoomId);
      if (!roomId.isValid) return;
      socket.leave(roomId.roomId);
      const room = await roomManager.leaveRoom(roomId.roomId, socket.id);
      if (room) io.to(room.id).emit('room_updated', roomManager.serializeRoom(room));
      io.emit('public_rooms_updated', await roomManager.getPublicRooms());
    });

    socket.on('change_color', async (data: { roomId?: unknown; color?: unknown }) => {
      const roomId = InputValidator.validateRoomId(data?.roomId);
      if (!roomId.isValid || typeof data?.color !== 'string') return;
      const room = await roomManager.changeColor(roomId.roomId, socket.id, data.color);
      if (room) io.to(room.id).emit('room_updated', roomManager.serializeRoom(room));
    });

    socket.on('send_reaction', (data: { roomId?: unknown; emoji?: unknown }) => {
      const roomId = InputValidator.validateRoomId(data?.roomId);
      const allowedReactions = new Set(['👏', '🔥', '😮', '😂', '💚', '🎉']);
      if (!roomId.isValid || typeof data?.emoji !== 'string' || !allowedReactions.has(data.emoji)) return;
      io.to(roomId.roomId).emit('room_reaction', { playerId: socket.id, emoji: data.emoji });
    });

    socket.on('start_game', async (rawRoomId: unknown, callback?: Ack<BasicResponse>) => {
      const roomId = InputValidator.validateRoomId(rawRoomId);
      if (!roomId.isValid) return respond(callback, { success: false, error: roomId.error });

      const result = await roomManager.startRound(roomId.roomId, socket.id);
      if (!result.room) return respond(callback, { success: false, error: result.error });

      respond(callback, { success: true });
      io.to(roomId.roomId).emit('room_updated', roomManager.serializeRoom(result.room));
      io.to(roomId.roomId).emit('game_started');
      io.emit('public_rooms_updated', await roomManager.getPublicRooms());
    });

    socket.on('submit_guess', async (data: GuessRequest, callback?: Ack<Record<string, unknown>>) => {
      const limitCheck = rateLimiter.checkLimit(socket.id, 'guess');
      if (!limitCheck.allowed) return respond(callback, { success: false, error: limitCheck.error });

      const roomId = InputValidator.validateRoomId(data?.roomId);
      if (!roomId.isValid) return respond(callback, { success: false, error: roomId.error });
      const row = InputValidator.validateRowIndex(data?.rowIndex);
      if (!row.isValid) return respond(callback, { success: false, error: row.error });

      const room = await roomManager.getRoom(roomId.roomId);
      const word = InputValidator.validateGuessWord(data?.guessWord, room?.language ?? 'TR');
      if (!word.isValid) return respond(callback, { success: false, error: word.error });

      const result = await roomManager.processGuess(roomId.roomId, socket.id, word.normalized, row.index);
      if (!result.success || !result.validation || !result.room) {
        return respond(callback, { success: false, error: result.error ?? 'Geçersiz tahmin.' });
      }

      respond(callback, {
        success: true,
        colors: result.validation.colors,
        isSolved: result.validation.isSolved,
      });
      io.to(roomId.roomId).emit('room_updated', roomManager.serializeRoom(result.room));
    });

    socket.on('disconnect', async (reason: string) => {
      console.log(`[Socket.io] Client disconnected: ${socket.id} (${reason})`);
      rateLimiter.reset(socket.id);
      const changes = await roomManager.handleDisconnect(socket.id);
      for (const change of changes) {
        if (change.room) io.to(change.roomId).emit('room_updated', roomManager.serializeRoom(change.room));
      }
      if (changes.length > 0) io.emit('public_rooms_updated', await roomManager.getPublicRooms());
    });

    socket.on('ping_check', (_clientTimestamp: unknown, callback?: Ack<number>) => {
      respond(callback, Date.now());
    });
  });

  return roomManager;
};
