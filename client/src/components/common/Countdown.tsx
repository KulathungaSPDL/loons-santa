import { Box, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { useCountdown } from '@/hooks/useCountdown';
import { colors, fonts } from '@/theme/tokens';

function Unit({ value, label }: { value: number; label: string }) {
  const text = String(value).padStart(2, '0');
  return (
    <Box sx={{ textAlign: 'center', minWidth: { xs: 52, sm: 64 } }}>
      <Box sx={{ position: 'relative', height: { xs: 34, sm: 42 }, overflow: 'hidden' }}>
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={text}
            initial={{ y: '-100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            style={{ display: 'block', fontFamily: fonts.display, fontWeight: 700, fontSize: 'clamp(1.8rem, 2.6vw, 2.4rem)', color: colors.white, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums' }}
          >
            {text}
          </motion.span>
        </AnimatePresence>
      </Box>
      <Typography sx={{ fontFamily: fonts.ui, fontSize: '0.62rem', letterSpacing: '0.22em', textTransform: 'uppercase', color: colors.gold }}>{label}</Typography>
    </Box>
  );
}

export function Countdown() {
  const { days, hours, minutes, seconds, isChristmas } = useCountdown();
  if (isChristmas) {
    return <Typography variant="h4" sx={{ color: colors.gold }}>Merry Christmas, Loons! 🎄</Typography>;
  }
  return (
    <Box role="timer" aria-label={`${days} days, ${hours} hours and ${minutes} minutes until Christmas`} sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 1 } }}>
      <Unit value={days} label="Days" />
      <Sep />
      <Unit value={hours} label="Hours" />
      <Sep />
      <Unit value={minutes} label="Mins" />
      <Sep />
      <Unit value={seconds} label="Secs" />
    </Box>
  );
}

const Sep = () => <Box aria-hidden sx={{ color: 'rgba(216,174,97,.5)', fontFamily: fonts.display, fontSize: '1.6rem', mt: -2.5 }}>·</Box>;
