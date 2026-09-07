import express, { Request, Response } from 'express';
import http from 'http';
import { Server, Socket } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
const configuredOrigins = new Set([
  'https://play-cowordle.vercel.app',
  // Kept during the address transition; remove after old links expire.
  'https://cowordle-legacy.vercel.app',
  ...(process.env.CLIENT_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
]);

// Middleware
const corsOptions = {
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    // Allow health checks, CLI clients and native apps without an Origin header.
    if (!origin) return callback(null, true);
    
    // Allow localhost and local network IPs for development
    if (/^http:\/\/localhost:\d+$/.test(origin) || 
        /^http:\/\/127\.0\.0\.1:\d+$/.test(origin) ||
        /^http:\/\/192\.168\.\d+\.\d+:\d+$/.test(origin)) {
      return callback(null, true);
    }
    
    if (configuredOrigins.has(origin)) {
      return callback(null, true);
    }

    callback(new Error('Origin is not allowed by CORS'));
  },
  methods: ['GET', 'POST'],
  credentials: true
};

app.use(cors(corsOptions));
app.use(express.json());

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'cowordle-server',
    mode: 'multimode',
    uptime: process.uptime()
  });
});

const server = http.createServer(app);

// Socket.io initialization
const io = new Server(server, {
  cors: corsOptions
});

import { setupSockets } from './sockets';

// Initialize socket handlers
setupSockets(io);

server.listen(PORT, () => {
  console.log(`🚀 [Server] Wordle backend running on http://localhost:${PORT}`);
  console.log(`📡 [Socket.io] WebSocket server ready for connections`);
});
