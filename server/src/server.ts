import express, { Request, Response } from 'express';
import http from 'http';
import { Server, Socket } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { setupSockets } from './sockets';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
const configuredOrigins = (process.env.ALLOWED_ORIGINS ?? 'https://cowordle-client.vercel.app')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);
const isProduction = process.env.NODE_ENV === 'production';

// Middleware
app.disable('x-powered-by');
const corsOptions = {
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    if (!origin) return callback(null, true);
    if (configuredOrigins.includes(origin)) return callback(null, true);
    if (!isProduction && (
      /^http:\/\/localhost:\d+$/.test(origin)
      || /^http:\/\/127\.0\.0\.1:\d+$/.test(origin)
      || /^http:\/\/192\.168\.\d+\.\d+:\d+$/.test(origin)
    )) {
      return callback(null, true);
    }
    callback(new Error('Not allowed by CORS'));
  },
  methods: ['GET', 'POST'],
  credentials: true
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '10kb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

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
  cors: corsOptions,
  maxHttpBufferSize: 10000 // 10KB payload limit for security
});

if (process.env.REDIS_URL) {
  const pubClient = new Redis(process.env.REDIS_URL);
  const subClient = pubClient.duplicate();
  pubClient.on('error', error => console.error('[Redis pub] Connection error:', error.message));
  subClient.on('error', error => console.error('[Redis sub] Connection error:', error.message));
  io.adapter(createAdapter(pubClient, subClient));
  console.log('[Socket.io] Redis adapter configured for scale-out');
} else {
  console.log('[Socket.io] REDIS_URL not found, using memory storage (local mode)');
}


// Initialize socket handlers
setupSockets(io);

server.listen(PORT, () => {
  console.log(`[Server] Wordle backend running on http://localhost:${PORT}`);
  console.log('[Socket.io] WebSocket server ready for connections');
});

server.on('clientError', (_error, socket) => {
  if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});
