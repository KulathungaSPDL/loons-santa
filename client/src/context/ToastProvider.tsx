import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { colors, fonts } from '@/theme/tokens';

type Tone = 'points' | 'success' | 'error';
interface Toast { id: number; tone: Tone; title: string; body?: string }
interface ToastApi { toast: (t: Omit<Toast, 'id'>) => void }

const ToastContext = createContext<ToastApi>({ toast: () => {} });

/** Lightweight stacked toasts. "points" toasts celebrate Santa points with a gold star. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const next = useRef(1);
  const toast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = next.current++;
    setItems((xs) => [...xs.slice(-2), { ...t, id }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), t.tone === 'error' ? 5000 : 3600);
  }, []);
  const api = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <Box aria-live="polite" sx={{ position: 'fixed', zIndex: 2000, left: '50%', transform: 'translateX(-50%)', bottom: { xs: 92, md: 28 }, display: 'grid', gap: 1, justifyItems: 'center', pointerEvents: 'none', width: 'min(440px, calc(100vw - 24px))' }}>
        <AnimatePresence initial={false}>
          {items.map((t) => (
            <motion.div key={t.id} layout initial={{ opacity: 0, y: 30, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.95 }} transition={{ type: 'spring', stiffness: 320, damping: 26 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pl: 1, pr: 2.5, py: 1, borderRadius: 999, background: 'rgba(16,27,53,.94)', backdropFilter: 'blur(14px)', border: `1px solid ${t.tone === 'error' ? 'rgba(185,54,67,.55)' : 'rgba(216,174,97,.45)'}`, boxShadow: '0 18px 50px -12px rgba(0,0,0,.8)' }}>
                {t.tone === 'points' ? (
                  <motion.div initial={{ rotate: -90, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 12, delay: 0.1 }}>
                    <Box sx={{ width: 34, height: 34, borderRadius: '50%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 35% 30%, ${colors.goldSoft}, ${colors.gold} 60%, #9E7638)`, boxShadow: '0 0 18px rgba(216,174,97,.7)' }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden><path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z" fill={colors.night} /></svg>
                    </Box>
                  </motion.div>
                ) : (
                  <Box sx={{ width: 34, height: 34, display: 'grid', placeItems: 'center', color: t.tone === 'error' ? '#F2A9B1' : '#8FD9BC' }}>{t.tone === 'error' ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}</Box>
                )}
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 14, color: t.tone === 'points' ? colors.goldSoft : colors.white }}>{t.title}</Typography>
                  {t.body && <Typography sx={{ fontSize: 12.5, color: 'rgba(245,235,214,.7)' }}>{t.body}</Typography>}
                </Box>
              </Box>
            </motion.div>
          ))}
        </AnimatePresence>
      </Box>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext).toast;
