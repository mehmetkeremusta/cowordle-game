// Dedicated loopback-only test process. Never imported by the production server.
import http from 'node:http';
import express from 'express';
import { Server } from 'socket.io';
import { DictionaryEngine } from '../engines/DictionaryEngine';
import { MemoryRoomStorage } from '../storage';
import { setupSockets } from '../sockets';

if (process.env.NODE_ENV === 'production') throw new Error('E2E fixture cannot run in production.');
const dictionary = DictionaryEngine.getInstance();
dictionary.getRandomTargetWord = language => language === 'TR' ? 'KALEM' : 'APPLE';
dictionary.getRandomTargetWords = (language, count) => Array.from({ length: count }, (_, i) =>
  language === 'TR' ? (i % 2 ? 'KELAM' : 'KALEM') : (i % 2 ? 'GRAPE' : 'APPLE'));
const app = express();
app.get('/health', (_request, response) => response.json({ status: 'ok', fixture: true }));
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: 'http://127.0.0.1:5175' } });
const manager = setupSockets(io, new MemoryRoomStorage());
server.listen(3101, '127.0.0.1');
const shutdown = () => { manager.shutdown(); io.close(() => process.exit(0)); };
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
