import { Server, Socket } from 'socket.io';
import { RoomManager } from './RoomManager';

export const setupSockets = (io: Server) => {
  const roomManager = new RoomManager();

  io.on('connection', (socket: Socket) => {
    console.log(`[Socket.io] 🟢 Client connected: ${socket.id}`);

    // Lobby: Get public rooms
    socket.on('get_public_rooms', (callback?: (rooms: any[]) => void) => {
      const rooms = roomManager.getPublicRooms();
      if (typeof callback === 'function') callback(rooms);
    });

    // Lobby: Create room
    socket.on('create_room', (data: { nickname: string; isPublic: boolean; language: 'EN' | 'TR' }, callback?: (response: any) => void) => {
      const { room, player } = roomManager.createRoom(data.nickname, socket.id, data.isPublic, data.language);
      socket.join(room.id);
      
      if (typeof callback === 'function') {
        callback({ success: true, room: roomManager.serializeRoom(room), player });
      }
      io.emit('public_rooms_updated', roomManager.getPublicRooms());
    });

    // Lobby: Join room
    socket.on('join_room', (data: { roomId: string; nickname: string }, callback?: (response: any) => void) => {
      const { room, player, error } = roomManager.joinRoom(data.roomId, data.nickname, socket.id);
      if (error || !room || !player) {
        if (typeof callback === 'function') callback({ success: false, error });
        return;
      }

      socket.join(room.id);
      if (typeof callback === 'function') {
        callback({ success: true, room: roomManager.serializeRoom(room), player });
      }
      
      io.to(room.id).emit('room_updated', roomManager.serializeRoom(room));
      io.emit('public_rooms_updated', roomManager.getPublicRooms());
    });

    // Room: Leave
    socket.on('leave_room', (roomId: string) => {
      socket.leave(roomId);
      const room = roomManager.leaveRoom(roomId, socket.id);
      if (room) {
        io.to(roomId).emit('room_updated', roomManager.serializeRoom(room));
      }
      io.emit('public_rooms_updated', roomManager.getPublicRooms());
    });

    // Room: Change Color
    socket.on('change_color', (data: { roomId: string; color: string }) => {
      const room = roomManager.changeColor(data.roomId, socket.id, data.color);
      if (room) {
        io.to(room.id).emit('room_updated', roomManager.serializeRoom(room));
      }
    });

    // Room: Start Game (Host only)
    socket.on('start_game', (roomId: string) => {
      const room = roomManager.getRoom(roomId);
      if (room) {
        const player = room.players.get(socket.id);
        if (player && player.isHost) {
          room.status = 'PLAYING';
          room.roundStartTime = Date.now();
          room.currentRound += 1;
          
          for (const p of room.players.values()) {
            p.hasSolved = false;
            p.finishTimestamp = null;
            p.attemptsCount = 0;
            p.roundScore = 0;
            p.matrix = Array(6).fill(Array(5).fill('empty'));
          }

          io.to(roomId).emit('room_updated', roomManager.serializeRoom(room));
          io.to(roomId).emit('game_started');
          io.emit('public_rooms_updated', roomManager.getPublicRooms());
        }
      }
    });

    // Room: Submit Guess (Phase 5 - Temporary Frontend Driven)
    socket.on('submit_guess', (data: { roomId: string; rowIndex: number; colors: any[] }) => {
      const room = roomManager.updatePlayerMatrix(data.roomId, socket.id, data.rowIndex, data.colors);
      if (room) {
        io.to(room.id).emit('room_updated', roomManager.serializeRoom(room));
      }
    });

    // Disconnect
    socket.on('disconnect', (reason: string) => {
      console.log(`[Socket.io] 🔴 Client disconnected: ${socket.id} (Reason: ${reason})`);
      const changes = roomManager.handleDisconnect(socket.id);
      
      let publicRoomsChanged = false;
      changes.forEach(change => {
        if (change.room) {
          io.to(change.roomId).emit('room_updated', roomManager.serializeRoom(change.room));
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
};
