import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box, ButtonBase, InputBase, Skeleton, Tooltip, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Crown, Gamepad2, Search, Trophy, Users } from 'lucide-react';
import type { GameBoard, Leaderboard, LeaderboardEntry, TeamStanding } from '@loons-santa/shared';
import { FeaturePage, rise, surface } from '@/components/common/FeaturePage';
import { PersonAvatar } from '@/components/common/PersonPicker';
import { api } from '@/services/api';
import { colors, fonts } from '@/theme/tokens';
import { championLine, cheerFor, myPep } from './cheers';

const MEDAL = [
  { tint: '#E9CF98', base: 'linear-gradient(180deg, #D8AE61, #8A652E)', label: '1st', emoji: '🥇' },
  { tint: '#D7DEE9', base: 'linear-gradient(180deg, #B8C3D4, #6B778B)', label: '2nd', emoji: '🥈' },
  { tint: '#E3A87A', base: 'linear-gradient(180deg, #C9854F, #7A4524)', label: '3rd', emoji: '🥉' },
];
const KIND = {
  daily: { label: 'Daily', color: '#D8AE61', glow: 'rgba(216,174,97,.28)' },
  arcade: { label: 'Arcade', color: '#3FAE7A', glow: 'rgba(63,174,122,.25)' },
  live: { label: 'Live', color: '#E5677A', glow: 'rgba(229,103,122,.25)' },
} as const;

type View = 'overall' | 'games';

export default function LeaderboardPage() {
  const { data } = useQuery({ queryKey: ['leaderboard'], queryFn: async () => (await api.get<Leaderboard>('/leaderboard')).data, refetchInterval: 60_000 });
  const [view, setView] = useState<View>('overall');
  const players = data?.players ?? [];
  const podium = players.slice(0, 3);

  return (
    <FeaturePage overline="Reindeer Stadium · Hall of Champions" title="Leaderboard" description="Every Santa point counts: games, letters, wishes, ornaments and votes. Updated live." tint="#D8AE61" maxWidth={1160}>
      <Podium podium={podium} list={players} loading={!data} />

      {data?.me && <MyCard me={data.me} list={players} />}

      {/* Overall | By game */}
      <Box role="tablist" aria-label="Leaderboard view" sx={{ display: 'flex', justifyContent: 'center', mb: 3 }}>
        <Box sx={{ display: 'inline-flex', p: 0.5, gap: 0.5, borderRadius: 999, background: 'rgba(6,12,30,.55)', border: '1px solid rgba(216,174,97,.18)' }}>
          {([['overall', 'Overall', <Users key="u" size={16} />, players.length], ['games', 'By game', <Gamepad2 key="g" size={16} />, data?.games.length ?? 0]] as const).map(([key, label, icon, n]) => (
            <ButtonBase key={key} role="tab" aria-selected={view === key} onClick={() => setView(key)}
              sx={{ position: 'relative', gap: 1, px: { xs: 2, md: 2.75 }, height: 42, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 700, fontSize: 14, color: view === key ? colors.night : 'rgba(245,235,214,.8)', zIndex: 0 }}>
              {view === key && <motion.span layoutId="lb-tab" transition={{ type: 'spring', stiffness: 400, damping: 32 }} style={{ position: 'absolute', inset: 0, borderRadius: 999, background: `linear-gradient(180deg, ${colors.goldSoft}, ${colors.gold})`, zIndex: -1 }} />}
              {icon}{label}
              <Box component="span" sx={{ px: 0.9, py: 0.1, borderRadius: 999, fontSize: 11.5, background: view === key ? 'rgba(16,27,53,.15)' : 'rgba(245,235,214,.1)' }}>{n}</Box>
            </ButtonBase>
          ))}
        </Box>
      </Box>

      <AnimatePresence mode="wait">
        {view === 'overall' ? (
          <motion.div key="overall" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1.5fr) minmax(0,1fr)' }, gap: 3, alignItems: 'start' }}>
              <FullList list={players} loading={!data} />
              <Teams teams={data?.teams ?? []} />
            </Box>
          </motion.div>
        ) : (
          <motion.div key="games" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
            <GameBoards games={data?.games ?? []} />
          </motion.div>
        )}
      </AnimatePresence>
    </FeaturePage>
  );
}

// ——— Podium ———

