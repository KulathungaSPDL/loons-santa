import { Outlet, Link as RouterLink, useLocation } from 'react-router-dom';
import { Box, Button, IconButton, Tooltip, Typography } from '@mui/material';
import { Award, BarChart3, CalendarClock, ExternalLink, Gamepad2, Gift, HelpCircle, LayoutDashboard, LogOut, Mail, MessageSquareHeart, Shield, TreePine, Users, type LucideIcon } from 'lucide-react';
import { ROLE_LABELS } from '@loons-santa/shared';
import { Logo, LogoMark } from '@/components/common/Logo';
import { Bauble } from '@/components/common/Bauble';
import { initials, useMe } from '@/hooks/useMe';
import { useAuth } from '@/features/authentication/AuthProvider';
import { isLight } from '@/utils/color';
import { colors, fonts } from '@/theme/tokens';

interface NavItem { label: string; icon: LucideIcon; href?: string }
const NAV: { group: string; items: NavItem[] }[] = [
  { group: '', items: [{ label: 'Overview', icon: LayoutDashboard, href: '/admin' }] },
  { group: 'People', items: [{ label: 'Employees', icon: Users, href: '/admin/employees' }, { label: 'Roles & access', icon: Shield }] },
  { group: 'Moderation', items: [{ label: 'Secret messages', icon: Mail }, { label: 'Wish Wall', icon: MessageSquareHeart }, { label: 'Christmas Tree', icon: TreePine }] },
  { group: 'Engagement', items: [{ label: 'Secret Santa', icon: Gift, href: '/admin/secret-santa' }, { label: 'Games & quiz', icon: Gamepad2 }, { label: 'Quiz questions', icon: HelpCircle }, { label: 'Awards & voting', icon: Award }, { label: 'Rewards', icon: Gift }, { label: 'Events', icon: CalendarClock }] },
  { group: 'Insights', items: [{ label: 'Reports', icon: BarChart3 }] },
];

const SIDEBAR = 264;

/** Clean, professional shell, intentionally separate from the immersive employee universe. */
export default function AdminLayout() {
  const me = useMe();
  const { logout } = useAuth();

  return (
    <Box sx={{ minHeight: '100svh', background: '#0B1324', color: colors.snow }}>
      {/* Sidebar (desktop) */}
      <Box
        component="aside"
        sx={{ display: { xs: 'none', md: 'flex' }, flexDirection: 'column', position: 'fixed', inset: '0 auto 0 0', width: SIDEBAR, px: 2, py: 2.5, background: 'linear-gradient(180deg, #0E1830 0%, #0A1222 100%)', borderRight: '1px solid rgba(245,235,214,.06)' }}
      >
        <Box sx={{ px: 1, mb: 3 }}><Logo size="sm" /></Box>
        <Box component="nav" aria-label="Admin" sx={{ flex: 1, overflowY: 'auto', mx: -0.5, px: 0.5 }}>
          {NAV.map(({ group, items }) => (
            <Box key={group || 'main'} sx={{ mb: 2 }}>
              {group && <Typography sx={{ px: 1.5, mb: 0.75, fontFamily: fonts.ui, fontSize: 10.5, fontWeight: 600, letterSpacing: '.16em', textTransform: 'uppercase', color: 'rgba(245,235,214,.38)' }}>{group}</Typography>}
              {items.map((item) => <SideLink key={item.label} item={item} />)}
            </Box>
          ))}
        </Box>
        <Button component={RouterLink} to="/village" variant="ghost" size="small" endIcon={<ExternalLink size={14} />} sx={{ mb: 1.5, minHeight: 40 }}>Open the village</Button>
        {me && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, borderRadius: '16px', background: 'rgba(245,235,214,.04)', border: '1px solid rgba(245,235,214,.06)' }}>
            <Bauble color={me.avatarColor} size={34}>
              <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 10.5, color: isLight(me.avatarColor) ? colors.night : colors.white }}>{initials(me.name)}</Typography>
            </Bauble>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontFamily: fonts.ui, fontWeight: 600, fontSize: 13 }}>{me.name}</Typography>
              <Typography noWrap sx={{ fontSize: 11.5, color: colors.gold }}>{ROLE_LABELS[me.role]}</Typography>
            </Box>
            <Tooltip title="Sign out">
              <IconButton onClick={() => logout()} aria-label="Sign out" size="small" sx={{ color: 'rgba(245,235,214,.6)', '&:hover': { color: colors.white } }}><LogOut size={16} /></IconButton>
            </Tooltip>
          </Box>
        )}
      </Box>

      {/* Header (mobile) */}
      <Box component="header" sx={{ display: { xs: 'flex', md: 'none' }, position: 'sticky', top: 0, zIndex: 10, height: 60, px: 2, alignItems: 'center', gap: 1, background: 'rgba(11,19,36,.9)', backdropFilter: 'blur(12px)', borderBottom: '1px solid rgba(245,235,214,.06)' }}>
        <LogoMark size={30} />
        <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 18, letterSpacing: '.08em' }}>ADMIN</Typography>
        <Box sx={{ ml: 'auto', display: 'flex', gap: 1 }}>
          <Button component={RouterLink} to="/village" variant="ghost" size="small" sx={{ minHeight: 36, px: 1.75 }}>Village</Button>
          <IconButton onClick={() => logout()} aria-label="Sign out" sx={{ color: 'rgba(245,235,214,.7)' }}><LogOut size={18} /></IconButton>
        </Box>
      </Box>

      <Box component="main" sx={{ ml: { md: `${SIDEBAR}px` }, px: { xs: 2, md: 5 }, py: { xs: 3, md: 5 }, maxWidth: { md: 1320 } }}>
        <Outlet />
      </Box>
    </Box>
  );
}

function SideLink({ item }: { item: NavItem }) {
  const { pathname } = useLocation();
  const active = !!item.href && !item.href.includes('#') && pathname === item.href;
  const Icon = item.icon;
  const enabled = !!item.href;
  return (
    <Box
      component={enabled ? RouterLink : 'div'}
      to={item.href}
      aria-current={active ? 'page' : undefined}
      aria-disabled={!enabled || undefined}
      sx={{
        position: 'relative', display: 'flex', alignItems: 'center', gap: 1.25, px: 1.5, height: 38, borderRadius: '10px', textDecoration: 'none',
        fontFamily: fonts.ui, fontSize: 13.5, fontWeight: 500, transition: 'background .2s, color .2s',
        color: active ? colors.white : enabled ? 'rgba(245,235,214,.78)' : 'rgba(245,235,214,.4)',
        background: active ? 'linear-gradient(90deg, rgba(216,174,97,.18), rgba(216,174,97,.04))' : 'transparent',
        cursor: enabled ? 'pointer' : 'default',
        ...(enabled && { '&:hover': { background: active ? undefined : 'rgba(245,235,214,.05)', color: colors.white } }),
        '&::before': active ? { content: '""', position: 'absolute', left: -8, top: 9, bottom: 9, width: 3, borderRadius: 3, background: colors.gold } : undefined,
      }}
    >
      <Icon size={17} strokeWidth={1.75} color={active ? colors.gold : 'currentColor'} />
      <Box component="span" sx={{ flex: 1 }}>{item.label}</Box>
      {!enabled && <Box component="span" sx={{ fontSize: 10, fontWeight: 600, letterSpacing: '.06em', px: 0.75, py: 0.2, borderRadius: 999, color: 'rgba(245,235,214,.45)', border: '1px solid rgba(245,235,214,.12)' }}>SOON</Box>}
    </Box>
  );
}
