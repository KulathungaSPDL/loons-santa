import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { AuthResponse, LoginInput, Me } from '@loons-santa/shared';
import { api, refreshSession, setAccessToken, setSessionLostHandler } from '@/services/api';
import { ME_KEY } from '@/services/queryKeys';

type Status = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  status: Status;
  login: (input: LoginInput) => Promise<Me>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// One restore attempt per page load, even under StrictMode's double effects.
let restore: Promise<AuthResponse | null> | null = null;

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>('loading');

  const startSession = useCallback(
    (session: AuthResponse) => {
      setAccessToken(session.accessToken);
      queryClient.setQueryData(ME_KEY, session.user);
      setStatus('authenticated');
    },
    [queryClient],
  );

  const endSession = useCallback(() => {
    setAccessToken(null);
    queryClient.clear();
    setStatus('anonymous');
  }, [queryClient]);

  useEffect(() => {
    restore ??= refreshSession().catch(() => null);
    let active = true;
    restore.then((session) => {
      if (!active) return;
      if (session) startSession(session);
      else setStatus('anonymous');
    });
    setSessionLostHandler(endSession);
    return () => {
      active = false;
    };
  }, [startSession, endSession]);

  const login = useCallback(
    async (input: LoginInput) => {
      const { data } = await api.post<AuthResponse>('/auth/login', input);
      startSession(data);
      return data.user;
    },
    [startSession],
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      restore = null;
      endSession();
    }
  }, [endSession]);

  const value = useMemo(() => ({ status, login, logout }), [status, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
