import type { ReactNode } from 'react';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { theme } from '@/theme/theme';
import { AudioProvider } from '@/context/AudioProvider';
import { AuthProvider } from '@/features/authentication/AuthProvider';
import { ToastProvider } from '@/context/ToastProvider';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } } });

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <MotionConfig reducedMotion="user">
            <AudioProvider>
              <ToastProvider>{children}</ToastProvider>
            </AudioProvider>
          </MotionConfig>
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
