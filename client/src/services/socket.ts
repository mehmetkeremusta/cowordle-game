import { io, Socket } from 'socket.io-client';

const configuredSocketUrl = import.meta.env.VITE_SOCKET_URL?.trim();
const directSocketUrl = configuredSocketUrl || `http://${window.location.hostname}:3001`;
const useSameOriginProxy = import.meta.env.PROD && window.location.protocol === 'https:';

// Production browsers talk only to the public Vercel origin. Vercel proxies
// Socket.IO polling to Render, avoiding client-side DNS, CORS and network blocks
// against onrender.com. Local development still connects directly to port 3001.
export const SOCKET_URL = useSameOriginProxy ? window.location.origin : directSocketUrl;

if (import.meta.env.PROD && !configuredSocketUrl) {
  console.error('[Legacy] VITE_SOCKET_URL is required for production multiplayer.');
}

export const socket: Socket = io(SOCKET_URL, {
  path: '/socket.io',
  addTrailingSlash: false,
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 4000,
  randomizationFactor: 0.5,
  // A sleeping Render Free instance can need longer than Socket.IO's default
  // timeout. Start with a normal HTTP handshake, then upgrade to WebSocket.
  timeout: 70000,
  transports: ['polling', 'websocket'],
  upgrade: true
});

export const wakeSocketServer = async (): Promise<boolean> => {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 70000);

  try {
    const healthPath = useSameOriginProxy ? '/legacy-api/health' : '/health';
    const healthUrl = new URL(healthPath, SOCKET_URL).toString();
    const response = await fetch(healthUrl, {
      cache: 'no-store',
      signal: controller.signal
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timeout);
  }
};

export const measureLatency = (): Promise<number> => {
  return new Promise((resolve) => {
    const start = Date.now();
    socket.emit('ping_check', start, () => {
      const latency = Date.now() - start;
      resolve(latency);
    });

    // Fallback in case callback is not acknowledged quickly
    setTimeout(() => {
      resolve(Date.now() - start);
    }, 1500);
  });
};
