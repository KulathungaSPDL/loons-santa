import { io, type Socket } from 'socket.io-client';
import { getAccessToken, refreshSession } from './api';

let socket: Socket | null = null;

/** Live multiplayer games need a long-running server; the Netlify build switches them off (VITE_LIVE_GAMES=off). */
export const LIVE_GAMES_ENABLED = import.meta.env.VITE_LIVE_GAMES !== 'off';

/**
 * One shared Socket.IO connection for live games. It authenticates with the same
 * access token as the API; if that has expired, it refreshes once and reconnects.
 */
export function getSocket(): Socket {
  if (socket) return socket;
  const options = { path: '/socket.io', transports: ['websocket', 'polling'], autoConnect: false, auth: (cb: (data: object) => void) => cb({ token: getAccessToken() }) };
  // Hosted (e.g. Netlify): VITE_LIVE_URL points at the backend, because website proxies can't carry WebSockets.
  // Locally it's empty and Vite's dev proxy handles /socket.io.
  const liveUrl = import.meta.env.VITE_LIVE_URL as string | undefined;
  socket = liveUrl ? io(liveUrl.replace(/\/+$/, ''), options) : io(options);
  let retried = false;
  socket.on('connect', () => { retried = false; });
  socket.on('connect_error', async (err) => {
    if (err.message !== 'UNAUTHENTICATED' || retried) return;
    retried = true;
    try { await refreshSession(); socket?.connect(); } catch { /* signed out: the app will redirect */ }
  });
  socket.connect();
  return socket;
}

type Ack<T> = ({ ok: true } & T) | { ok: false; error: string; message: string };

/** emit + wait for the server's acknowledgement. Rejects with the friendly message on failure. */
export function request<T = object>(event: string, payload?: unknown): Promise<T> {
  const s = getSocket();
  return new Promise((resolve, reject) => {
    s.timeout(10_000).emit(event, payload, (err: Error | null, res: Ack<T>) => {
      if (err) return reject(new Error('The game server didn’t answer. Check your connection.'));
      if (!res.ok) return reject(new Error(res.message));
      resolve(res);
    });
  });
}
