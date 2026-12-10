import { NavLink } from 'react-router-dom';
import { Box, ButtonBase } from '@mui/material';
import { MOBILE_NAV } from './navItems';
import { colors, fonts, glass } from '@/theme/tokens';

export function BottomNav() {
  return (
    <Box
      component="nav"
      aria-label="Main"
      sx={{ display: { xs: 'flex', md: 'none' }, position: 'fixed', bottom: 'calc(10px + env(safe-area-inset-bottom))', left: 10, right: 10, zIndex: 1100, height: 64, borderRadius: 999, justifyContent: 'space-around', alignItems: 'center', ...glass, background: 'rgba(16,27,53,.86)' }}
    >
      {MOBILE_NAV.map((item) => (
        <ButtonBase
          key={item.to}
          component={NavLink}
          to={item.to}
          end={'end' in item ? item.end : false}
          sx={{ flexDirection: 'column', gap: 0.4, flex: 1, height: '100%', borderRadius: 999, color: 'rgba(245,235,214,.65)', fontFamily: fonts.ui, fontSize: 10.5, fontWeight: 600, '&.active': { color: colors.gold } }}
        >
          <item.icon size={20} strokeWidth={1.9} />
          {item.label}
        </ButtonBase>
      ))}
    </Box>
  );
}
