import { Box } from '@mui/material';
import { animate, useMotionValue, useTransform, motion } from 'framer-motion';
import { useEffect } from 'react';
import { colors, fonts } from '@/theme/tokens';

export function SantaPointsChip({ points }: { points: number }) {
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => Math.round(v).toLocaleString());
  useEffect(() => {
    const c = animate(mv, points, { duration: 1.4, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [mv, points]);
  return (
    <Box
      aria-label={`${points} Santa points`}
      sx={{ display: 'flex', alignItems: 'center', gap: 0.75, pl: 0.6, pr: 1.5, height: 36, borderRadius: 999, background: 'linear-gradient(180deg, rgba(216,174,97,.22), rgba(216,174,97,.08))', border: '1px solid rgba(216,174,97,.4)' }}
    >
      <Box sx={{ width: 26, height: 26, borderRadius: '50%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 35% 30%, ${colors.goldSoft}, ${colors.gold} 60%, #9E7638)` }}>
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden><path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z" fill={colors.night} /></svg>
      </Box>
      <motion.span style={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: '0.9rem', color: colors.white, fontVariantNumeric: 'tabular-nums' }}>
        {text}
      </motion.span>
    </Box>
  );
}
