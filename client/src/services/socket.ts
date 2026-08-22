import { io, Socket } from 'socket.io-client';

const configuredSocketUrl = import.meta.env.VITE_SOCKET_URL?.trim();
const SOCKET_URL = configuredSocketUrl || `http://${window.location.hostname}:3001`;

if (import.meta.env.PROD && !configuredSocketUrl) {
  console.error('[Legacy] VITE_SOCKET_URL is required for production multiplayer.');
}

export const socket: Socket = io(SOCKET_URL, {
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  timeout: 20000,
  transports: ['websocket', 'polling']
});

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
