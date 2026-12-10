import { Box, Typography } from '@mui/material';
import { colors, fonts } from '@/theme/tokens';

export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <radialGradient id="lm-glow" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#E9CF98" stopOpacity=".55" />
          <stop offset="100%" stopColor="#E9CF98" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="lm-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F3DDAA" />
          <stop offset="100%" stopColor="#C2964A" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="30" r="30" fill="url(#lm-glow)" />
      <path d="M32 6l4.2 9.6 10.4 1.1-7.8 7 2.2 10.3L32 28.7l-9 5.3 2.2-10.3-7.8-7 10.4-1.1z" fill="url(#lm-gold)" />
      <path d="M32 26 50 56H14z" fill={colors.pine} stroke="#2E6B5E" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M21 46c7 3 15 3 22-2" stroke={colors.gold} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <circle cx="27" cy="41" r="2.2" fill={colors.ruby} />
      <circle cx="38" cy="38" r="2" fill={colors.goldSoft} />
      <circle cx="33" cy="50" r="2.2" fill={colors.ruby} />
    </svg>
  );
}

export function Logo({ size = 'md', showTagline = false }: { size?: 'sm' | 'md' | 'lg'; showTagline?: boolean }) {
  const mark = { sm: 32, md: 44, lg: 64 }[size];
  const font = { sm: '1.15rem', md: '1.5rem', lg: '2.2rem' }[size];
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
      <LogoMark size={mark} />
      <Box sx={{ lineHeight: 1 }}>
        <Typography component="span" sx={{ display: 'block', fontFamily: fonts.display, fontWeight: 700, fontSize: font, letterSpacing: '0.14em', color: colors.white, lineHeight: 1, whiteSpace: 'nowrap' }}>
          LOONS <Box component="span" sx={{ color: colors.gold }}>SANTA</Box>
        </Typography>
        {showTagline && (
          <Typography component="span" sx={{ display: 'block', mt: 0.5, fontFamily: fonts.ui, fontSize: '0.62rem', letterSpacing: '0.32em', color: 'text.secondary', textTransform: 'uppercase' }}>
            by Loons Lab
          </Typography>
        )}
      </Box>
    </Box>
  );
}
