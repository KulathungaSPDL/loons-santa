import { useMemo } from 'react';
import { Box } from '@mui/material';
import { motion, useReducedMotion } from 'framer-motion';

const COLORS = ['#D8AE61', '#E9CF98', '#B93643', '#F5EBD6', '#5FA88A', '#5FB6D9'];

/** One-shot festive burst. Mount it (with a new `key`) to fire again. */
export function Confetti({ count = 70, origin = { x: 50, y: 40 } }: { count?: number; origin?: { x: number; y: number } }) {
  const reduced = useReducedMotion();
  const bits = useMemo(
    () => Array.from({ length: count }, (_, i) => {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const dist = 140 + Math.random() * 260;
      return {
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist * 0.7 - 120,
        fall: 260 + Math.random() * 260,
        rot: Math.random() * 720 - 360,
        color: COLORS[i % COLORS.length],
        w: 6 + Math.random() * 6,
        round: i % 3 === 0,
        delay: Math.random() * 0.12,
      };
    }),
    [count],
  );
  if (reduced) return null;
  return (
    <Box aria-hidden sx={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 1900, overflow: 'hidden' }}>
      {bits.map((b, i) => (
        <motion.div
          key={i}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
          animate={{ x: [0, b.x, b.x * 1.1], y: [0, b.y, b.y + b.fall], rotate: b.rot, opacity: [1, 1, 0] }}
          transition={{ duration: 2.2, delay: b.delay, ease: [0.16, 0.8, 0.3, 1], times: [0, 0.35, 1] }}
          style={{ position: 'absolute', left: `${origin.x}%`, top: `${origin.y}%`, width: b.w, height: b.round ? b.w : b.w * 0.45, borderRadius: b.round ? '50%' : 2, background: b.color }}
        />
      ))}
    </Box>
  );
}
