import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { hasRole, type Role } from '@loons-santa/shared';
import { RouteFallback } from '@/components/common/LoadingVeil';
import { useMe } from '@/hooks/useMe';
import { useAuth } from './AuthProvider';

/**
 * Gate for signed-in areas. Sends guests to /login (and back afterwards).
 * `minRole` only hides UI; the API enforces every permission itself.
 */
export function RequireAuth({ children, minRole }: { children: ReactNode; minRole?: Role }) {
  const { status } = useAuth();
  const me = useMe();
  const location = useLocation();

  if (status === 'loading') return <RouteFallback />;
  if (status === 'anonymous') {
    const next = location.pathname + location.search;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  if (!me) return <RouteFallback />;
  if (minRole && !hasRole(me.role, minRole)) return <Navigate to="/village" replace />;
  return <>{children}</>;
}
