import { Box, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { LogoMark } from './Logo';
import { colors, fonts } from '@/theme/tokens';

/** Full-screen loader used while fonts and scene assets warm up. */
export function LoadingVeil({ label = 'Waking up the elves…' }: { label?: string }) {
  return (
    <Box
      component={motion.div}
      role="status"
      aria-live="polite"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] } }}
      sx={{ position: 'fixed', inset: 0, zIndex: 2000, display: 'grid', placeItems: 'center', background: `radial-gradient(ellipse at 50% 40%, ${colors.night2} 0%, ${colors.nightDeep} 70%)` }}
    >
      <Box sx={{ textAlign: 'center' }}>
        <motion.div animate={{ scale: [1, 1.08, 1], rotate: [0, 4, -4, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}>
          <LogoMark size={88} />
        </motion.div>
        <Box sx={{ mt: 3, mx: 'auto', width: 180, height: 3, borderRadius: 3, overflow: 'hidden', background: 'rgba(216,174,97,.15)' }}>
          <Box sx={{ height: '100%', width: '100%', background: `linear-gradient(90deg, transparent, ${colors.gold}, transparent)`, backgroundSize: '200% 100%', animation: 'ls-shimmer 1.4s linear infinite' }} />
        </Box>
        <Typography sx={{ mt: 2, fontFamily: fonts.display, fontStyle: 'italic', fontSize: '1.15rem', color: 'text.secondary' }}>{label}</Typography>
      </Box>
    </Box>
  );
}

/** Lightweight in-page fallback for lazy routes. */
export function RouteFallback() {
  return (
    <Box role="status" aria-label="Loading" sx={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', background: colors.night }}>
      <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.6, repeat: Infinity }}>
        <LogoMark size={56} />
      </motion.div>
    </Box>
  );
}