function Podium({ podium, list, loading }: { podium: LeaderboardEntry[]; list: LeaderboardEntry[]; loading: boolean }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: { xs: 1, md: 2.5 }, alignItems: 'end', maxWidth: 820, mx: 'auto', mb: 4 }}>
      {loading && [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={220 + (i === 1 ? 60 : 0)} sx={{ borderRadius: '20px' }} />)}
      {!loading && [1, 0, 2].map((pos) => {
        const p = podium[pos];
        if (!p) return <Box key={pos} />;
        const m = MEDAL[pos];
        const h = [150, 110, 84][pos];
        return (
          <motion.div key={p.id} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 15, delay: 0.15 + [0.3, 0.15, 0.45][pos] }}>
            <Box sx={{ textAlign: 'center' }}>
              <Box sx={{ position: 'relative', display: 'inline-block' }}>
                {pos === 0 && <Box sx={{ position: 'absolute', top: -26, left: '50%', transform: 'translateX(-50%)', color: colors.goldSoft, filter: 'drop-shadow(0 0 10px rgba(216,174,97,.8))' }} className="ls-float"><Crown size={28} fill={colors.gold} /></Box>}
                <Box sx={{ display: { xs: 'none', sm: 'block' } }}><PersonAvatar person={p} size={pos === 0 ? 92 : 74} /></Box>
                <Box sx={{ display: { xs: 'block', sm: 'none' } }}><PersonAvatar person={p} size={pos === 0 ? 62 : 52} /></Box>
                <Box sx={{ position: 'absolute', right: -6, bottom: -4, fontSize: { xs: 20, md: 26 }, lineHeight: 1 }}>{m.emoji}</Box>
              </Box>
              <Typography noWrap sx={{ mt: 1, fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 16, md: 22 }, color: p.me ? colors.goldSoft : colors.white }}>{p.me ? 'You' : p.name}</Typography>
              <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800, fontSize: { xs: 14, md: 17 }, color: m.tint, fontVariantNumeric: 'tabular-nums' }}>{p.points.toLocaleString()} pts</Typography>
              <Typography sx={{ display: { xs: 'none', sm: '-webkit-box' }, mt: 0.5, px: 1, minHeight: 36, fontSize: 12.5, lineHeight: 1.4, color: 'rgba(245,235,214,.7)', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{cheerFor(p, list)}</Typography>
              <Box sx={{ mt: 1.25, height: h, borderRadius: '16px 16px 6px 6px', background: m.base, display: 'grid', placeItems: 'start center', pt: 1.5, boxShadow: `0 20px 50px -20px ${m.tint}`, border: '1px solid rgba(255,255,255,.2)' }}>
                <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 30, md: 42 }, color: 'rgba(255,255,255,.92)', textShadow: '0 2px 8px rgba(0,0,0,.3)' }}>{m.label}</Typography>
              </Box>
            </Box>
          </motion.div>
        );
      })}
    </Box>
  );
}

// ——— My spot ———

function MyCard({ me, list }: { me: LeaderboardEntry; list: LeaderboardEntry[] }) {
  const pep = myPep(me, list);
  return (
    <motion.div {...rise(0.25)}>
      <Box sx={{ ...surface, maxWidth: 820, mx: 'auto', mb: 3, p: { xs: 2, md: 2.5 }, display: 'flex', alignItems: 'center', gap: 2, background: 'linear-gradient(100deg, rgba(216,174,97,.2), rgba(23,35,62,.7) 60%)', border: '1px solid rgba(216,174,97,.35)' }}>
        <Box sx={{ position: 'relative', flexShrink: 0 }}>
          <PersonAvatar person={me} size={52} />
          <Box sx={{ position: 'absolute', right: -8, bottom: -6, px: 0.75, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 800, fontSize: 12, color: colors.night, background: colors.goldSoft }}>#{me.rank}</Box>
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800, fontSize: { xs: 15, md: 17 }, color: colors.white }}>{pep.title}</Typography>
          <Typography sx={{ fontSize: 13.5, color: 'rgba(245,235,214,.78)' }}>{pep.text}</Typography>
          <Box sx={{ mt: 1, height: 8, borderRadius: 99, background: 'rgba(245,235,214,.08)', overflow: 'hidden' }} aria-hidden>
            <motion.div initial={{ width: 0 }} animate={{ width: `${pep.progress * 100}%` }} transition={{ duration: 1, delay: 0.5, ease: [0.22, 1, 0.36, 1] }} style={{ height: '100%', borderRadius: 99, background: `linear-gradient(90deg, #B88E44, ${colors.goldSoft})` }} />
          </Box>
        </Box>
      </Box>
    </motion.div>
  );
}

