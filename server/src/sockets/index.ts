import { randomUUID } from 'crypto';
import { GAME_MODES, TEAM_NAMES } from '../engines/ModeRules';
import { GameMode, TeamName, TileColor } from '../models/types';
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
  gameMode?: unknown;
  difficulty?: unknown;
  isTeamPlay?: unknown;
  chatEnabled?: unknown;
  savedGuesses?: unknown;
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

function safeOn(
  socket: Socket,
  event: string,
  handler: (...args: unknown[]) => Promise<void>,
  fallbackError = 'Sunucu hatası oluştu. Lütfen tekrar deneyin.',
): void {
  socket.on(event, (...args: unknown[]) => {
    void handler(...args).catch(error => {
      console.error(`[Socket.io] ${event} failed:`, error);
      const lastArg = args[args.length - 1];
      if (typeof lastArg === 'function') {
        try {
          (lastArg as Ack<BasicResponse>)({ success: false, error: fallbackError });
        } catch {
          // Ignore ack errors if socket already closed.
        }
      }
    });
  });
}

export const setupSockets = (io: Server, storage: IRoomStorage = createRoomStorage()): RoomManager => {
  const roomManager = new RoomManager(storage);
  roomManager.setIO(io);
  const rateLimiter = RateLimiter.getInstance();

  io.on('connection', (socket: Socket) => {
    console.log(`[Socket.io] Client connected: ${socket.id}`);

    safeOn(socket, 'get_public_rooms', async (callback?: unknown) => {
      const ack = callback as Ack<Array<Record<string, unknown>>> | undefined;
      if (!rateLimiter.checkLimit(socket.id, 'notes').allowed) return respond(ack, []);
      respond(ack, await roomManager.getPublicRooms());
    });

    safeOn(socket, 'create_room', async (rawData?: unknown, rawCallback?: unknown) => {
      const data = rawData as CreateRoomRequest | undefined;
      const callback = rawCallback as Ack<RoomResponse> | undefined;
      const limitCheck = rateLimiter.checkLimit(socket.id, 'create_room');
      if (!limitCheck.allowed) return respond(callback, { success: false, error: limitCheck.error });

      const nickname = InputValidator.validateNickname(data?.nickname);
      if (!nickname.isValid) return respond(callback, { success: false, error: nickname.error });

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
          isHardMode: data?.isHardMode === true,
          gameMode: GAME_MODES.includes(data?.gameMode as GameMode) ? data?.gameMode as GameMode : 'CLASSIC',
          difficulty: data?.difficulty === 'HARDCORE' ? 'HARDCORE' : 'NORMAL',
          isTeamPlay: data?.isTeamPlay === true,
          chatEnabled: data?.chatEnabled === true,
        },
      );
      socket.join(created.room.id);

      let responseRoom = created.room;
      if (isDaily) {
        const started = await roomManager.startRound(created.room.id, socket.id);
        if (started.room) responseRoom = started.room;
        if (Array.isArray(data?.savedGuesses)) {
          const priorGuesses = data.savedGuesses
            .filter((entry): entry is string => typeof entry === 'string')
            .slice(0, responseRoom.maxGuesses);
          for (let row = 0; row < priorGuesses.length; row += 1) {
            const validated = InputValidator.validateGuessWord(priorGuesses[row], responseRoom.language);
            if (!validated.isValid) break;
            const replayed = await roomManager.processGuess(created.room.id, socket.id, validated.normalized, row);
            if (!replayed.success || !replayed.room) break;
            responseRoom = replayed.room;
            if (replayed.validation?.isSolved) break;
          }
        }
      }

      const serialized = roomManager.serializeRoom(responseRoom, socket.id);
      respond(callback, {
        success: true,
        room: serialized,
        player: { ...serialized.players[socket.id], sessionToken: created.player.sessionToken },
      });
      io.emit('public_rooms_updated', await roomManager.getPublicRooms());
    }, 'Oda oluşturulamadı. Lütfen tekrar deneyin.');

    safeOn(socket, 'quick_match', async (rawData?: unknown, rawCallback?: unknown) => {
      const data = rawData as { nickname?: unknown; language?: unknown } | undefined;
      const callback = rawCallback as Ack<RoomResponse> | undefined;
      const limitCheck = rateLimiter.checkLimit(socket.id, 'join_room');
      if (!limitCheck.allowed) return respond(callback, { success: false, error: limitCheck.error });

      const nickname = InputValidator.validateNickname(data?.nickname);
      if (!nickname.isValid) return respond(callback, { success: false, error: nickname.error });

      const result = await roomManager.quickMatch(nickname.sanitized, socket.id, parseLanguage(data?.language));
      if (!result.room || !result.player) {
        return respond(callback, { success: false, error: result.error ?? 'Eşleşme bulunamadı.' });
      }
      socket.join(result.room.id);
      const serialized = roomManager.serializeRoom(result.room, socket.id);
      respond(callback, {
        success: true,
        room: serialized,
        player: { ...serialized.players[socket.id], sessionToken: result.player.sessionToken },
      });
      roomManager.publishRoom(result.room);
      io.emit('public_rooms_updated', await roomManager.getPublicRooms());
    }, 'Hızlı eşleşme başlatılamadı.');

    safeOn(socket, 'check_room', async (rawRoomId?: unknown, rawCallback?: unknown) => {
      const callback = rawCallback as Ack<Record<string, unknown>> | undefined;
      if (!rateLimiter.checkLimit(socket.id, 'notes').allowed) return respond(callback, { exists: false });
      const roomId = InputValidator.validateRoomId(rawRoomId);
      if (!roomId.isValid) return respond(callback, { exists: false });
      const room = await roomManager.getRoom(roomId.roomId);
      respond(callback, room
        ? { exists: true, language: room.language, isFull: room.players.size >= (room.gameMode === 'DUEL' ? 2 : 8), status: room.status, isDaily: Boolean(room.isDaily) }
        : { exists: false });
    });

    safeOn(socket, 'join_room', async (rawData?: unknown, rawCallback?: unknown) => {
      const data = rawData as JoinRoomRequest | undefined;
      const callback = rawCallback as Ack<RoomResponse> | undefined;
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
      const serialized = roomManager.serializeRoom(result.room, socket.id);
      respond(callback, {
        success: true,
        room: serialized,
        player: { ...serialized.players[socket.id], sessionToken: result.player.sessionToken },
      });
      roomManager.publishRoom(result.room);
      io.emit('public_rooms_updated', await roomManager.getPublicRooms());
    }, 'Odaya katılınamadı. Lütfen tekrar deneyin.');

    safeOn(socket, 'leave_room', async (rawRoomId?: unknown) => {
      if (!rateLimiter.checkLimit(socket.id, 'notes').allowed) return;
      const roomId = InputValidator.validateRoomId(rawRoomId);
      if (!roomId.isValid) return;
      const existing = await roomManager.getRoom(roomId.roomId);
      if (!existing?.players.has(socket.id)) return;
      socket.leave(roomId.roomId);
      const room = await roomManager.leaveRoom(roomId.roomId, socket.id);
      if (room) roomManager.publishRoom(room);
      io.emit('public_rooms_updated', await roomManager.getPublicRooms());
    });

    safeOn(socket, 'change_color', async (rawData?: unknown) => {
      const data = rawData as { roomId?: unknown; color?: unknown } | undefined;
      if (!rateLimiter.checkLimit(socket.id, 'social').allowed) return;
      const roomId = InputValidator.validateRoomId(data?.roomId);
      if (!roomId.isValid || typeof data?.color !== 'string') return;
      const room = await roomManager.changeColor(roomId.roomId, socket.id, data.color);
      if (room) roomManager.publishRoom(room);
    });

    safeOn(socket, 'send_reaction', async (rawData?: unknown) => {
      const data = rawData as { roomId?: unknown; emoji?: unknown } | undefined;
      const roomId = InputValidator.validateRoomId(data?.roomId);
      const allowed = new Set(['🤓', '😎', '😂', '😭', '🥳', '😲', '👏', '😡', '🔥', '😮', '💚', '🎉']);
      if (!roomId.isValid || typeof data?.emoji !== 'string' || !allowed.has(data.emoji)
        || !rateLimiter.checkLimit(socket.id, 'social').allowed) return;
      const room = await roomManager.getRoom(roomId.roomId);
      if (room?.players.has(socket.id)) io.to(roomId.roomId).emit('room_reaction', { playerId: socket.id, emoji: data.emoji });
    });

    safeOn(socket, 'change_team', async (rawData?: unknown, rawCallback?: unknown) => {
      const data = rawData as { roomId?: unknown; playerId?: unknown; team?: unknown } | undefined;
      const callback = rawCallback as Ack<BasicResponse> | undefined;
      if (!rateLimiter.checkLimit(socket.id, 'social').allowed) return respond(callback, { success: false, error: 'Çok hızlı istek gönderiyorsunuz.' });
      const id = InputValidator.validateRoomId(data?.roomId);
      if (!id.isValid || typeof data?.playerId !== 'string' || !TEAM_NAMES.includes(data?.team as TeamName)) return respond(callback, { success: false, error: 'Geçersiz takım.' });
      const room = await roomManager.changeTeam(id.roomId, socket.id, data.playerId, data.team as TeamName);
      if (room) roomManager.publishRoom(room);
      respond(callback, { success: Boolean(room), error: room ? undefined : 'Takım değiştirilemedi.' });
    });

    safeOn(socket, 'update_room_settings', async (rawData?: unknown, rawCallback?: unknown) => {
      const data = rawData as (Omit<CreateRoomRequest, 'nickname' | 'isPublic' | 'isDaily'> & { roomId?: unknown }) | undefined;
      const callback = rawCallback as Ack<BasicResponse> | undefined;
      const limitCheck = rateLimiter.checkLimit(socket.id, 'social');
      if (!limitCheck.allowed) return respond(callback, { success: false, error: limitCheck.error });
      const roomId = InputValidator.validateRoomId(data?.roomId);
      if (!roomId.isValid) return respond(callback, { success: false, error: roomId.error });
      const result = await roomManager.updateRoomSettings(roomId.roomId, socket.id, {
        language: data?.language === 'EN' || data?.language === 'TR' ? data.language : undefined,
        roundDuration: typeof data?.roundDuration === 'number' ? data.roundDuration : undefined,
        maxGuesses: typeof data?.maxGuesses === 'number' ? data.maxGuesses : undefined,
        isHardMode: typeof data?.isHardMode === 'boolean' ? data.isHardMode : undefined,
        gameMode: GAME_MODES.includes(data?.gameMode as GameMode) ? data?.gameMode as GameMode : undefined,
        difficulty: data?.difficulty === 'HARDCORE' || data?.difficulty === 'NORMAL' ? data.difficulty : undefined,
        isTeamPlay: typeof data?.isTeamPlay === 'boolean' ? data.isTeamPlay : undefined,
        chatEnabled: typeof data?.chatEnabled === 'boolean' ? data.chatEnabled : undefined,
      });
      if (!result.room) return respond(callback, { success: false, error: result.error });
      roomManager.publishRoom(result.room);
      io.emit('public_rooms_updated', await roomManager.getPublicRooms());
      respond(callback, { success: true });
    });

    safeOn(socket, 'toggle_ready', async (rawData?: unknown, rawCallback?: unknown) => {
      const data = rawData as { roomId?: unknown } | undefined;
      const callback = rawCallback as Ack<BasicResponse> | undefined;
      if (!rateLimiter.checkLimit(socket.id, 'social').allowed) return respond(callback, { success: false });
      const roomId = InputValidator.validateRoomId(data?.roomId);
      if (!roomId.isValid) return respond(callback, { success: false, error: roomId.error });
      const room = await roomManager.toggleReady(roomId.roomId, socket.id);
      if (room) roomManager.publishRoom(room);
      respond(callback, { success: Boolean(room) });
    });

    safeOn(socket, 'transfer_host', async (rawData?: unknown, rawCallback?: unknown) => {
      const data = rawData as { roomId?: unknown; targetPlayerId?: unknown } | undefined;
      const callback = rawCallback as Ack<BasicResponse> | undefined;
      if (!rateLimiter.checkLimit(socket.id, 'social').allowed) return respond(callback, { success: false });
      const roomId = InputValidator.validateRoomId(data?.roomId);
      if (!roomId.isValid || typeof data?.targetPlayerId !== 'string') {
        return respond(callback, { success: false, error: 'Geçersiz istek.' });
      }
      const result = await roomManager.transferHost(roomId.roomId, socket.id, data.targetPlayerId);
      if (!result.room) return respond(callback, { success: false, error: result.error });
      roomManager.publishRoom(result.room);
      respond(callback, { success: true });
    });

    safeOn(socket, 'submit_secret_word', async (rawData?: unknown, rawCallback?: unknown) => {
      const data = rawData as { roomId?: unknown; word?: unknown } | undefined;
      const callback = rawCallback as Ack<BasicResponse> | undefined;
      const id = InputValidator.validateRoomId(data?.roomId);
      if (!id.isValid || typeof data?.word !== 'string' || !rateLimiter.checkLimit(socket.id, 'selection').allowed) return respond(callback, { success: false, error: 'Geçersiz istek.' });
      const result = await roomManager.submitSecretWord(id.roomId, socket.id, data.word);
      if (result.room) roomManager.publishRoom(result.room);
      respond(callback, { success: Boolean(result.room && !result.error), error: result.error });
    });

    safeOn(socket, 'select_round_slot', async (rawData?: unknown, rawCallback?: unknown) => {
      const data = rawData as { roomId?: unknown; slotIndex?: unknown } | undefined;
      const callback = rawCallback as Ack<BasicResponse> | undefined;
      const id = InputValidator.validateRoomId(data?.roomId);
      if (!id.isValid || typeof data?.slotIndex !== 'number' || !rateLimiter.checkLimit(socket.id, 'selection').allowed) return respond(callback, { success: false, error: 'Geçersiz istek.' });
      const result = await roomManager.selectRoundSlot(id.roomId, socket.id, data.slotIndex);
      if (result.room) roomManager.publishRoom(result.room);
      respond(callback, { success: Boolean(result.room && !result.error), error: result.error });
    });

    safeOn(socket, 'update_manual_colors', async (rawData?: unknown, rawCallback?: unknown) => {
      const data = rawData as { roomId?: unknown; rowIndex?: unknown; colors?: unknown } | undefined;
      const callback = rawCallback as Ack<BasicResponse> | undefined;
      const id = InputValidator.validateRoomId(data?.roomId);
      if (!id.isValid || typeof data?.rowIndex !== 'number' || !Array.isArray(data?.colors)
        || !rateLimiter.checkLimit(socket.id, 'notes').allowed) return respond(callback, { success: false });
      const room = await roomManager.updateManualColors(id.roomId, socket.id, data.rowIndex, data.colors as TileColor[]);
      if (room) roomManager.publishRoom(room);
      respond(callback, { success: Boolean(room) });
    });

    safeOn(socket, 'send_chat_message', async (rawData?: unknown, rawCallback?: unknown) => {
      const data = rawData as { roomId?: unknown; message?: unknown } | undefined;
      const callback = rawCallback as Ack<BasicResponse> | undefined;
      const id = InputValidator.validateRoomId(data?.roomId);
      const limit = rateLimiter.checkLimit(socket.id, 'chat');
      if (!id.isValid || !limit.allowed || typeof data?.message !== 'string') return respond(callback, { success: false, error: limit.error ?? 'Geçersiz mesaj.' });
      const message = data.message.trim();
      if (!message || message.length > 200) return respond(callback, { success: false, error: 'Mesaj 1–200 karakter olmalı.' });
      const room = await roomManager.getRoom(id.roomId);
      const player = room?.players.get(socket.id);
      if (!room || !player || player.isDisconnected || !room.chatEnabled) return respond(callback, { success: false, error: 'Bu odada sohbet kullanılamıyor.' });
      io.to(room.id).emit('chat_message_received', {
        id: randomUUID(), playerId: socket.id, nickname: player.nickname, message, timestamp: Date.now(),
      });
      respond(callback, { success: true });
    });

    safeOn(socket, 'start_game', async (rawRoomId?: unknown, rawCallback?: unknown) => {
      const callback = rawCallback as Ack<BasicResponse> | undefined;
      if (!rateLimiter.checkLimit(socket.id, 'start_game').allowed) return respond(callback, { success: false, error: 'Çok hızlı istek gönderiyorsunuz.' });
      const roomId = InputValidator.validateRoomId(rawRoomId);
      if (!roomId.isValid) return respond(callback, { success: false, error: roomId.error });

      const result = await roomManager.startRound(roomId.roomId, socket.id);
      if (!result.room) return respond(callback, { success: false, error: result.error });

      respond(callback, { success: true });
      roomManager.publishRoom(result.room);
      io.to(roomId.roomId).emit('game_started');
      io.emit('public_rooms_updated', await roomManager.getPublicRooms());
    });

    safeOn(socket, 'submit_guess', async (rawData?: unknown, rawCallback?: unknown) => {
      const data = rawData as GuessRequest | undefined;
      const callback = rawCallback as Ack<Record<string, unknown>> | undefined;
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
        hardcoreCounts: result.validation.hardcoreCounts,
        shouldResetBoard: result.validation.shouldResetBoard,
        bonusTime: result.validation.bonusTime,
        failedWord: result.validation.failedWord,
        room: roomManager.serializeRoom(result.room, socket.id),
      });
      roomManager.publishRoom(result.room);
    });

    safeOn(socket, 'disconnect', async (rawReason?: unknown) => {
      const reason = typeof rawReason === 'string' ? rawReason : 'unknown';
      console.log(`[Socket.io] Client disconnected: ${socket.id} (${reason})`);
      rateLimiter.reset(socket.id);
      const changes = await roomManager.handleDisconnect(socket.id);
      for (const change of changes) {
        if (change.room) roomManager.publishRoom(change.room);
      }
      if (changes.length > 0) io.emit('public_rooms_updated', await roomManager.getPublicRooms());
    });

    socket.on('ping_check', (_clientTimestamp: unknown, callback?: Ack<number>) => {
      respond(callback, Date.now());
    });
  });

  return roomManager;
};
