import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { Gamepad2 } from 'lucide-react';
import { FeaturePage, rise, surface } from '@/components/common/FeaturePage';
import { colors, fonts } from '@/theme/tokens';

/** Shown when live multiplayer is switched off (e.g. the Netlify-only deployment). */
export function LiveOffline() {
  return (
    <FeaturePage overline="Game Arcade · Live" title="Play together, live" description="Elf Kart Rally, Snowball Showdown, Christmas Trivia Live and more." tint="#B93643" back={{ to: '/village/games', label: 'Arcade' }} maxWidth={760}>
      <motion.div {...rise(0.05)}>
        <Box sx={{ ...surface, p: { xs: 3, md: 4 }, textAlign: 'center' }}>
          <Typography sx={{ fontSize: 56, lineHeight: 1 }}>🎄❄️🦌</Typography>
          <Typography sx={{ mt: 2, fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 28, md: 34 }, color: colors.white }}>Live games aren’t available on this site yet</Typography>
          <Typography sx={{ mt: 1.5, color: 'rgba(245,235,214,.75)', maxWidth: 520, mx: 'auto' }}>
            Real-time multiplayer needs a game server that stays online. Until we have one, try the arcade games: Santa’s Wheel, the daily quiz, Memory Match and Reindeer Racing all earn Santa points.
          </Typography>
          <Button component={RouterLink} to="/village/games" variant="gold" size="large" startIcon={<Gamepad2 size={18} />} sx={{ mt: 3 }}>Back to the arcade</Button>
        </Box>
      </motion.div>
    </FeaturePage>
  );
}

/** Shown while the live-games server starts. On a free host it sleeps when nobody is playing. */
export function LiveWaking() {
  return (
    <Box role="status" sx={{ ...surface, p: { xs: 2, md: 2.5 }, mb: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
      <CircularProgress size={22} sx={{ flexShrink: 0 }} />
      <Box>
        <Typography sx={{ fontWeight: 700, color: colors.white }}>Waking up the game server…</Typography>
        <Typography sx={{ fontSize: 14, color: 'rgba(245,235,214,.7)' }}>The first game of the day can take up to a minute to start. If it takes longer than two minutes, refresh the page.</Typography>
      </Box>
    </Box>
  );
}
