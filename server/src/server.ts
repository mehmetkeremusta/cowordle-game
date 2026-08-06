import express, { Request, Response } from 'express';
import http from 'http';
import { Server, Socket } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  methods: ['GET', 'POST'],
  credentials: true
}));
app.use(express.json());

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'pisa-wordle-server',
    uptime: process.uptime()
  });
});

const server = http.createServer(app);

// Socket.io initialization
const io = new Server(server, {
  cors: {
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Socket event handlers
io.on('connection', (socket: Socket) => {
  console.log(`[Socket.io] 🟢 Client connected: ${socket.id}`);

  // Latency / Ping-Pong handler
  socket.on('ping_check', (clientTimestamp: number, callback?: (serverTimestamp: number) => void) => {
    const serverTimestamp = Date.now();
    if (typeof callback === 'function') {
      callback(serverTimestamp);
    } else {
      socket.emit('pong_check', {
        clientTimestamp,
        serverTimestamp
      });
    }
  });

  socket.on('disconnect', (reason: string) => {
    console.log(`[Socket.io] 🔴 Client disconnected: ${socket.id} (Reason: ${reason})`);
  });
});

server.listen(PORT, () => {
  console.log(`🚀 [Server] Wordle backend running on http://localhost:${PORT}`);
  console.log(`📡 [Socket.io] WebSocket server ready for connections`);
});