// ——— Everyone ———

function FullList({ list, loading }: { list: LeaderboardEntry[]; loading: boolean }) {
  const [q, setQ] = useState('');
  // Below the podium: everyone from 4th place down. A search looks through everyone.
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? list.filter((p) => p.name.toLowerCase().includes(s) || p.team.toLowerCase().includes(s)) : list.slice(3);
  }, [q, list]);
  const max = Math.max(1, ...list.map((p) => p.points));
  return (
    <Box sx={{ ...surface, overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2.5, py: 1.75, borderBottom: '1px solid rgba(245,235,214,.06)' }}>
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.white }}>Everyone in the race</Typography>
          <Typography sx={{ fontSize: 12.5, color: 'rgba(245,235,214,.55)' }}>{list.length} {list.length === 1 ? 'person' : 'people'} · total Santa points</Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, px: 1.25, height: 36, width: { xs: 140, sm: 200 }, borderRadius: 999, background: 'rgba(6,12,30,.5)', border: '1px solid rgba(245,235,214,.1)' }}>
          <Search size={15} color="rgba(245,235,214,.6)" />
          <InputBase value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a colleague" inputProps={{ 'aria-label': 'Find a colleague' }} sx={{ flex: 1, fontSize: 13.5, color: colors.snow }} />
        </Box>
      </Box>
      {loading && [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} variant="rectangular" height={64} sx={{ mx: 2.5, my: 1, borderRadius: '12px' }} />)}
      {shown.map((p, i) => <Row key={p.id} p={p} max={max} cheer={cheerFor(p, list)} delay={Math.min(i, 14) * 0.03} />)}
      {!loading && shown.length === 0 && (
        <Typography sx={{ p: 3, textAlign: 'center', color: 'rgba(245,235,214,.6)' }}>{q ? `No elf called “${q}” here 🧝` : 'Only the podium so far. Go earn some points! 🎮'}</Typography>
      )}
    </Box>
  );
}

function Row({ p, max, cheer, delay }: { p: LeaderboardEntry; max: number; cheer: string; delay: number }) {
  const medal = p.rank <= 3 ? MEDAL[p.rank - 1] : null;
  return (
    <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + delay }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.25, sm: 1.75 }, px: { xs: 1.5, sm: 2.5 }, py: 1.4, borderTop: '1px solid rgba(245,235,214,.05)', background: p.me ? 'linear-gradient(90deg, rgba(216,174,97,.16), rgba(216,174,97,.03))' : 'transparent', boxShadow: p.me ? `inset 3px 0 0 ${colors.gold}` : 'none', transition: 'background .2s', '&:hover': { background: p.me ? undefined : 'rgba(245,235,214,.035)' } }}>
        <Box sx={{ width: 34, height: 34, flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '10px', fontFamily: fonts.ui, fontWeight: 800, fontSize: medal ? 18 : 13.5, color: 'rgba(245,235,214,.75)', background: 'rgba(245,235,214,.06)' }}>{medal ? medal.emoji : p.rank}</Box>
        <PersonAvatar person={p} size={36} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontWeight: 700, fontSize: 14.5, color: p.me ? colors.goldSoft : colors.white }}>{p.me ? `${p.name} (you)` : p.name}</Typography>
            <Typography noWrap sx={{ display: { xs: 'none', sm: 'block' }, fontSize: 12, color: 'rgba(245,235,214,.45)' }}>{p.team || 'No team'}</Typography>
          </Box>
          <Typography sx={{ fontSize: 12.5, lineHeight: 1.35, color: 'rgba(245,235,214,.62)', display: '-webkit-box', WebkitLineClamp: { xs: 2, sm: 1 }, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{cheer}</Typography>
        </Box>
        <Box aria-hidden sx={{ width: 90, height: 6, borderRadius: 99, background: 'rgba(245,235,214,.06)', display: { xs: 'none', md: 'block' }, overflow: 'hidden' }}>
          <Box sx={{ width: `${Math.max(2, (p.points / max) * 100)}%`, height: '100%', borderRadius: 99, background: `linear-gradient(90deg, #B88E44, ${colors.gold})` }} />
        </Box>
        <Box sx={{ textAlign: 'right', minWidth: 62 }}>
          <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800, fontSize: 15.5, lineHeight: 1.1, color: colors.snow, fontVariantNumeric: 'tabular-nums' }}>{p.points.toLocaleString()}</Typography>
          <Typography sx={{ fontSize: 10.5, letterSpacing: '.12em', color: 'rgba(245,235,214,.45)' }}>PTS</Typography>
        </Box>
      </Box>
    </motion.div>
  );
}

