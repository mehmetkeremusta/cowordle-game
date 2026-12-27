import cors from 'cors';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import http from 'http';
import Redis from 'ioredis';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { setupSockets } from './sockets';
import { RoomManager } from './sockets/RoomManager';
import { CachedRedisRoomStorage, createRoomStorage, IRoomStorage } from './storage';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT ?? 3001);
const configuredOrigins = (process.env.ALLOWED_ORIGINS || process.env.CLIENT_ORIGINS || 'https://cowordle-client.vercel.app,https://play-cowordle.vercel.app')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);
const isProduction = process.env.NODE_ENV === 'production';
const redisUrl = process.env.REDIS_URL?.trim();
const storageMode = process.env.STORAGE_MODE?.trim().toLowerCase();
const enableRedisAdapter = process.env.ENABLE_REDIS_ADAPTER === 'true' || process.env.MULTI_INSTANCE === 'true';
const useRedis = Boolean(redisUrl) && storageMode !== 'memory';

if (!Number.isInteger(PORT) || PORT <= 0) {
  throw new Error('PORT must be a positive integer.');
}

const corsOptions = {
  origin: (origin: string | undefined, callback: (error: Error | null, allow?: boolean) => void) => {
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
  credentials: true,
};

app.disable('x-powered-by');
app.use(cors(corsOptions));
app.use(express.json({ limit: '10kb' }));
app.use((_request, response, next) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: corsOptions,
  maxHttpBufferSize: 10_000,
});
const roomStorage: IRoomStorage = createRoomStorage(redisUrl, {
  multiInstance: enableRedisAdapter,
  storageMode,
});

let roomManager: RoomManager | null = null;
let redisPubClient: Redis | null = null;
let redisSubClient: Redis | null = null;
let acceptingTraffic = false;
let shuttingDown = false;

function adapterIsReady(): boolean {
  if (!useRedis || !enableRedisAdapter) return true;
  return redisPubClient?.status === 'ready' && redisSubClient?.status === 'ready';
}

function getRedisStatus(): 'connected' | 'degraded' | 'disabled' {
  if (!useRedis) return 'disabled';
  if (roomStorage instanceof CachedRedisRoomStorage) {
    return roomStorage.getPersistenceState() === 'connected' ? 'connected' : 'degraded';
  }
  return roomStorage.isReady() ? 'connected' : 'degraded';
}

app.get('/health', (_request: Request, response: Response) => {
  const healthy = acceptingTraffic && !shuttingDown && roomStorage.isReady() && adapterIsReady();
  response.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'unavailable',
    timestamp: new Date().toISOString(),
    service: 'pisa-wordle-server',
    storage: useRedis ? 'redis' : 'memory',
    redisMode: !useRedis ? 'disabled' : enableRedisAdapter ? 'distributed' : 'cached',
    redisStatus: getRedisStatus(),
    redisIssue: roomStorage instanceof CachedRedisRoomStorage ? roomStorage.getPersistenceIssue() : null,
    uptime: process.uptime(),
  });
});

function createAdapterClient(url: string, label: string): Redis {
  const client = new Redis(url, {
    lazyConnect: true,
    enableReadyCheck: true,
    connectTimeout: 10_000,
    maxRetriesPerRequest: null,
    retryStrategy: attempt => Math.min(attempt * 200, 2_000),
  });
  client.on('error', error => console.error(`[Redis ${label}] Connection error:`, error.message));
  return client;
}

async function listen(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const onError = (error: Error) => reject(error);
    server.once('error', onError);
    server.listen(PORT, () => {
      server.off('error', onError);
      resolve();
    });
  });
}

async function bootstrap(): Promise<void> {
  if (isProduction && !useRedis && storageMode !== 'memory') {
    throw new Error('REDIS_URL is required when NODE_ENV=production unless STORAGE_MODE=memory.');
  }

  await roomStorage.connect();

  if (useRedis && redisUrl && enableRedisAdapter) {
    redisPubClient = createAdapterClient(redisUrl, 'pub');
    redisSubClient = createAdapterClient(redisUrl, 'sub');
    await Promise.all([redisPubClient.connect(), redisSubClient.connect()]);
    io.adapter(createAdapter(redisPubClient, redisSubClient));
    console.log('[Socket.io] Redis adapter configured for multi-instance room state');
  } else if (useRedis) {
    console.log('[Socket.io] Single-instance mode: using cached Redis snapshots without Pub/Sub adapter');
  } else {
    console.log('[Socket.io] Using in-memory storage');
  }

  roomManager = setupSockets(io, roomStorage);
  await roomManager.initialize();
  await listen();
  acceptingTraffic = true;
  console.log(`[Server] Wordle backend running on port ${PORT}`);
  console.log('[Socket.io] WebSocket server ready for connections');
}

async function closeRedisClient(client: Redis | null): Promise<void> {
  if (!client || client.status === 'end') return;
  if (client.status === 'wait') {
    client.disconnect();
    return;
  }
  try {
    await client.quit();
  } catch {
    // The connection is force-closed below if QUIT cannot complete.
  } finally {
    client.disconnect();
  }
}

async function shutdown(signal: string, exitCode = 0): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  acceptingTraffic = false;
  console.log(`[Server] ${signal} received; draining active connections`);

  const forcedExit = setTimeout(() => {
    console.error('[Server] Graceful shutdown timed out');
    process.exit(1);
  }, 25_000);
  forcedExit.unref();

  try {
    if (roomManager) {
      for (const socket of io.sockets.sockets.values()) {
        await roomManager.handleDisconnect(socket.id);
        socket.removeAllListeners('disconnect');
      }
      roomManager.shutdown();
    }

    await new Promise<void>(resolve => io.close(() => resolve()));
    await roomStorage.close();
    await Promise.all([
      closeRedisClient(redisPubClient),
      closeRedisClient(redisSubClient),
    ]);
    clearTimeout(forcedExit);
    process.exit(exitCode);
  } catch (error) {
    clearTimeout(forcedExit);
    console.error('[Server] Graceful shutdown failed:', error instanceof Error ? error.message : 'Unknown error');
    process.exit(1);
  }
}

server.on('clientError', (_error, socket) => {
  if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

void bootstrap().catch(error => {
  console.error('[Server] Startup failed:', error instanceof Error ? error.message : 'Unknown error');
  void shutdown('startup failure', 1);
});
