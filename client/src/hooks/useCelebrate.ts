import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/context/ToastProvider';
import { useAudio } from '@/context/AudioProvider';
import { ME_KEY } from '@/services/queryKeys';
import { errorMessage } from '@/services/api';

/** After any action that may earn points: refresh the balance everywhere and celebrate. */
export function useCelebrate() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { play } = useAudio();
  return useCallback(
    (points: number, reason: string) => {
      queryClient.invalidateQueries({ queryKey: ME_KEY });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
      queryClient.invalidateQueries({ queryKey: ['village-activity'] });
      if (points > 0) {
        play('magic');
        toast({ tone: 'points', title: `+${points} Santa points`, body: reason });
      }
    },
    [queryClient, toast, play],
  );
}

/** Toast an API error with the server's friendly message. */
export function useErrorToast() {
  const toast = useToast();
  return useCallback((err: unknown) => toast({ tone: 'error', title: errorMessage(err) }), [toast]);
}
