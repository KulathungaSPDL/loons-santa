import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Me, UpdateProfileInput } from '@loons-santa/shared';
import { api } from '@/services/api';
import { ME_KEY } from '@/services/queryKeys';
import { useAuth } from '@/features/authentication/AuthProvider';

/**
 * The signed-in employee, or undefined while signed out / loading.
 * Login and session restore put it in the cache, so under <RequireAuth> it is ready.
 */
export function useMe() {
  const { status } = useAuth();
  const query = useQuery({
    queryKey: ME_KEY,
    queryFn: async () => (await api.get<Me>('/users/me')).data,
    enabled: status === 'authenticated',
  });
  return status === 'authenticated' ? query.data : undefined;
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: UpdateProfileInput) => (await api.patch<Me>('/users/me', input)).data,
    onSuccess: (me) => queryClient.setQueryData(ME_KEY, me),
  });
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
}
