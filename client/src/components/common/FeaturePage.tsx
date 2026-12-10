import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { Snowfall } from '@/components/animations/Snowfall';
import { colors, fonts } from '@/theme/tokens';

interface Props {
  overline: string;
  title: string;
  description?: string;
  /** Building colour used for the page glow. */
  tint: string;
  /** Right side of the header (stats, a character, actions). */
  aside?: ReactNode;
  back?: { to: string; label: string };
  maxWidth?: number;
  children: ReactNode;
}

export const EASE = [0.22, 1, 0.36, 1] as const;
export const rise = (delay = 0) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.65, ease: EASE, delay } });

/** Shared surface for glass cards inside feature pages. */
export const surface = {
  borderRadius: '22px',
  background: 'linear-gradient(180deg, rgba(23,35,62,.74), rgba(16,27,53,.62))',
  border: '1px solid rgba(216,174,97,.14)',
  backdropFilter: 'blur(14px)',
  boxShadow: '0 24px 60px -30px rgba(0,0,0,.7)',
} as const;

/** Consistent shell for every building page: glow, snow, back link, title block. */
export function FeaturePage({ overline, title, description, tint, aside, back = { to: '/village', label: 'Village' }, maxWidth = 1200, children }: Props) {
  return (
    <Box component="main" sx={{ position: 'relative', minHeight: '100svh', overflow: 'hidden', background: `radial-gradient(70% 45% at 75% 0%, ${tint}40 0%, transparent 70%), linear-gradient(180deg, ${colors.nightDeep} 0%, ${colors.night} 50%, #0F1F33 100%)` }}>
      <Snowfall density={0.35} zIndex={0} />
      <Box sx={{ position: 'relative', zIndex: 1, maxWidth, mx: 'auto', px: { xs: 2, md: 4 }, pt: { xs: 10, md: 13 }, pb: { xs: 14, md: 10 } }}>
        <motion.div {...rise()}>
          <Button component={RouterLink} to={back.to} variant="ghost" size="small" startIcon={<ArrowLeft size={16} />} sx={{ mb: 2.5, minHeight: 38 }}>{back.label}</Button>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 3, mb: { xs: 3, md: 4 } }}>
            <Box sx={{ flex: '1 1 380px', minWidth: 0 }}>
              <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, fontWeight: 600, letterSpacing: '.24em', textTransform: 'uppercase', color: colors.gold }}>{overline}</Typography>
              <Typography component="h1" sx={{ mt: 0.75, fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 38, md: 54 }, lineHeight: 1.02, color: colors.white }}>{title}</Typography>
              {description && <Typography sx={{ mt: 1.25, fontSize: { xs: 15, md: 17 }, color: 'rgba(245,235,214,.78)', maxWidth: 620 }}>{description}</Typography>}
            </Box>
            {aside}
          </Box>
        </motion.div>
        {children}
      </Box>
    </Box>
  );
}

/** Small "label / value" stat used in page headers. */
export function HeaderStat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Box sx={{ ...surface, borderRadius: '16px', px: 2.25, py: 1.5, minWidth: 120 }}>
      <Typography sx={{ fontSize: 11.5, color: 'rgba(245,235,214,.6)' }}>{label}</Typography>
      <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 22, color: colors.white, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
    </Box>
  );
}
