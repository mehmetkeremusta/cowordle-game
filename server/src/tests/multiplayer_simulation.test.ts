import http from 'http';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { io as ClientIO, Socket as ClientSocket } from 'socket.io-client';
import { setupSockets } from '../sockets';

console.log('🚀 Starting 8-Player Multiplayer Concurrency & Anti-Cheat Simulation Test...\n');

const PORT = 3099;
const SERVER_URL = `http://localhost:${PORT}`;

let passedTests = 0;
let totalTests = 0;

function assert(condition: boolean, message: string) {
  totalTests++;
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  } else {
    console.log(`✅ PASS: ${message}`);
    passedTests++;
  }
}

async function runSimulation() {
  // 1. Test Sunucusunu Ayağa Kaldır
  const app = express();
  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: { origin: '*' }
  });
  setupSockets(io);

  await new Promise<void>((resolve) => {
    server.listen(PORT, () => {
      console.log(`[Test Server] Listening on port ${PORT}`);
      resolve();
    });
  });

  // 2. 8 Adet İstemci Oluştur ve Bağlan
  const clients: ClientSocket[] = [];
  console.log('--- 1. Connecting 8 Mock Clients to Server ---');
  for (let i = 0; i < 8; i++) {
    const client = ClientIO(SERVER_URL, {
      transports: ['websocket'],
      forceNew: true,
    });
    clients.push(client);
  }

  // Tüm istemcilerin bağlanmasını bekle
  await Promise.all(
    clients.map((c) => new Promise<void>((res) => c.on('connect', () => res())))
  );
  assert(clients.every((c) => c.connected), 'All 8 mock clients connected via WebSocket');

  // 3. Oyuncu 1 Odayı Kurar (Host)
  console.log('\n--- 2. Host (Player 1) Creates Room ---');
  let roomId = '';
  let hostPlayer: any = null;

  await new Promise<void>((resolve) => {
    clients[0].emit('create_room', { nickname: 'Host_Ahmet', isPublic: true, language: 'TR', roundDuration: 120 }, (res: any) => {
      assert(res.success === true, 'Host successfully created room');
      assert(res.room.status === 'LOBBY', 'Room status is LOBBY');
      assert(res.room.roundDuration === 120, 'Public rooms preserve the requested 120-second rule');
      assert(res.room.timeRemaining === 120, 'Room initial timeRemaining is 120s');
      assert(res.player.isHost === true, 'Player 1 is designated as Host');
      roomId = res.room.id;
      hostPlayer = res.player;
      resolve();
    });
  });

  // 4. Oyuncu 2'den 8'e Kadar Odaya Katılır (Tam Kapasite: 8 Oyuncu)
  console.log('\n--- 3. Players 2-8 Join the Room (Full Capacity: 8/8) ---');
  for (let i = 1; i < 8; i++) {
    await new Promise<void>((resolve) => {
      clients[i].emit('join_room', { roomId, nickname: `Player_${i + 1}` }, (res: any) => {
        assert(res.success === true, `Player ${i + 1} successfully joined room ${roomId}`);
        resolve();
      });
    });
  }

  // 5. 9. Oyuncunun Katılma Denemesi (Kapasite Sınırı Testi)
  console.log('\n--- 4. 9th Player Overflow Test (Capacity Max 8) ---');
  const client9 = ClientIO(SERVER_URL, { transports: ['websocket'], forceNew: true });
  await new Promise<void>((res) => client9.on('connect', () => res()));

  await new Promise<void>((resolve) => {
    client9.emit('join_room', { roomId, nickname: 'Player_9' }, (res: any) => {
      assert(res.success === false, '9th player is REJECTED when room has 8 players');
      assert(res.error.indexOf('dolu') !== -1, 'Error message indicates room full');
      client9.disconnect();
      resolve();
    });
  });

  // 6. Host Oyunu Başlatır (1. Tur) & Anti-Cheat Gizlilik Kontrolü
  console.log('\n--- 5. Host Starts Round 1 & Anti-Cheat Validation ---');
  await new Promise<void>((resolve) => {
    let receivedCount = 0;
    clients.forEach((c) => {
      c.once('room_updated', (updatedRoom: any) => {
        // Anti-Cheat: Hedef kelime oynanırken ASLA istemciye sızdırılmamalı!
        assert(updatedRoom.targetWord === '', `Anti-Cheat: Target word is hidden ("") during PLAYING state for client`);
        assert(updatedRoom.status === 'PLAYING', 'Room status updated to PLAYING');
        assert(updatedRoom.currentRound === 1, 'Current round is 1');
        receivedCount++;
        if (receivedCount === 8) {
          resolve();
        }
      });
    });

    clients[0].emit('start_game', roomId, (res: any) => {
      assert(res.success === true, 'Host start_game command accepted by server');
    });
  });

  // 7. Eşzamanlı Tahmin Gönderme & Canlı MiniBoard Senkronizasyonu
  console.log('\n--- 6. Concurrent Guess Submissions & Matrix Broadcast ---');
  const startTime = Date.now();

  // 8 Oyuncu aynı anda tahmin gönderiyor
  const guessPromises = clients.map((c, index) => {
    return new Promise<void>((resolve) => {
      const word = index === 2 ? 'XYZAB' : 'KALEM'; // 3. oyuncu geçersiz kelime denesin
      c.emit('submit_guess', { roomId, guessWord: word, rowIndex: 0 }, (res: any) => {
        if (index === 2) {
          assert(res.success === false, 'Player 3 received dictionary validation error for invalid word');
        } else {
          assert(res.success === true, `Player ${index + 1} guess accepted and validated`);
          assert(Array.isArray(res.colors) && res.colors.length === 5, `Player ${index + 1} received 5 tile colors`);
        }
        resolve();
      });
    });
  });

  await Promise.all(guessPromises);
  const duration = Date.now() - startTime;
  assert(duration < 250, `Concurrent guesses for 8 players processed in ${duration}ms (<250ms target)`);

  // 8. Kapanış ve Temizlik
  console.log('\n--- 7. Cleanup & Disconnect ---');
  clients.forEach((c) => c.disconnect());
  io.close();
  server.close();

  console.log(`\n🎉 All ${passedTests}/${totalTests} Multiplayer Simulation Tests Passed Successfully!\n`);
  process.exit(0);
}

runSimulation().catch((err) => {
  console.error('❌ Simulation Error:', err);
  process.exit(1);
});
