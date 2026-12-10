import { useMemo, useState } from 'react';
import { Alert, Box, Button, ButtonBase, InputAdornment, Skeleton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { Search, UserCog } from 'lucide-react';
import { Link as RouterLink } from 'react-router-dom';
import { ROLES, ROLE_LABELS, type Role, type UserSummary } from '@loons-santa/shared';
import { Bauble } from '@/components/common/Bauble';
import { errorMessage } from '@/services/api';
import { initials } from '@/hooks/useMe';
import { isLight } from '@/utils/color';
import { colors, fonts } from '@/theme/tokens';

// Status-style role badges: label always shown, colour is secondary.
const ROLE_STYLE: Record<Role, { fg: string; bg: string }> = {
  EMPLOYEE: { fg: 'rgba(245,235,214,.75)', bg: 'rgba(245,235,214,.07)' },
  MODERATOR: { fg: '#8FD9BC', bg: 'rgba(95,168,138,.14)' },
  ADMIN: { fg: '#F2A9B1', bg: 'rgba(185,54,67,.18)' },
  SUPER_ADMIN: { fg: colors.goldSoft, bg: 'rgba(216,174,97,.16)' },
};

function lastSeen(iso: string | null) {
  if (!iso) return 'Never';
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today ? `Today, ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

interface Props { users?: UserSummary[]; isPending: boolean; error: unknown }

/** Read-only employee directory (Admin+). Editing tools arrive with the full portal in Phase 6. */
export function EmployeesTable({ users, isPending, error }: Props) {
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<Role | 'ALL'>('ALL');

  const max = Math.max(1, ...(users ?? []).map((u) => u.santaPoints));
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (users ?? []).filter((u) => (role === 'ALL' || u.role === role) && (!q || [u.name, u.email, u.team, u.title].some((f) => f.toLowerCase().includes(q))));
  }, [users, query, role]);

  return (
    <Box id="employees" sx={{ borderRadius: '18px', background: '#111C33', border: '1px solid rgba(245,235,214,.07)', overflow: 'hidden', scrollMarginTop: 24 }}>
      <Box sx={{ p: { xs: 2, md: 2.5 }, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
        <Box sx={{ mr: 'auto' }}>
          <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.white }}>Employees</Typography>
          <Typography sx={{ fontSize: 12.5, color: 'rgba(245,235,214,.5)' }}>{users ? `${rows.length} of ${users.length} shown` : 'Loading…'}</Typography>
        </Box>
        <Button component={RouterLink} to="/admin/employees" variant="ghost" size="small" startIcon={<UserCog size={15} />} sx={{ minHeight: 36 }}>Manage team</Button>
        <TextField
          size="small" placeholder="Search name, email, team" value={query} onChange={(e) => setQuery(e.target.value)}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search size={15} color="rgba(245,235,214,.5)" /></InputAdornment> }, htmlInput: { 'aria-label': 'Search employees' } }}
          sx={{ width: { xs: '100%', sm: 260 }, '& .MuiOutlinedInput-root': { borderRadius: '12px', fontSize: 13.5 } }}
        />
      </Box>

      <Box role="radiogroup" aria-label="Filter by role" sx={{ px: { xs: 2, md: 2.5 }, pb: 2, display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
        {(['ALL', ...ROLES] as const).map((r) => {
          const active = role === r;
          return (
            <ButtonBase
              key={r} role="radio" aria-checked={active} onClick={() => setRole(r)}
              sx={{ px: 1.5, height: 30, borderRadius: 999, fontFamily: fonts.ui, fontSize: 12.5, fontWeight: 600, transition: 'all .2s', color: active ? colors.night : 'rgba(245,235,214,.7)', background: active ? colors.gold : 'rgba(245,235,214,.05)', border: `1px solid ${active ? colors.gold : 'rgba(245,235,214,.08)'}`, '&:hover': { color: active ? colors.night : colors.white } }}
            >
              {r === 'ALL' ? 'All roles' : ROLE_LABELS[r]}
            </ButtonBase>
          );
        })}
      </Box>

      {!!error && <Alert severity="error" sx={{ mx: 2.5, mb: 2 }}>{errorMessage(error)}</Alert>}

      <TableContainer>
        <Table size="small" sx={{ '& td, & th': { px: { xs: 1.5, md: 2.5 } } }}>
          <TableHead>
            <TableRow sx={{ background: 'rgba(245,235,214,.025)' }}>
              <TableCell>Name</TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>Team</TableCell>
              <TableCell>Role</TableCell>
              <TableCell sx={{ width: { md: 200 } }}>Santa points</TableCell>
              <TableCell sx={{ display: { xs: 'none', xl: 'table-cell' } }}>Last sign-in</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isPending && Array.from({ length: 5 }, (_, i) => (
              <TableRow key={i}><TableCell colSpan={5}><Skeleton height={36} /></TableCell></TableRow>
            ))}
            {rows.map((u) => (
              <TableRow key={u.id} sx={{ transition: 'background .2s', '&:hover': { background: 'rgba(216,174,97,.04)' }, '& td': { py: 1.4 } }}>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                    <Bauble color={u.avatarColor} size={30}>
                      <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 9.5, color: isLight(u.avatarColor) ? colors.night : colors.white }}>{initials(u.name)}</Typography>
                    </Bauble>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 600, color: colors.white }}>{u.name}</Typography>
                      <Typography noWrap sx={{ fontSize: 12, color: 'rgba(245,235,214,.5)' }}>{u.email}</Typography>
                    </Box>
                  </Box>
                </TableCell>
                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, fontSize: 13, color: 'rgba(245,235,214,.8)' }}>{u.team || '—'}</TableCell>
                <TableCell>
                  <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1, py: 0.35, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 600, fontSize: 11.5, whiteSpace: 'nowrap', color: ROLE_STYLE[u.role].fg, background: ROLE_STYLE[u.role].bg }}>
                    <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} />
                    {ROLE_LABELS[u.role]}
                  </Box>
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                    <Typography sx={{ fontFamily: fonts.ui, fontWeight: 600, fontSize: 13, color: colors.snow, fontVariantNumeric: 'tabular-nums', minWidth: 40 }}>{u.santaPoints.toLocaleString()}</Typography>
                    <Box aria-hidden sx={{ flex: 1, height: 6, borderRadius: '0 4px 4px 0', background: 'rgba(245,235,214,.05)', display: { xs: 'none', sm: 'block' } }}>
                      <Box sx={{ width: `${(u.santaPoints / max) * 100}%`, height: '100%', borderRadius: '0 4px 4px 0', background: `linear-gradient(90deg, #B88E44, ${colors.gold})` }} />
                    </Box>
                  </Box>
                </TableCell>
                <TableCell sx={{ display: { xs: 'none', xl: 'table-cell' }, fontSize: 12.5, color: 'rgba(245,235,214,.6)', whiteSpace: 'nowrap' }}>{lastSeen(u.lastLoginAt)}</TableCell>
              </TableRow>
            ))}
            {users && rows.length === 0 && (
              <TableRow><TableCell colSpan={5} sx={{ py: 5, textAlign: 'center', color: 'rgba(245,235,214,.5)' }}>No one matches that search.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
