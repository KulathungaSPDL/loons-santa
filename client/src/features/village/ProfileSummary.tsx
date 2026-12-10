import { Avatar, Box, ButtonBase, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { GlassPanel } from '@/components/common/GlassPanel';
import { initials, useMe } from '@/hooks/useMe';
import { useBuildingBadges } from '@/hooks/useVillage';
import { BUILDINGS } from './data/buildings';
import { useVillage } from './VillageState';
import { colors, fonts } from '@/theme/tokens';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

/** Profile summary + "Today in the village" activity feed (each row travels to its building). */
export function ProfileSummary() {
  const me = useMe();
  const { select, setHovered } = useVillage();
  const badges = useBuildingBadges();
  const active = BUILDINGS.filter((b) => badges[b.id]);
  if (!me) return null;
  return (
    <GlassPanel sx={{ width: 300, overflow: 'hidden' }}>
      <ButtonBase component={RouterLink} to="/village/profile" sx={{ display: 'flex', gap: 1.5, alignItems: 'center', width: '100%', justifyContent: 'flex-start', p: 2, textAlign: 'left', '&:hover': { background: 'rgba(216,174,97,.06)' } }}>
        <Avatar sx={{ width: 48, height: 48, bgcolor: me.avatarColor, fontFamily: fonts.ui, fontWeight: 700, border: `2px solid ${colors.gold}` }}>{initials(me.name)}</Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontFamily: fonts.display, fontStyle: 'italic', fontSize: 14, color: 'text.secondary', lineHeight: 1.2 }}>{greeting()},</Typography>
          <Typography noWrap sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 20, color: colors.white, lineHeight: 1.2 }}>{me.name}</Typography>
          <Typography noWrap sx={{ fontSize: 12, color: 'text.secondary' }}>{me.team || me.title}</Typography>
        </Box>
        <ChevronRight size={18} color={colors.gold} />
      </ButtonBase>
      <Box sx={{ borderTop: '1px solid rgba(216,174,97,.14)', px: 2, pt: 1.5, pb: 1 }}>
        <Typography sx={{ fontFamily: fonts.ui, fontSize: 10, letterSpacing: '.22em', textTransform: 'uppercase', color: colors.gold }}>Today in the village</Typography>
      </Box>
      <Box sx={{ pb: 1 }}>
        {active.map((b) => (
          <ButtonBase
            key={b.id}
            onClick={() => select(b)}
            onMouseEnter={() => setHovered(b.id)}
            onMouseLeave={() => setHovered(null)}
            sx={{ display: 'flex', alignItems: 'center', gap: 1.25, width: '100%', justifyContent: 'flex-start', px: 2, py: 1, textAlign: 'left', '&:hover': { background: 'rgba(216,174,97,.08)' } }}
          >
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', background: colors.ruby, boxShadow: '0 0 10px rgba(185,54,67,.8)', flexShrink: 0 }} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontFamily: fonts.ui, fontWeight: 600, fontSize: 13, color: colors.white }}>{badges[b.id]!.label}</Typography>
              <Typography noWrap sx={{ fontSize: 11.5, color: 'text.secondary' }}>{b.name}</Typography>
            </Box>
          </ButtonBase>
        ))}
      </Box>
    </GlassPanel>
  );
}