// ——— Teams ———

function Teams({ teams }: { teams: TeamStanding[] }) {
  const teamMax = Math.max(1, ...teams.map((t) => t.average));
  return (
    <motion.div {...rise(0.3)}>
      <Box sx={{ ...surface, p: 2.5, position: { md: 'sticky' }, top: { md: 96 } }}>
        <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.white }}>Team standings</Typography>
        <Typography sx={{ fontSize: 12.5, color: 'rgba(245,235,214,.55)', mb: 2 }}>Average Santa points per person, so small teams can win too</Typography>
        <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.75 }}>
          {teams.map((t, i) => (
            <Tooltip key={t.team} placement="left" title={`${t.team}: ${t.average.toLocaleString()} avg · ${t.points.toLocaleString()} total · ${t.people} ${t.people === 1 ? 'person' : 'people'}`}>
              <Box component="li" tabIndex={0} sx={{ outline: 'none', '&:focus-visible': { boxShadow: `0 0 0 2px ${colors.goldSoft}`, borderRadius: '6px' } }}>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'baseline', mb: 0.6 }}>
                  <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 12, color: i === 0 ? colors.goldSoft : 'rgba(245,235,214,.5)', width: 18 }}>{i < 3 ? MEDAL[i].emoji : t.rank}</Typography>
                  <Typography noWrap sx={{ flex: 1, fontSize: 13.5, color: colors.snow }}>{t.team}</Typography>
                  <Typography sx={{ fontSize: 11.5, color: 'rgba(245,235,214,.45)' }}>{t.people} {t.people === 1 ? 'person' : 'people'}</Typography>
                  <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 13, color: colors.snow, fontVariantNumeric: 'tabular-nums', minWidth: 44, textAlign: 'right' }}>{t.average.toLocaleString()}</Typography>
                </Box>
                <Box sx={{ ml: '26px', height: 8, borderRadius: 99, background: 'rgba(245,235,214,.05)', overflow: 'hidden' }}>
                  <motion.div initial={{ width: 0 }} animate={{ width: `${(t.average / teamMax) * 100}%` }} transition={{ duration: 0.9, delay: 0.4 + i * 0.06, ease: [0.22, 1, 0.36, 1] }} style={{ height: '100%', borderRadius: 99, background: `linear-gradient(90deg, #B88E44, ${colors.gold})` }} />
                </Box>
              </Box>
            </Tooltip>
          ))}
        </Box>
      </Box>
    </motion.div>
  );
}

// ——— By game ———

function GameBoards({ games }: { games: GameBoard[] }) {
  const [kind, setKind] = useState<'all' | GameBoard['kind']>('all');
  const list = games
    .filter((g) => kind === 'all' || g.kind === kind)
    .sort((a, b) => Number(b.playerCount > 0) - Number(a.playerCount > 0) || b.totalPoints - a.totalPoints);
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1, mb: 2.5, flexWrap: 'wrap' }}>
        {(['all', 'daily', 'arcade', 'live'] as const).map((k) => (
          <ButtonBase key={k} onClick={() => setKind(k)} aria-pressed={kind === k}
            sx={{ px: 1.75, height: 34, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 700, fontSize: 13, color: kind === k ? colors.night : 'rgba(245,235,214,.8)', background: kind === k ? (k === 'all' ? colors.goldSoft : KIND[k].color) : 'rgba(6,12,30,.5)', border: `1px solid ${k === 'all' ? 'rgba(216,174,97,.3)' : KIND[k].color + '66'}` }}>
            {k === 'all' ? 'All games' : `${KIND[k].label} games`}
          </ButtonBase>
        ))}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2, minmax(0,1fr))', lg: 'repeat(3, minmax(0,1fr))' }, gap: 2.25 }}>
        {list.map((g, i) => <GameCard key={g.key} g={g} delay={Math.min(i, 9) * 0.05} />)}
      </Box>
    </Box>
  );
}

