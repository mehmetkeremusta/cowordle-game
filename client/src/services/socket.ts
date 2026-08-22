import { io, Socket } from 'socket.io-client';

const configuredSocketUrl = import.meta.env.VITE_SOCKET_URL?.trim();
export const SOCKET_URL = configuredSocketUrl || `http://${window.location.hostname}:3001`;

if (import.meta.env.PROD && !configuredSocketUrl) {
  console.error('[Legacy] VITE_SOCKET_URL is required for production multiplayer.');
}

export const socket: Socket = io(SOCKET_URL, {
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
    const healthUrl = new URL('/health', SOCKET_URL).toString();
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
