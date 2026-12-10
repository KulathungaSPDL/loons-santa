import { useQuery } from '@tanstack/react-query';
import { Box, Skeleton, Tooltip, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { Crown } from 'lucide-react';
import type { Leaderboard, LeaderboardEntry } from '@loons-santa/shared';
import { FeaturePage, rise, surface } from '@/components/common/FeaturePage';
import { PersonAvatar } from '@/components/common/PersonPicker';
import { api } from '@/services/api';
import { colors, fonts } from '@/theme/tokens';

const MEDAL = [
  { tint: '#E9CF98', base: 'linear-gradient(180deg, #D8AE61, #8A652E)', label: '1st' },
  { tint: '#D7DEE9', base: 'linear-gradient(180deg, #B8C3D4, #6B778B)', label: '2nd' },
  { tint: '#E3A87A', base: 'linear-gradient(180deg, #C9854F, #7A4524)', label: '3rd' },
];

export default function LeaderboardPage() {
  const { data } = useQuery({ queryKey: ['leaderboard'], queryFn: async () => (await api.get<Leaderboard>('/leaderboard')).data, refetchInterval: 60_000 });
  const podium = data?.players.slice(0, 3) ?? [];
  const rest = data?.players.slice(3) ?? [];
  const max = Math.max(1, ...(data?.players ?? []).map((p) => p.points));
  const meAbove = data?.me && data.players.find((p) => p.rank === data.me!.rank - 1);
  const teamMax = Math.max(1, ...(data?.teams ?? []).map((t) => t.average));

  return (
    <FeaturePage overline="Reindeer Stadium · Hall of Champions" title="Leaderboard" description="Every Santa point counts: games, letters, wishes, ornaments and votes. Updated live." tint="#D8AE61" maxWidth={1160}>
      {/* Podium (order 2 · 1 · 3) */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: { xs: 1, md: 2.5 }, alignItems: 'end', maxWidth: 760, mx: 'auto', mb: 4 }}>
        {!data && [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={220 + (i === 1 ? 60 : 0)} sx={{ borderRadius: '20px' }} />)}
        {[1, 0, 2].map((pos) => {
          const p = podium[pos];
          if (!p) return <Box key={pos} />;
          const m = MEDAL[pos];
          const h = [150, 110, 80][pos];
          return (
            <motion.div key={p.id} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 15, delay: 0.15 + [0.3, 0.15, 0.45][pos] }}>
              <Box sx={{ textAlign: 'center' }}>
                <Box sx={{ position: 'relative', display: 'inline-block' }}>
                  {pos === 0 && <Box sx={{ position: 'absolute', top: -26, left: '50%', transform: 'translateX(-50%)', color: colors.goldSoft, filter: 'drop-shadow(0 0 10px rgba(216,174,97,.8))' }} className="ls-float"><Crown size={28} fill={colors.gold} /></Box>}
                  <Box sx={{ display: { xs: 'none', sm: 'block' } }}><PersonAvatar person={p} size={pos === 0 ? 92 : 74} /></Box>
                  <Box sx={{ display: { xs: 'block', sm: 'none' } }}><PersonAvatar person={p} size={pos === 0 ? 62 : 52} /></Box>
                </Box>
                <Typography noWrap sx={{ mt: 1, fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 16, md: 22 }, color: p.me ? colors.goldSoft : colors.white }}>{p.me ? 'You' : p.name}</Typography>
                <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: { xs: 13, md: 15 }, color: m.tint, fontVariantNumeric: 'tabular-nums' }}>{p.points.toLocaleString()} pts</Typography>
                <Box sx={{ mt: 1.5, height: h, borderRadius: '16px 16px 6px 6px', background: m.base, display: 'grid', placeItems: 'start center', pt: 1.5, boxShadow: `0 20px 50px -20px ${m.tint}`, border: '1px solid rgba(255,255,255,.2)' }}>
                  <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 30, md: 42 }, color: 'rgba(255,255,255,.92)', textShadow: '0 2px 8px rgba(0,0,0,.3)' }}>{m.label}</Typography>
                </Box>
              </Box>
            </motion.div>
          );
        })}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1.4fr) minmax(0,1fr)' }, gap: 3, alignItems: 'start' }}>
        <motion.div {...rise(0.3)}>
          <Box sx={{ ...surface, overflow: 'hidden' }}>
            {data?.me && data.me.rank > 3 && (
              <Box sx={{ px: 2.5, py: 2, background: 'linear-gradient(90deg, rgba(216,174,97,.18), rgba(216,174,97,.04))', borderBottom: '1px solid rgba(216,174,97,.2)' }}>
                <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 14.5, color: colors.white }}>You’re #{data.me.rank} with {data.me.points.toLocaleString()} points</Typography>
                {meAbove && <Typography sx={{ fontSize: 13, color: 'rgba(245,235,214,.7)' }}>{(meAbove.points - data.me.points + 1).toLocaleString()} more to overtake {meAbove.name.split(' ')[0]}. A daily spin or quiz could do it!</Typography>}
              </Box>
            )}
            {rest.map((p, i) => <Row key={p.id} p={p} max={max} delay={i * 0.04} />)}
            {data && data.me && data.me.rank > 10 && <Row p={data.me} max={max} delay={0} />}
            {data && rest.length === 0 && <Typography sx={{ p: 3, color: 'text.secondary' }}>Only the podium so far. Go earn some points!</Typography>}
          </Box>
        </motion.div>

        <motion.div {...rise(0.4)}>
          <Box sx={{ ...surface, p: 2.5 }}>
            <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.white }}>Team standings</Typography>
            <Typography sx={{ fontSize: 12.5, color: 'rgba(245,235,214,.55)', mb: 2 }}>Average Santa points per person</Typography>
            <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.75 }}>
              {data?.teams.map((t, i) => (
                <Tooltip key={t.team} placement="left" title={`${t.team}: ${t.average.toLocaleString()} avg · ${t.points.toLocaleString()} total · ${t.people} ${t.people === 1 ? 'person' : 'people'}`}>
                  <Box component="li" tabIndex={0} sx={{ outline: 'none', '&:focus-visible': { boxShadow: `0 0 0 2px ${colors.goldSoft}`, borderRadius: '6px' } }}>
                    <Box sx={{ display: 'flex', gap: 1, alignItems: 'baseline', mb: 0.6 }}>
                      <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 12, color: i === 0 ? colors.goldSoft : 'rgba(245,235,214,.5)', width: 18 }}>{t.rank}</Typography>
                      <Typography noWrap sx={{ flex: 1, fontSize: 13.5, color: colors.snow }}>{t.team}</Typography>
                      <Typography sx={{ fontFamily: fonts.ui, fontWeight: 600, fontSize: 13, color: colors.snow, fontVariantNumeric: 'tabular-nums' }}>{t.average.toLocaleString()}</Typography>
                    </Box>
                    <Box sx={{ ml: '26px', height: 8, borderRadius: '0 4px 4px 0', background: 'rgba(245,235,214,.05)' }}>
                      <motion.div initial={{ width: 0 }} animate={{ width: `${(t.average / teamMax) * 100}%` }} transition={{ duration: 0.9, delay: 0.4 + i * 0.06, ease: [0.22, 1, 0.36, 1] }} style={{ height: '100%', borderRadius: '0 4px 4px 0', background: `linear-gradient(90deg, #B88E44, ${colors.gold})` }} />
                    </Box>
                  </Box>
                </Tooltip>
              ))}
            </Box>
          </Box>
        </motion.div>
      </Box>
    </FeaturePage>
  );
}

