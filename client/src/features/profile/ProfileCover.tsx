import { Box } from '@mui/material';
import { Bear } from '@/components/characters/Characters';
import { Pine, StarField } from '@/features/welcome/sceneParts';
import { shade } from '@/utils/color';
import { colors } from '@/theme/tokens';

const ORNAMENTS = [
  { x: 6, len: 46, r: 9, color: colors.gold, delay: 0 },
  { x: 13, len: 78, r: 12, color: colors.ruby, delay: -1.2 },
  { x: 21, len: 34, r: 7, color: '#E9EFF7', delay: -2.4 },
  { x: 74, len: 58, r: 10, color: colors.ruby, delay: -0.6 },
  { x: 82, len: 30, r: 7, color: colors.gold, delay: -1.8 },
  { x: 89, len: 70, r: 13, color: '#21524A', delay: -3 },
  { x: 96, len: 42, r: 8, color: colors.goldSoft, delay: -2.1 },
];

/** Decorative cover for the profile: a small night scene tinted by the employee's colour. */
export function ProfileCover({ tint }: { tint: string }) {
  return (
    <Box aria-hidden sx={{ position: 'relative', height: { xs: 190, md: 250 }, borderRadius: { xs: '20px', md: '28px' }, overflow: 'hidden', border: '1px solid rgba(216,174,97,.16)', boxShadow: '0 30px 80px -30px rgba(0,0,0,.8)' }}>
      <svg viewBox="0 0 1200 250" preserveAspectRatio="xMidYMax slice" width="100%" height="100%" style={{ display: 'block' }}>
        <defs>
          <linearGradient id="pc-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#070D20" />
            <stop offset="1" stopColor={shade(tint, -0.62)} style={{ transition: 'stop-color .5s' }} />
          </linearGradient>
          <radialGradient id="pc-bloom" cx=".55" cy="1" r=".7">
            <stop offset="0" stopColor={tint} stopOpacity=".55" style={{ transition: 'stop-color .5s' }} />
            <stop offset="1" stopColor={tint} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="pc-aurora" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#3FD1A4" stopOpacity="0" />
            <stop offset=".4" stopColor="#3FD1A4" stopOpacity=".28" />
            <stop offset=".7" stopColor={shade(tint, 0.3)} stopOpacity=".3" />
            <stop offset="1" stopColor="#5FB6D9" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="pc-hill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#C9D5E8" /><stop offset="1" stopColor="#7F90B2" /></linearGradient>
          <linearGradient id="pc-snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#EEF3FA" /><stop offset="1" stopColor="#B7C5DC" /></linearGradient>
          <filter id="pc-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22" /></filter>
        </defs>
        <rect width="1200" height="250" fill="url(#pc-sky)" />
        <rect width="1200" height="250" fill="url(#pc-bloom)" />
        <g opacity=".7"><StarField count={70} seed={11} /></g>
        <path className="ls-aurora" filter="url(#pc-blur)" d="M-80 120C200 40 420 150 640 90S1000 20 1280 90L1280 150C1000 90 820 190 640 150S240 120-80 180z" fill="url(#pc-aurora)" />
        {/* Hills and pines */}
        <path d="M-20 205C160 175 320 185 520 198S900 172 1220 190V260H-20z" fill="url(#pc-hill)" opacity=".9" />
        {[60, 120, 175, 980, 1040, 1100, 1150].map((x, i) => <Pine key={x} x={x} y={200 - (i % 2) * 4} s={0.34 + (i % 3) * 0.06} color="#1A3A44" snow={false} />)}
        <path d="M-20 230C260 214 560 236 860 224S1100 214 1220 222V260H-20z" fill="url(#pc-snow)" />
      </svg>

      {/* Hanging ornaments swaying from the top edge */}
      {ORNAMENTS.map((o, i) => (
        <Box key={i} className="ls-sway" sx={{ position: 'absolute', top: 0, left: `${o.x}%`, display: { xs: i % 2 ? 'none' : 'block', md: 'block' }, animationDelay: `${o.delay}s`, animationDuration: `${4.2 + (i % 3) * 0.7}s` }}>
          <Box sx={{ width: '1px', height: o.len, mx: 'auto', background: 'linear-gradient(180deg, rgba(216,174,97,.15), rgba(216,174,97,.7))' }} />
          <Box sx={{ width: 7, height: 5, mx: 'auto', borderRadius: '2px', background: 'linear-gradient(90deg,#9E7638,#F6E2B3,#9E7638)' }} />
          <Box sx={{ width: o.r * 2, height: o.r * 2, mt: '-1px', borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, ${shade(o.color, 0.5)}, ${o.color} 50%, ${shade(o.color, -0.5)})`, boxShadow: `0 0 18px -2px ${o.color}AA` }} />
        </Box>
      ))}

      <Box sx={{ position: 'absolute', right: { xs: 18, md: 70 }, bottom: { xs: 8, md: 10 }, width: { xs: 70, md: 96 } }}>
        <Bear size={999} width="100%" />
      </Box>
    </Box>
  );
}
