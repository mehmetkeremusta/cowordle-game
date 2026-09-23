import { Manager, Socket } from 'socket.io-client';

const configuredSocketUrl = import.meta.env.VITE_SOCKET_URL?.trim();
let useSameOriginProxy = false;

// Direct transport avoids two proxy requests for every gameplay action.
export const SOCKET_URL = configuredSocketUrl || (import.meta.env.PROD
  ? 'https://cowordle-legacy.onrender.com'
  : `http://${window.location.hostname}:3001`);

const endpoint = new URL(SOCKET_URL);
export const socket: Socket = new Manager({
  hostname: endpoint.hostname,
  port: endpoint.port || (endpoint.protocol === 'https:' ? '443' : '80'),
  secure: endpoint.protocol === 'https:',
  path: '/socket.io',
  addTrailingSlash: true,
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 4000,
  randomizationFactor: 0.5,
  timeout: 10000,
  transports: ['polling', 'websocket'],
  upgrade: true
}).socket('/');

// Some networks block the backend domain. Fall back once to the existing
// same-origin proxy, whose longer timeout also accommodates a cold start.
socket.on('connect_error', () => {
  if (!import.meta.env.PROD || configuredSocketUrl || useSameOriginProxy) return;
  useSameOriginProxy = true;
  socket.io.opts.hostname = window.location.hostname;
  socket.io.opts.port = window.location.port || (window.location.protocol === 'https:' ? '443' : '80');
  socket.io.opts.secure = window.location.protocol === 'https:';
  socket.io.opts.addTrailingSlash = false;
  socket.io.opts.transports = ['polling'];
  socket.io.opts.upgrade = false;
  socket.io.timeout(70000);
});

export const wakeSocketServer = async (): Promise<boolean> => {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 70000);

  try {
    const healthPath = useSameOriginProxy ? '/api/health' : '/health';
    const healthUrl = new URL(healthPath, useSameOriginProxy ? window.location.origin : SOCKET_URL).toString();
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

export const measureLatency = (): Promise<number | null> => {
  if (!socket.connected) return Promise.resolve(null);
  return new Promise((resolve) => {
    const start = performance.now();
    socket.timeout(1500).emit('ping_check', Date.now(), (error: Error | null) => {
      resolve(error || !socket.connected ? null : Math.round(performance.now() - start));
    });
  });
};