function Row({ p, max, delay }: { p: LeaderboardEntry; max: number; delay: number }) {
  return (
    <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.35 + delay }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75, px: 2.5, py: 1.5, borderTop: '1px solid rgba(245,235,214,.05)', background: p.me ? 'rgba(216,174,97,.08)' : 'transparent' }}>
        <Typography sx={{ width: 26, fontFamily: fonts.ui, fontWeight: 700, fontSize: 14, color: 'rgba(245,235,214,.5)', textAlign: 'right' }}>{p.rank}</Typography>
        <PersonAvatar person={p} size={34} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: 600, fontSize: 14.5, color: p.me ? colors.goldSoft : colors.white }}>{p.me ? `${p.name} (you)` : p.name}</Typography>
          <Typography noWrap sx={{ fontSize: 12, color: 'rgba(245,235,214,.5)' }}>{p.team || '—'}</Typography>
        </Box>
        <Box aria-hidden sx={{ width: 90, height: 6, borderRadius: '0 4px 4px 0', background: 'rgba(245,235,214,.05)', display: { xs: 'none', sm: 'block' } }}>
          <Box sx={{ width: `${(p.points / max) * 100}%`, height: '100%', borderRadius: '0 4px 4px 0', background: colors.gold }} />
        </Box>
        <Typography sx={{ width: 64, textAlign: 'right', fontFamily: fonts.ui, fontWeight: 700, fontSize: 14, color: colors.snow, fontVariantNumeric: 'tabular-nums' }}>{p.points.toLocaleString()}</Typography>
      </Box>
    </motion.div>
  );
}
