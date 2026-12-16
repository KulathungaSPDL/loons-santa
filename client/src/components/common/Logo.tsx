import { Box, Typography } from '@mui/material';
import { colors, fonts } from '@/theme/tokens';

/** The Loonslab loon on its light tile. Keep in step with client/public/favicon.svg. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden style={{ flexShrink: 0 }}>
      <rect width="48" height="48" rx="11" fill="#F6F0EE" />
      <g transform="translate(-5.2 -3)">
        <path d="M47 11.7C43 12.2 36 12.3 32.5 11.7C30.5 11.2 29 10 24 10C16.5 10 11.5 16 11.5 23.5C11.5 29 14.5 32 18.5 35.2C21.5 37.6 23.8 39.5 23.7 41.5C23.6 42.6 22.8 43.2 22.2 44C25.5 43 29.9 39.5 29.9 34.5C29.9 30.5 27.8 27.2 24.8 27.2C21 27.2 19.5 31 16.8 31C15.2 31 14.5 29 14.5 27.6C14.5 25.6 16 25 18 25H23C27 25 29.5 21.5 32 19.3C35.5 16.3 42 14.8 47 11.7Z" fill="#000" />
        <circle cx="29.6" cy="14.7" r="1" fill="#F6F0EE" />
      </g>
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
            by Loonslab
          </Typography>
        )}
      </Box>
    </Box>
  );
}