function GameCard({ g, delay }: { g: GameBoard; delay: number }) {
  const k = KIND[g.kind];
  const champ = g.players[0];
  const meShown = g.players.some((p) => p.me);
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.4 }} style={{ height: '100%' }}>
      <Box sx={{ ...surface, height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', transition: 'transform .2s, box-shadow .2s', '&:hover': { transform: 'translateY(-3px)', boxShadow: `0 26px 60px -30px ${k.glow}` } }}>
        {/* Header */}
        <Box sx={{ position: 'relative', px: 2.25, pt: 2, pb: 1.75, background: `radial-gradient(120% 140% at 0% 0%, ${k.glow}, transparent 60%)` }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ width: 48, height: 48, flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '14px', fontSize: 26, background: 'rgba(6,12,30,.55)', border: `1px solid ${k.color}55` }}>{g.emoji}</Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 19, color: colors.white }}>{g.title}</Typography>
              <Typography sx={{ fontSize: 12, color: 'rgba(245,235,214,.6)' }}>
                <Box component="span" sx={{ color: k.color, fontWeight: 700 }}>{k.label}</Box> · {g.playerCount} {g.playerCount === 1 ? 'player' : 'players'} · {g.totalPoints.toLocaleString()} pts won
              </Typography>
            </Box>
          </Box>
          {champ && (
            <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'center', gap: 1, px: 1.25, py: 0.75, borderRadius: '12px', background: 'rgba(216,174,97,.12)', border: '1px solid rgba(216,174,97,.25)' }}>
              <Trophy size={15} color={colors.goldSoft} />
              <Typography noWrap sx={{ fontSize: 12.5, color: colors.goldSoft }}><b>{champ.me ? 'You' : champ.name.split(' ')[0]}</b> · {championLine(g)}</Typography>
            </Box>
          )}
        </Box>

        {/* Top 5 */}
        <Box sx={{ flex: 1, px: 1, pb: 1 }}>
          {g.players.length === 0 && (
            <Box sx={{ py: 3.5, textAlign: 'center' }}>
              <Typography sx={{ fontSize: 30 }}>🏆</Typography>
              <Typography sx={{ fontSize: 13.5, color: 'rgba(245,235,214,.65)' }}>No champion yet. The crown is up for grabs!</Typography>
            </Box>
          )}
          {g.players.map((p) => <GameRow key={p.id} p={p} />)}
        </Box>

        {/* Me */}
        <Box sx={{ px: 2.25, py: 1.25, borderTop: '1px solid rgba(245,235,214,.06)', background: 'rgba(6,12,30,.35)' }}>
          <Typography sx={{ fontSize: 12.5, color: g.me ? colors.goldSoft : 'rgba(245,235,214,.55)' }}>
            {g.me ? (meShown ? `You’re #${g.me.rank} here with ${g.me.points.toLocaleString()} pts. Defend it! 🛡️` : `You: #${g.me.rank} · ${g.me.points.toLocaleString()} pts in ${g.me.plays} ${g.me.plays === 1 ? 'game' : 'games'}`) : 'You haven’t scored here yet. Your trophy is waiting! ✨'}
          </Typography>
        </Box>
      </Box>
    </motion.div>
  );
}

function GameRow({ p }: { p: GameBoard['players'][number] }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 1.25, py: 0.9, borderRadius: '12px', background: p.me ? 'rgba(216,174,97,.12)' : 'transparent' }}>
      <Box sx={{ width: 26, textAlign: 'center', fontFamily: fonts.ui, fontWeight: 800, fontSize: p.rank <= 3 ? 17 : 13, color: 'rgba(245,235,214,.6)' }}>{p.rank <= 3 ? MEDAL[p.rank - 1].emoji : p.rank}</Box>
      <PersonAvatar person={p} size={28} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontWeight: 600, fontSize: 13.5, color: p.me ? colors.goldSoft : colors.white }}>{p.me ? 'You' : p.name}</Typography>
        <Typography sx={{ fontSize: 11.5, color: 'rgba(245,235,214,.45)' }}>{p.plays} {p.plays === 1 ? 'game' : 'games'}</Typography>
      </Box>
      <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800, fontSize: 14, color: colors.snow, fontVariantNumeric: 'tabular-nums' }}>{p.points.toLocaleString()}</Typography>
    </Box>
  );
}
