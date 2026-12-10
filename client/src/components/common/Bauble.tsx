import { useId, type ReactNode } from 'react';
import { Box, type SxProps, type Theme } from '@mui/material';
import { shade } from '@/utils/color';

interface BaubleProps {
  color: string;
  /** Width in px; height is ~1.18× for the cap and loop. */
  size: number;
  /** Content centred on the sphere (e.g. initials). */
  children?: ReactNode;
  /** Gentle pendulum sway from the loop. */
  sway?: boolean;
  glow?: boolean;
  sx?: SxProps<Theme>;
}

/** Glossy Christmas ornament: the Loons Santa avatar and swatch shape. */
export function Bauble({ color, size, children, sway = false, glow = false, sx }: BaubleProps) {
  const id = useId().replace(/:/g, '');
  return (
    <Box
      className={sway ? 'ls-sway' : undefined}
      sx={{ position: 'relative', width: size, height: size * 1.18, flexShrink: 0, ...(glow && { filter: `drop-shadow(0 ${size * 0.12}px ${size * 0.3}px ${color}88)` }), transition: 'filter .4s', ...sx }}
    >
      <svg viewBox="0 0 100 118" width="100%" height="100%" aria-hidden style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          <radialGradient id={`b-${id}`} cx=".36" cy=".32" r=".78">
            <stop offset="0" stopColor={shade(color, 0.45)} />
            <stop offset=".45" stopColor={color} />
            <stop offset="1" stopColor={shade(color, -0.55)} />
          </radialGradient>
          <linearGradient id={`c-${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#9E7638" />
            <stop offset=".35" stopColor="#F6E2B3" />
            <stop offset=".6" stopColor="#D8AE61" />
            <stop offset="1" stopColor="#8A652E" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="7" r="5.5" fill="none" stroke="#D8AE61" strokeWidth="2.4" />
        <rect x="38" y="11" width="24" height="12" rx="3" fill={`url(#c-${id})`} />
        <rect x="38" y="19" width="24" height="2" fill="#000" opacity=".2" />
        <circle cx="50" cy="69" r="47" fill={`url(#b-${id})`} style={{ transition: 'fill .4s' }} />
        {/* Gloss + rim light */}
        <ellipse cx="34" cy="48" rx="15" ry="10" transform="rotate(-32 34 48)" fill="#fff" opacity=".32" />
        <circle cx="28" cy="58" r="3" fill="#fff" opacity=".5" />
        <circle cx="50" cy="69" r="46.2" fill="none" stroke="#fff" strokeOpacity=".16" strokeWidth="1.2" />
      </svg>
      {children && (
        <Box sx={{ position: 'absolute', left: 0, right: 0, top: `${(69 / 118) * 100}%`, transform: 'translateY(-50%)', display: 'grid', placeItems: 'center' }}>
          {children}
        </Box>
      )}
    </Box>
  );
}
