import { NavLink, Link as RouterLink } from 'react-router-dom';
import { Avatar, Box, ButtonBase, Tooltip } from '@mui/material';
import { Logo, LogoMark } from '@/components/common/Logo';
import { SantaPointsChip } from '@/components/common/SantaPointsChip';
import { SoundControls } from '@/components/common/SoundControls';
import { NotificationsMenu } from './NotificationsMenu';
import { NAV_ITEMS } from './navItems';
import { Shield } from 'lucide-react';
import { hasRole } from '@loons-santa/shared';
import { initials, useMe } from '@/hooks/useMe';
import { colors, fonts, glass } from '@/theme/tokens';

export function TopBar() {
  const me = useMe();
  if (!me) return null;
  return (
    <Box
      component="header"
      sx={{ position: 'fixed', top: { xs: 8, md: 14 }, left: { xs: 8, md: 20 }, right: { xs: 8, md: 20 }, zIndex: 1100, display: 'flex', alignItems: 'center', gap: 2, px: { xs: 1.5, md: 2.5 }, height: { xs: 56, md: 64 }, borderRadius: 999, ...glass, WebkitBackdropFilter: glass.backdropFilter }}
    >
      <ButtonBase component={RouterLink} to="/welcome" aria-label="Back to the welcome screen" sx={{ borderRadius: 999, pr: 1 }}>
        <Box sx={{ display: { xs: 'none', sm: 'block' } }}><Logo size="sm" /></Box>
        <Box sx={{ display: { xs: 'block', sm: 'none' }, lineHeight: 0 }}><LogoMark size={34} /></Box>
      </ButtonBase>

      <Box component="nav" aria-label="Main" sx={{ display: { xs: 'none', lg: 'flex' }, gap: 0.5, mx: 'auto' }}>
        {NAV_ITEMS.map((item) => (
          <ButtonBase
            key={item.to}
            component={NavLink}
            to={item.to}
            end={'end' in item ? item.end : false}
            sx={{
              px: 1.75, height: 38, borderRadius: 999, fontFamily: fonts.ui, fontSize: 13.5, fontWeight: 600, color: 'rgba(245,235,214,.78)', gap: 0.75,
              transition: 'background .2s, color .2s',
              '&:hover': { color: colors.white, background: 'rgba(245,235,214,.06)' },
              '&.active': { color: colors.night, background: colors.gold },
            }}
          >
            <item.icon size={15} strokeWidth={2} />
            {item.label}
          </ButtonBase>
        ))}
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, md: 1.25 }, ml: { xs: 'auto', lg: 0 } }}>
        <Box sx={{ display: { xs: 'none', sm: 'block' } }}><SoundControls /></Box>
        <SantaPointsChip points={me.santaPoints} />
        {hasRole(me.role, 'ADMIN') && (
          <Tooltip title="Admin portal">
            <ButtonBase component={RouterLink} to="/admin" aria-label="Admin portal" sx={{ width: 38, height: 38, borderRadius: '50%', color: colors.gold, '&:hover': { background: 'rgba(216,174,97,.12)' } }}>
              <Shield size={18} strokeWidth={1.75} />
            </ButtonBase>
          </Tooltip>
        )}
        <NotificationsMenu />
        <Tooltip title="My Christmas profile">
          <ButtonBase component={RouterLink} to="/village/profile" aria-label="My Christmas profile" sx={{ borderRadius: '50%' }}>
            <Avatar sx={{ width: 38, height: 38, bgcolor: me.avatarColor, fontFamily: fonts.ui, fontWeight: 700, fontSize: 14, border: `2px solid ${colors.gold}` }}>{initials(me.name)}</Avatar>
          </ButtonBase>
        </Tooltip>
      </Box>
    </Box>
  );
}
