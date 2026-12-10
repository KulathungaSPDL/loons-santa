import { Box, Tooltip, Typography } from '@mui/material';
import { BUILDINGS } from './data/buildings';
import { ringPosition, useVillage } from './VillageState';
import { GlassPanel } from '@/components/common/GlassPanel';
import { useBuildingBadges } from '@/hooks/useVillage';
import { colors, fonts } from '@/theme/tokens';

/** Top-down map of the village. Hovering syncs with the 3D scene, clicking travels there. */
export function MiniMap() {
  const { hovered, setHovered, select } = useVillage();
  const badges = useBuildingBadges();
  const S = 6.2; // world → map scale
  return (
    <GlassPanel sx={{ p: 1.75, width: 200 }}>
      <Typography sx={{ fontFamily: fonts.ui, fontSize: 10, letterSpacing: '.22em', textTransform: 'uppercase', color: colors.gold, mb: 1 }}>Village map</Typography>
      <svg viewBox="-80 -80 160 160" width="100%" role="group" aria-label="Village mini-map">
        <circle r="78" fill="rgba(238,243,249,.06)" stroke="rgba(216,174,97,.2)" />
        <circle r={7.1 * S} fill="none" stroke="rgba(245,235,214,.22)" strokeWidth="5" />
        <circle r={3.6 * S} fill="rgba(216,174,97,.12)" stroke="rgba(216,174,97,.5)" />
        <path d="M0 72v8" stroke="rgba(216,174,97,.5)" strokeWidth="2" />
        <text y="76" x="6" fontSize="7" fill="rgba(245,235,214,.5)" fontFamily={fonts.ui}>you</text>
        {BUILDINGS.map((b) => {
          const [x, , z] = ringPosition(b);
          const active = hovered === b.id;
          return (
            <Tooltip key={b.id} title={b.name} placement="top">
              <g
                role="button"
                tabIndex={0}
                aria-label={`Go to ${b.name}`}
                transform={`translate(${x * S} ${z * S})`}
                style={{ cursor: 'pointer', outline: 'none' }}
                onMouseEnter={() => setHovered(b.id)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(b.id)}
                onBlur={() => setHovered(null)}
                onClick={() => select(b)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), select(b))}
              >
                <circle r={active ? 11 : 8} fill={active ? colors.gold : b.color} stroke={active ? colors.goldSoft : 'rgba(245,235,214,.7)'} strokeWidth="1.5" style={{ transition: 'all .2s' }} />
                {badges[b.id] && <circle cx="6" cy="-6" r="3.4" fill={colors.ruby} stroke={colors.night} strokeWidth="1" />}
              </g>
            </Tooltip>
          );
        })}
      </svg>
      <Box sx={{ mt: 0.5, fontSize: 11, color: 'text.secondary', fontFamily: fonts.ui, textAlign: 'center', minHeight: 16 }}>
        {hovered ? BUILDINGS.find((b) => b.id === hovered)?.name : 'Tap a dot to travel'}
      </Box>
    </GlassPanel>
  );
}
