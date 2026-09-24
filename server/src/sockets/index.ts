import { Server, Socket } from 'socket.io';
import { RoomManager } from './RoomManager';
import { DictionaryEngine } from '../engines/DictionaryEngine';
import { RateLimiter } from '../security/RateLimiter';
import { InputValidator } from '../security/InputValidator';
import { RedisRoomStorage } from '../storage/RedisRoomStorage';

export const setupSockets = (io: Server, storage?: RedisRoomStorage) => {
  const roomManager = new RoomManager(storage);
  roomManager.setIO(io);
  const dictionaryEngine = DictionaryEngine.getInstance();
  const rateLimiter = RateLimiter.getInstance();

  io.on('connection', (socket: Socket) => {
    console.log(`[Socket.io] 🟢 Client connected: ${socket.id}`);

    // Lobby: Get public rooms
    socket.on('get_public_rooms', (callback?: (rooms: any[]) => void) => {
      const rooms = roomManager.getPublicRooms();
      if (typeof callback === 'function') callback(rooms);
    });

    // Lobby: Create room (Protected with RateLimiter & InputValidator)
    socket.on('create_room', (data: { nickname: string; isPublic: boolean; language: 'EN' | 'TR'; roundDuration?: number; maxGuesses?: number; isHardMode?: boolean; gameMode?: 'CLASSIC' | 'WORD_RUSH' | 'SURVIVAL' | 'RELAY_RACE' | 'SECRET_WORD' | 'DUEL'; isTeamPlay?: boolean; difficulty?: 'NORMAL' | 'HARDCORE'; chatEnabled?: boolean; isDaily?: boolean }, callback?: (response: any) => void) => {
      // 1. Rate Limit Koruması
      const limitCheck = rateLimiter.checkLimit(socket.id, 'create_room');
      if (!limitCheck.allowed) {
        if (typeof callback === 'function') callback({ success: false, error: limitCheck.error });
        return;
      }

      // 2. Input Doğrulama & Sanitization
      const nickValidation = InputValidator.validateNickname(data?.nickname);
      if (!nickValidation.isValid) {
        if (typeof callback === 'function') callback({ success: false, error: nickValidation.error });
        return;
      }

      const language = data?.language === 'EN' ? 'EN' : 'TR';
      const isPublic = Boolean(data?.isPublic);
      const isHardMode = Boolean(data?.isHardMode);
      const roundDuration = Number(data?.roundDuration) || 90;
      const maxGuesses = Number(data?.maxGuesses) || 6;
      const isTeamPlay = Boolean(data?.isTeamPlay);
      const difficulty = data?.difficulty === 'HARDCORE' ? 'HARDCORE' : 'NORMAL';
      const gameMode = (data?.gameMode === 'WORD_RUSH' || data?.gameMode === 'SURVIVAL' || data?.gameMode === 'RELAY_RACE' || data?.gameMode === 'SECRET_WORD' || data?.gameMode === 'DUEL') ? data.gameMode : 'CLASSIC';

      const chatEnabled = data?.chatEnabled !== false; // Varsayılan olarak true
      const isDaily = Boolean(data?.isDaily);

      const { room, player } = roomManager.createRoom(
        nickValidation.sanitized, 
        socket.id, 
        isPublic, 
        language, 
        roundDuration, 
        maxGuesses, 
        isHardMode, 
        gameMode, 
        isTeamPlay,
        difficulty,
        chatEnabled,
        isDaily
      );
      socket.join(room.id);
      
      if (typeof callback === 'function') {
        callback({ success: true, room: roomManager.serializeRoom(room, socket.id), player });
      }
      io.emit('public_rooms_updated', roomManager.getPublicRooms());
    });

    // Room: Check Room Info (Before Join)
    socket.on('check_room', (roomId: string, callback?: (response: any) => void) => {
      const room = roomManager.getRoom(roomId);
      if (room) {
        if (typeof callback === 'function') callback({ exists: true, language: room.language, isFull: room.players.size >= 4, status: room.status });
      } else {
        if (typeof callback === 'function') callback({ exists: false });
      }
    });

    // Lobby: Join room (Protected with RateLimiter & InputValidator)
    socket.on('join_room', (data: { roomId: string; nickname: string }, callback?: (response: any) => void) => {
      // 1. Rate Limit Koruması
      const limitCheck = rateLimiter.checkLimit(socket.id, 'join_room');
      if (!limitCheck.allowed) {
        if (typeof callback === 'function') callback({ success: false, error: limitCheck.error });
        return;
      }

      // 2. Input Doğrulama
      const roomValidation = InputValidator.validateRoomId(data?.roomId);
      if (!roomValidation.isValid) {
        if (typeof callback === 'function') callback({ success: false, error: roomValidation.error });
        return;
      }

      const nickValidation = InputValidator.validateNickname(data?.nickname);
      if (!nickValidation.isValid) {
        if (typeof callback === 'function') callback({ success: false, error: nickValidation.error });
        return;
      }

      const { room, player, error } = roomManager.joinRoom(roomValidation.roomId, nickValidation.sanitized, socket.id);
      if (error || !room || !player) {
        if (typeof callback === 'function') callback({ success: false, error: error || 'Odaya katılınamadı.' });
        return;
      }

      socket.join(room.id);
      if (typeof callback === 'function') {
        callback({ success: true, room: roomManager.serializeRoom(room, socket.id), player });
      }
      
      roomManager.publishRoom(room);
      io.emit('public_rooms_updated', roomManager.getPublicRooms());
    });

    socket.on('resume_room', (data: { roomId: string; sessionToken: string }, callback?: (response: any) => void) => {
      const roomValidation = InputValidator.validateRoomId(data?.roomId);
      if (!roomValidation.isValid || typeof data?.sessionToken !== 'string' || data.sessionToken.length > 100) {
        callback?.({ success: false, error: 'Geçersiz oturum.' });
        return;
      }
      const { room, player } = roomManager.resumeRoom(roomValidation.roomId, data.sessionToken, socket.id);
      if (!room || !player) {
        callback?.({ success: false, error: 'Oturum bulunamadı.' });
        return;
      }
      socket.join(room.id);
      callback?.({ success: true, room: roomManager.serializeRoom(room, socket.id), player });
      roomManager.publishRoom(room);
    });

    socket.on('update_manual_colors', (data: { roomId: string, rowIndex: number, colors: any[] }) => {
      const room = roomManager.getRoom(data.roomId);
      if (!room) return;
      
      const player = room.players.get(socket.id);
      if (player && player.matrix[data.rowIndex]) {
        player.matrix[data.rowIndex] = data.colors;
        roomManager.publishRoom(room);
      }
    });

    // Room: Leave
    socket.on('leave_room', (roomId: string) => {
      const roomValidation = InputValidator.validateRoomId(roomId);
      const cleanRoomId = roomValidation.isValid ? roomValidation.roomId : roomId;

      socket.leave(cleanRoomId);
      const room = roomManager.leaveRoom(cleanRoomId, socket.id);
      if (room) {
        roomManager.publishRoom(room);
      }
      io.emit('public_rooms_updated', roomManager.getPublicRooms());
    });

    // Room: Change Color
    socket.on('change_color', (data: { roomId: string; color: string }) => {
      if (!data || typeof data.color !== 'string') return;
      const room = roomManager.changeColor(data.roomId, socket.id, data.color);
      if (room) {
        roomManager.publishRoom(room);
      }
    });

    // Room: Change Team (Relay Race)
    socket.on('change_team', (data: { roomId: string; playerId: string; team: 'RED' | 'BLUE' | 'GREEN' | 'YELLOW' }) => {
      if (!data || !data.roomId || !data.playerId || !data.team) return;
      const room = roomManager.changeTeam(data.roomId, socket.id, data.playerId, data.team);
      if (room) {
        roomManager.publishRoom(room);
      }
    });

    // Room: Send Reaction (Emoji)
    socket.on('send_reaction', (data: { roomId: string; emoji: string }) => {
      if (!data || !data.roomId || !data.emoji) return;
      const roomValidation = InputValidator.validateRoomId(data.roomId);
      if (roomValidation.isValid) {
        // Broadcast the reaction to all players in the room
        io.to(roomValidation.roomId).emit('room_reaction', { 
          playerId: socket.id, 
          emoji: data.emoji 
        });
      }
    });

    // Room: Send Chat Message
    socket.on('send_chat_message', (data: { roomId: string; message: string }, callback?: (response: any) => void) => {
      const limitCheck = rateLimiter.checkLimit(socket.id, 'chat');
      if (!limitCheck.allowed) {
        if (typeof callback === 'function') callback({ success: false, error: 'Çok hızlı mesaj gönderiyorsunuz.' });
        return;
      }
      
      if (!data || !data.roomId || typeof data.message !== 'string') {
        if (typeof callback === 'function') callback({ success: false, error: 'Geçersiz veri.' });
        return;
      }
      
      const message = data.message.trim().substring(0, 150); // Maksimum 150 karakter
      if (!message) {
        if (typeof callback === 'function') callback({ success: false, error: 'Mesaj boş olamaz.' });
        return;
      }

      const roomValidation = InputValidator.validateRoomId(data.roomId);
      if (roomValidation.isValid) {
        io.to(roomValidation.roomId).emit('chat_message_received', {
          id: Math.random().toString(36).substring(2, 9),
          playerId: socket.id,
          message: message,
          timestamp: Date.now()
        });
        if (typeof callback === 'function') callback({ success: true });
      } else {
        if (typeof callback === 'function') callback({ success: false, error: 'Geçersiz oda.' });
      }
    });

    // Room: Start Game / Next Round (Host only)
    socket.on('start_game', (roomId: string, callback?: (response: any) => void) => {
      const roomValidation = InputValidator.validateRoomId(roomId);
      if (!roomValidation.isValid) {
        if (typeof callback === 'function') callback({ success: false, error: roomValidation.error });
        return;
      }

      const result = roomManager.startRound(roomValidation.roomId, socket.id);
      if (result.error || !result.room) {
        if (typeof callback === 'function') callback({ success: false, error: result.error });
        return;
      }

      if (typeof callback === 'function') callback({ success: true });
      roomManager.publishRoom(result.room);
      io.to(roomValidation.roomId).emit('game_started');
      io.emit('public_rooms_updated', roomManager.getPublicRooms());
    });

    // Room: Submit Secret Word
    socket.on('submit_secret_word', (data: { roomId: string; word: string }, callback?: (response: any) => void) => {
      const result = roomManager.submitSecretWord(data.roomId, socket.id, data.word);
      if (result.error) {
        if (typeof callback === 'function') callback({ success: false, error: result.error });
        return;
      }
      if (typeof callback === 'function') callback({ success: true });
      if (result.room) {
        roomManager.publishRoom(result.room);
      }
    });

    // Room: Select Round Slot
    socket.on('select_round_slot', (data: { roomId: string; slotIndex: number }, callback?: (response: any) => void) => {
      const result = roomManager.selectRoundSlot(data.roomId, socket.id, data.slotIndex);
      if (result.error) {
        if (typeof callback === 'function') callback({ success: false, error: result.error });
        return;
      }
      if (typeof callback === 'function') callback({ success: true });
      if (result.room) {
        roomManager.publishRoom(result.room);
      }
    });

    // Room: Submit Guess (Anti-Cheat Server Validated & Rate-Limited)
    socket.on('submit_guess', (data: { roomId: string; guessWord: string; rowIndex: number }, callback?: (response: any) => void) => {
      // 1. Rate Limit Koruması (Spam engelleme)
      const limitCheck = rateLimiter.checkLimit(socket.id, 'guess');
      if (!limitCheck.allowed) {
        if (typeof callback === 'function') {
          callback({ success: false, error: limitCheck.error });
        }
        return;
      }

      // 2. Input Doğrulama
      const roomValidation = InputValidator.validateRoomId(data?.roomId);
      if (!roomValidation.isValid) {
        if (typeof callback === 'function') callback({ success: false, error: roomValidation.error });
        return;
      }

      const roomObj = roomManager.getRoom(roomValidation.roomId);
      const rowValidation = InputValidator.validateRowIndex(data?.rowIndex, roomObj?.maxGuesses || 6);
      if (!rowValidation.isValid) {
        if (typeof callback === 'function') callback({ success: false, error: rowValidation.error });
        return;
      }

      // Oda diline göre kelime format doğrulaması
      const language = roomObj ? roomObj.language : 'TR';
      const wordValidation = InputValidator.validateGuessWord(data?.guessWord, language);
      if (!wordValidation.isValid) {
        if (typeof callback === 'function') callback({ success: false, error: wordValidation.error });
        return;
      }

      // 3. Sunucu Doğrulaması (İki Geçişli Anti-Cheat)
      const result = roomManager.processGuess(roomValidation.roomId, socket.id, wordValidation.normalized, rowValidation.index);

      if (!result.success || !result.validation || !result.room) {
        if (typeof callback === 'function') {
          callback({ success: false, error: result.error || 'Geçersiz tahmin.' });
        }
        return;
      }

      // Oyuncunun kendi tahmin sonucunu döner
      if (typeof callback === 'function') {
        callback({
          success: true,
          colors: result.validation.colors,
          isSolved: result.validation.isSolved,
          shouldResetBoard: (result.validation as any).shouldResetBoard,
          bonusTime: (result.validation as any).bonusTime,
          failedWord: (result.validation as any).failedWord,
          hardcoreCounts: (result.validation as any).hardcoreCounts
        });
      }

      // Rakiplere güncel matris durumunu yayınlar (Harfler gizli, yalnızca renkler)
      roomManager.publishRoom(result.room);
    });

    // Single Player / Daily Word
    socket.on('get_daily_word', (data: { language: 'EN' | 'TR' }, callback?: (word: string) => void) => {
      const lang = data?.language === 'EN' ? 'EN' : 'TR';
      const dailyWord = dictionaryEngine.getDailyWord(lang);
      if (typeof callback === 'function') callback(dailyWord);
    });

    // Disconnect
    socket.on('disconnect', (reason: string) => {
      console.log(`[Socket.io] 🔴 Client disconnected: ${socket.id} (Reason: ${reason})`);
      const changes = roomManager.handleDisconnect(socket.id);
      
      let publicRoomsChanged = false;
      changes.forEach(change => {
        if (change.room) {
          roomManager.publishRoom(change.room);
          if (change.room.isPublic) publicRoomsChanged = true;
        } else {
          publicRoomsChanged = true;
        }
      });

      if (publicRoomsChanged) {
        io.emit('public_rooms_updated', roomManager.getPublicRooms());
      }
    });

    // Ping / Latency
    socket.on('ping_check', (clientTimestamp: number, callback?: (serverTimestamp: number) => void) => {
      const serverTimestamp = Date.now();
      if (typeof callback === 'function') {
        callback(serverTimestamp);
      } else {
        socket.emit('pong_check', { clientTimestamp, serverTimestamp });
      }
    });
  });
  return roomManager;
};
