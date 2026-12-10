import { useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box, Skeleton, Tooltip, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { LogIn, ShieldCheck, Star, Users } from 'lucide-react';
import type { UserSummary } from '@loons-santa/shared';
import { api } from '@/services/api';
import { USERS_KEY } from '@/services/queryKeys';
import { useMe } from '@/hooks/useMe';
import { colors, fonts } from '@/theme/tokens';
import { EmployeesTable } from './EmployeesTable';

const EASE = [0.22, 1, 0.36, 1] as const;
export const panel = { borderRadius: '18px', background: '#111C33', border: '1px solid rgba(245,235,214,.07)' } as const;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

const compact = (n: number) => new Intl.NumberFormat(undefined, { notation: n >= 10_000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n);

/** Admin home. Protected by RequireAuth (Admin+) here and by requireRole() on every API route. */
export default function AdminOverview() {
  const me = useMe();
  const { data: users, isPending, error } = useQuery({
    queryKey: USERS_KEY,
    queryFn: async () => (await api.get<UserSummary[]>('/users')).data,
  });

  const stats = useMemo(() => {
    if (!users) return null;
    const today = new Date().toDateString();
    const points = users.reduce((s, u) => s + u.santaPoints, 0);
    const teams = new Map<string, { points: number; people: number }>();
    for (const u of users) {
      const t = teams.get(u.team || 'No team') ?? { points: 0, people: 0 };
      t.points += u.santaPoints;
      t.people += 1;
      teams.set(u.team || 'No team', t);
    }
    return {
      people: users.length,
      teamCount: teams.size,
      points,
      avg: users.length ? Math.round(points / users.length) : 0,
      today: users.filter((u) => u.lastLoginAt && new Date(u.lastLoginAt).toDateString() === today).length,
      staff: users.filter((u) => u.role !== 'EMPLOYEE').length,
      admins: users.filter((u) => u.role === 'ADMIN' || u.role === 'SUPER_ADMIN').length,
      teams: [...teams.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.points - a.points),
    };
  }, [users]);

  const date = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <Box>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}>
        <Typography sx={{ fontFamily: fonts.ui, fontSize: 12.5, color: 'rgba(245,235,214,.5)' }}>{date}</Typography>
        <Typography component="h1" sx={{ mt: 0.5, fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 32, md: 40 }, lineHeight: 1.1, color: colors.white }}>
          {greeting()}, {me?.name.split(' ')[0]}
        </Typography>
        <Typography sx={{ mt: 0.75, color: 'rgba(245,235,214,.6)', fontSize: 14.5 }}>Here’s how the village is doing. Management tools arrive in Phase 6.</Typography>
      </motion.div>

      {/* KPI row */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' }, gap: { xs: 1.5, md: 2 }, mt: { xs: 3, md: 4 } }}>
        <Kpi i={0} icon={<Users size={17} />} label="Active employees" value={stats && compact(stats.people)} note={stats && `across ${stats.teamCount} teams`} />
        <Kpi i={1} icon={<Star size={17} />} label="Santa points awarded" value={stats && compact(stats.points)} note={stats && `${stats.avg.toLocaleString()} per person on average`} />
        <Kpi i={2} icon={<LogIn size={17} />} label="Signed in today" value={stats && compact(stats.today)} note={stats && `of ${stats.people} employees`} />
        <Kpi i={3} icon={<ShieldCheck size={17} />} label="Staff accounts" value={stats && compact(stats.staff)} note={stats && `${stats.admins} with admin access`} />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 340px' }, gap: { xs: 2, md: 2.5 }, mt: { xs: 2, md: 2.5 }, alignItems: 'start' }}>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.2 }} style={{ minWidth: 0 }}>
          <EmployeesTable users={users} isPending={isPending} error={error} />
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.28 }}>
          <TeamPoints teams={stats?.teams} />
        </motion.div>
      </Box>
    </Box>
  );
}

function Kpi({ icon, label, value, note, i }: { icon: ReactNode; label: string; value: string | null; note: string | null; i: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: EASE, delay: 0.08 + i * 0.06 }}>
      <Box sx={{ ...panel, p: { xs: 2, md: 2.5 }, height: '100%', position: 'relative', overflow: 'hidden', '&::before': { content: '""', position: 'absolute', inset: '0 0 auto 0', height: '1px', background: 'linear-gradient(90deg, transparent, rgba(216,174,97,.5), transparent)' } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'rgba(245,235,214,.65)' }}>
          <Box sx={{ width: 30, height: 30, borderRadius: '9px', display: 'grid', placeItems: 'center', color: colors.gold, background: 'rgba(216,174,97,.12)' }}>{icon}</Box>
          <Typography sx={{ fontSize: 13, fontWeight: 600, fontFamily: fonts.ui, lineHeight: 1.25 }}>{label}</Typography>
        </Box>
        <Typography sx={{ mt: 1.75, fontFamily: fonts.ui, fontWeight: 700, fontSize: { xs: 26, md: 32 }, lineHeight: 1, color: colors.white, fontVariantNumeric: 'tabular-nums' }}>
          {value ?? <Skeleton width={64} />}
        </Typography>
        <Typography sx={{ mt: 1, fontSize: 12.5, color: 'rgba(245,235,214,.5)' }}>{note ?? <Skeleton width={110} />}</Typography>
      </Box>
    </motion.div>
  );
}

/** Single-series horizontal bars: Santa points by team (one hue, no legend; values in text ink). */
function TeamPoints({ teams }: { teams?: { name: string; points: number; people: number }[] }) {
  const max = Math.max(1, ...(teams ?? []).map((t) => t.points));
  return (
    <Box sx={{ ...panel, p: { xs: 2, md: 2.5 } }}>
      <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.white }}>Santa points by team</Typography>
      <Typography sx={{ fontSize: 12.5, color: 'rgba(245,235,214,.5)', mb: 2.5 }}>All-time total, highest first</Typography>
      {!teams && Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={34} />)}
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.75 }}>
        {teams?.map((t, i) => (
          <Tooltip key={t.name} placement="left" title={`${t.name}: ${t.points.toLocaleString()} points · ${t.people} ${t.people === 1 ? 'person' : 'people'}`}>
            <Box component="li" tabIndex={0} sx={{ outline: 'none', borderRadius: '6px', '&:hover .bar, &:focus-visible .bar': { filter: 'brightness(1.15)' }, '&:focus-visible': { boxShadow: `0 0 0 2px ${colors.goldSoft}` } }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 0.75 }}>
                <Typography noWrap sx={{ fontSize: 13, color: colors.snow }}>{t.name}</Typography>
                <Typography sx={{ fontFamily: fonts.ui, fontWeight: 600, fontSize: 13, color: colors.snow, fontVariantNumeric: 'tabular-nums' }}>{t.points.toLocaleString()}</Typography>
              </Box>
              <Box sx={{ height: 10, borderRadius: '0 4px 4px 0', background: 'rgba(245,235,214,.05)' }}>
                <motion.div
                  className="bar"
                  initial={{ width: 0 }}
                  animate={{ width: `${(t.points / max) * 100}%` }}
                  transition={{ duration: 0.9, ease: EASE, delay: 0.35 + i * 0.06 }}
                  style={{ height: '100%', borderRadius: '0 4px 4px 0', background: `linear-gradient(90deg, #B88E44, ${colors.gold})`, transition: 'filter .2s' }}
                />
              </Box>
            </Box>
          </Tooltip>
        ))}
      </Box>
    </Box>
  );
}
