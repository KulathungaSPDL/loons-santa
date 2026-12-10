import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { ApiError, AuthResponse } from '@loons-santa/shared';

/**
 * Shared API client.
 * - The access token lives only in memory (never localStorage), so a page reload
 *   restores the session through the httpOnly refresh cookie.
 * - Any 401 triggers one refresh attempt, shared by all concurrent requests,
 *   then the original request is retried once.
 */
export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 10_000,
});

let accessToken: string | null = null;
let onSessionLost: () => void = () => {};

export function setAccessToken(token: string | null) {
  accessToken = token;
}

/** Current in-memory access token (used by the live-games socket handshake). */
export const getAccessToken = () => accessToken;

/** Called when a refresh fails mid-session (cookie expired, revoked, signed out elsewhere). */
export function setSessionLostHandler(handler: () => void) {
  onSessionLost = handler;
}

const AUTH_PATHS = ['/auth/login', '/auth/refresh', '/auth/logout'];

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.set('Authorization', `Bearer ${accessToken}`);
  return config;
});

let refreshing: Promise<AuthResponse> | null = null;

/**
 * Exchanges the refresh cookie for a new access token. Concurrent callers in this
 * tab share one request, so the server rotates the cookie only once.
 */
export function refreshSession(): Promise<AuthResponse> {
  refreshing ??= api
    .post<AuthResponse>('/auth/refresh')
    .then(({ data }) => {
      setAccessToken(data.accessToken);
      return data;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
  const isAuthCall = AUTH_PATHS.some((p) => config?.url?.startsWith(p));
  if (error.response?.status !== 401 || !config || config._retried || isAuthCall || !accessToken) throw error;

  config._retried = true;
  try {
    await refreshSession();
  } catch {
    setAccessToken(null);
    onSessionLost();
    throw error;
  }
  return api(config);
});

/** Best human-readable message for an API failure. */
export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.') {
  if (err instanceof AxiosError) {
    const body = err.response?.data as ApiError | undefined;
    if (body?.issues?.length) return body.issues[0].message;
    if (body?.message) return body.message;
    if (!err.response) return 'Can’t reach the Loons Santa server. Check that it’s running.';
  }
  return fallback;
}
