import { useEffect } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Box, Button, ButtonBase, CircularProgress, Tooltip, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, BellRing, Bot, Copy, Crown, LogOut, Play, Shuffle, X } from 'lucide-react';
import { LIVE_MAX_BOTS, LIVE_REACTIONS, LIVE_TEAMS, type LivePlayer, type LiveState } from '@loons-santa/shared';
import { Snowfall } from '@/components/animations/Snowfall';
import { PersonAvatar } from '@/components/common/PersonPicker';
import { useMe } from '@/hooks/useMe';
import { useToast } from '@/context/ToastProvider';
import { ME_KEY } from '@/services/queryKeys';
import { colors, fonts } from '@/theme/tokens';
import { useLiveRoom, type FloatingReaction } from './useLiveRoom';
import { TriviaView } from './TriviaView';
import { TugView } from './TugView';
import { SnowRules, SnowView } from './SnowView';
import { QuestRules, QuestView } from './QuestView';
import { ImposterRules, ImposterView } from './ImposterView';
import { SaboteurView } from './SaboteurView';
import { SabRules } from './saboteur/Meeting';
import { KartRules, KartView } from './KartView';
import { LiveOffline, LiveWaking } from './LiveOffline';
import { LIVE_GAMES_ENABLED } from '@/services/realtime';

export default function LiveRoomRoute() {
  return LIVE_GAMES_ENABLED ? <LiveRoomPage /> : <LiveOffline />;
}

function LiveRoomPage() {
  const { code = '' } = useParams();
  const room = useLiveRoom(code.toUpperCase());
  const { state, error, closed } = room;
  const me = useMe()!;
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const isHost = state?.hostId === me.id;

  // Refresh the points chip once a finished game has paid out.
  const paid = state && state.phase === 'final' && state.pointsAwarded;
  useEffect(() => { if (paid) queryClient.invalidateQueries({ queryKey: ME_KEY }); }, [paid, queryClient]);

  const run = (event: string, extra?: object, done?: string) => room.act(event, extra).then(() => done && toast({ tone: 'success', title: done })).catch((e) => toast({ tone: 'error', title: e.message }));

  return (
    <Box component="main" sx={{ position: 'relative', minHeight: '100svh', overflow: 'hidden', background: `radial-gradient(70% 50% at 50% 0%, ${state?.game === 'tug' ? '#C46A2F55' : state?.game === 'snow' ? '#3A7BC855' : state?.game === 'quest' ? '#7C3AED66' : state?.game === 'imposter' ? '#B9364366' : state?.game === 'saboteur' ? '#8E253266' : state?.game === 'kart' ? '#E0782F55' : '#5B3FA055'}, transparent 70%), linear-gradient(180deg, ${colors.nightDeep}, ${colors.night} 60%, #0F1F33)` }}>
      <Snowfall density={0.25} zIndex={0} />
      <Reactions items={room.reactions} />
      <Box sx={{ position: 'relative', zIndex: 1, maxWidth: 1240, mx: 'auto', px: { xs: 1.5, md: 4 }, pt: { xs: 10, md: 12 }, pb: { xs: 22, md: 14 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2, flexWrap: 'wrap' }}>
          <Button component={RouterLink} to="/village/games/live" variant="ghost" size="small" startIcon={<ArrowLeft size={16} />} sx={{ minHeight: 38 }}>Live games</Button>
          {state && <CodeBadge code={state.code} />}
          {state && <Typography sx={{ fontFamily: fonts.ui, fontSize: 13, color: 'rgba(245,235,214,.6)' }}>{state.players.filter((p) => p.connected).length} playing</Typography>}
          <Box sx={{ ml: 'auto', display: 'flex', gap: 1 }}>
            {isHost && state && !state.invited && <Button size="small" variant="ghost" startIcon={<BellRing size={15} />} onClick={() => run('live:invite', undefined, 'Everyone has been invited!')} sx={{ minHeight: 38 }}>Invite everyone</Button>}
            {isHost && state && state.phase !== 'lobby' && state.phase !== 'final' && (state.game !== 'quest' || state.phase === 'playing') && <Button size="small" variant="ghost" onClick={() => { if (state.game !== 'quest' || window.confirm('End the quest now for every team?')) run('live:skip'); }} sx={{ minHeight: 38 }}>{state.game === 'quest' ? 'End quest' : 'Skip ahead'}</Button>}
            {isHost ? (
              <Tooltip title="Close the room for everyone"><Button size="small" variant="ghost" startIcon={<X size={15} />} onClick={() => run('live:end').then(() => navigate('/village/games/live'))} sx={{ minHeight: 38 }}>Close room</Button></Tooltip>
            ) : (
              <Button size="small" variant="ghost" startIcon={<LogOut size={15} />} onClick={() => run('live:leave').then(() => navigate('/village/games/live'))} sx={{ minHeight: 38 }}>Leave</Button>
            )}
          </Box>
        </Box>

        {closed || error ? (
          <Box sx={{ textAlign: 'center', py: 10 }}>
            <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 36, color: colors.white }}>{closed ? 'Room closed' : 'Can’t join this room'}</Typography>
            <Typography sx={{ mt: 1, color: 'rgba(245,235,214,.7)' }}>{closed ?? error}</Typography>
            <Button component={RouterLink} to="/village/games/live" variant="gold" sx={{ mt: 3 }}>Back to live games</Button>
          </Box>
        ) : !state ? (
          room.connected ? <Box sx={{ display: 'grid', placeItems: 'center', py: 14 }}><CircularProgress /></Box> : <LiveWaking />
        ) : state.phase === 'lobby' ? (
          <Lobby state={state} meId={me.id} isHost={isHost} onTeam={(team) => run('live:team', { team })} onShuffle={() => run('live:shuffle')} onStart={() => run('live:start')} onBots={(count) => run('live:bots', { count })} onRemoveBots={() => run('live:removeBots')} />
        ) : state.game === 'kart' ? (
          <KartView state={state} meId={me.id} isHost={isHost} onAgain={() => run('live:again')} />
        ) : state.game === 'saboteur' ? (
          <SaboteurView state={state} me={room.sabMe} meId={me.id} isHost={isHost} act={room.act} onAgain={() => run('live:again')} />
        ) : state.game === 'imposter' ? (
          <ImposterView state={state} secret={room.secret} meId={me.id} isHost={isHost} act={room.act} onAgain={() => run('live:again')} />
        ) : state.game === 'quest' ? (
          <QuestView state={state} board={room.board} meId={me.id} isHost={isHost} act={room.act} onAgain={() => run('live:again')} />
        ) : state.game === 'snow' ? (
          <SnowView state={state} meId={me.id} isHost={isHost} onAgain={() => run('live:again')} />
        ) : state.game === 'trivia' ? (
          <TriviaView state={state} result={room.result} meId={me.id} isHost={isHost} act={room.act} onAgain={() => run('live:again')} />
        ) : (
          <TugView state={state} tick={room.tick} meId={me.id} isHost={isHost} pull={room.pull} onAgain={() => run('live:again')} />
        )}
      </Box>

      {state && !closed && <ReactionBar onReact={room.react} hideOnPhones={(state.game === 'snow' && (state.phase === 'playing' || state.phase === 'countdown')) || (state.game === 'kart' && (state.phase === 'racing' || state.phase === 'countdown')) || (state.game === 'saboteur' && (state.phase === 'play' || state.phase === 'roles'))} />}
    </Box>
  );
}

function CodeBadge({ code }: { code: string }) {
  const toast = useToast();
  const link = `${window.location.origin}/village/games/live/${code}`;
  return (
    <Tooltip title="Copy invite link">
      <ButtonBase onClick={() => navigator.clipboard.writeText(link).then(() => toast({ tone: 'success', title: 'Invite link copied' }))}
        sx={{ gap: 1, px: 1.5, height: 38, borderRadius: 999, background: colors.gold, color: colors.night, fontFamily: fonts.ui, fontWeight: 800, letterSpacing: '.24em', fontSize: 16 }}>
        {code}<Copy size={14} />
      </ButtonBase>
    </Tooltip>
  );
}

// ——— Lobby ———

function Lobby({ state, meId, isHost, onTeam, onShuffle, onStart, onBots, onRemoveBots }: { state: LiveState; meId: string; isHost: boolean; onTeam: (t: number) => void; onShuffle: () => void; onStart: () => void; onBots: (count: number) => void; onRemoveBots: () => void }) {
  const title = state.game === 'trivia' ? 'Christmas Trivia Live' : state.game === 'snow' ? 'Snowball Showdown' : state.game === 'quest' ? 'Aurora Vault Quest' : state.game === 'imposter' ? 'Imposter Elf' : state.game === 'saboteur' ? 'Workshop Saboteur' : state.game === 'kart' ? 'Elf Kart Rally' : 'Reindeer Tug of War';
  const players = state.players.filter((p) => p.connected);
  const botCount = players.filter((p) => p.bot).length;
  const humans = players.length - botCount;
  return (
    <Box>
      <Box sx={{ textAlign: 'center', mb: { xs: 3, md: 4 } }}>
        <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.28em', color: colors.gold }}>{state.game === 'kart' ? 'KART RACE · EVERYONE FOR THEMSELVES' : state.game === 'saboteur' ? 'SOCIAL DEDUCTION · 4+ PLAYERS' : state.game === 'imposter' ? 'SOCIAL DEDUCTION · 3+ PLAYERS' : state.mode === 'teams' ? 'TEAM GAME' : 'EVERYONE FOR THEMSELVES'}</Typography>
        <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 36, md: 54 }, color: colors.white, lineHeight: 1.05 }}>{title}</Typography>
        <Box sx={{ mt: 2, display: 'inline-flex', flexDirection: 'column', alignItems: 'center', px: 4, py: 2, borderRadius: '24px', background: 'rgba(6,12,30,.55)', border: '1px solid rgba(216,174,97,.35)' }}>
          <Typography sx={{ fontSize: 13, color: 'rgba(245,235,214,.7)' }}>Join at <b>Games → Play live</b> with code</Typography>
          <Typography sx={{ fontFamily: fonts.ui, fontWeight: 900, fontSize: { xs: 48, md: 72 }, letterSpacing: '.2em', lineHeight: 1.1, background: `linear-gradient(180deg, #FFF3D6, ${colors.gold})`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', pl: '.2em' }}>{state.code}</Typography>
        </Box>
      </Box>

      {state.mode === 'teams' ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: `repeat(${Math.min(state.teamCount, 2)}, minmax(0,1fr))`, lg: `repeat(${state.teamCount}, minmax(0,1fr))` }, gap: 2 }}>
          {Array.from({ length: state.teamCount }, (_, t) => {
            const team = LIVE_TEAMS[t];
            const members = players.filter((p) => p.team === t);
            const mine = state.players.find((p) => p.id === meId)?.team === t;
            return (
              <Box key={t} sx={{ borderRadius: '22px', p: 2, minHeight: 220, background: `linear-gradient(180deg, ${team.color}33, rgba(16,27,53,.75))`, border: `2px solid ${mine ? team.color : `${team.color}55`}`, boxShadow: mine ? `0 0 40px -10px ${team.color}` : 'none', transition: 'all .3s' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                  <Typography sx={{ fontSize: 28 }}>{team.emoji}</Typography>
                  <Box sx={{ flex: 1 }}>
                    <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 22, color: '#fff', lineHeight: 1 }}>{team.name}</Typography>
                    <Typography sx={{ fontSize: 12.5, color: 'rgba(255,255,255,.7)' }}>{members.length} {members.length === 1 ? 'player' : 'players'}</Typography>
                  </Box>
                  {!mine && <Button size="small" onClick={() => onTeam(t)} sx={{ minHeight: 32, color: '#fff', border: `1px solid ${team.color}`, borderRadius: 999, px: 1.5 }}>Join</Button>}
                </Box>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  <AnimatePresence>
                    {members.map((p) => <PlayerChip key={p.id} p={p} me={p.id === meId} host={p.id === state.hostId} />)}
                  </AnimatePresence>
                </Box>
              </Box>
            );
          })}
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25, justifyContent: 'center', maxWidth: 900, mx: 'auto' }}>
          <AnimatePresence>{players.map((p) => <PlayerChip key={p.id} p={p} me={p.id === meId} host={p.id === state.hostId} />)}</AnimatePresence>
        </Box>
      )}

      {state.game === 'snow' && <SnowRules />}
      {state.game === 'quest' && <QuestRules />}
      {state.game === 'imposter' && <ImposterRules />}
      {state.game === 'saboteur' && <SabRules />}
      {state.game === 'kart' && <KartRules />}

      <Box sx={{ textAlign: 'center', mt: 4 }}>
        {isHost ? (
          <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap' }}>
            {state.mode === 'teams' && <Button variant="ghost" size="large" startIcon={<Shuffle size={18} />} onClick={onShuffle}>Shuffle teams</Button>}
            <Button variant="gold" size="large" startIcon={<Play size={20} />} onClick={onStart} sx={{ minHeight: 58, px: 5, fontSize: 18 }}>Start the game</Button>
          </Box>
        ) : null}
        {isHost ? (
          <Box sx={{ mt: 3, display: 'inline-flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', justifyContent: 'center', px: 2, py: 1.25, borderRadius: '18px', background: 'rgba(6,12,30,.45)', border: '1px dashed rgba(216,174,97,.35)' }}>
            <Bot size={18} color={colors.goldSoft} />
            <Typography sx={{ fontSize: 13.5, color: 'rgba(245,235,214,.8)', mr: 0.5 }}>{humans <= 1 ? 'Playing alone? Add practice bots to try it out.' : 'Practice bots'}{botCount > 0 && ` · ${botCount} in the room`}</Typography>
            {[1, 3, 5].map((n) => <Button key={n} size="small" variant="ghost" disabled={botCount + n > LIVE_MAX_BOTS} onClick={() => onBots(n)} sx={{ minHeight: 32, px: 1.5 }}>+{n}</Button>)}
            {botCount > 0 && <Button size="small" variant="ghost" onClick={onRemoveBots} sx={{ minHeight: 32, px: 1.5 }}>Remove bots</Button>}
            <Typography sx={{ width: '100%', fontSize: 11.5, color: 'rgba(245,235,214,.5)' }}>Bots play along but never earn points.</Typography>
          </Box>
        ) : (
          <motion.div animate={{ opacity: [0.55, 1, 0.55] }} transition={{ duration: 2, repeat: Infinity }}>
            <Typography sx={{ fontFamily: fonts.display, fontStyle: 'italic', fontSize: 22, color: colors.goldSoft }}>Waiting for the host to start… warm up those fingers! 🧤</Typography>
          </motion.div>
        )}
      </Box>
    </Box>
  );
}

function PlayerChip({ p, me, host }: { p: LivePlayer; me: boolean; host: boolean }) {
  return (
    <motion.div layout initial={{ scale: 0, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, pl: 0.5, pr: 1.5, py: 0.4, borderRadius: 999, background: me ? 'rgba(216,174,97,.2)' : 'rgba(6,12,30,.5)', border: `1px solid ${me ? colors.gold : 'rgba(255,255,255,.1)'}` }}>
        <PersonAvatar person={p} size={28} />
        <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: '#fff' }}>{me ? 'You' : p.name.split(' ')[0]}</Typography>
        {host && <Crown size={14} color={colors.gold} />}
        {p.bot && <Bot size={14} color="rgba(255,255,255,.55)" aria-label="Practice bot" />}
      </Box>
    </motion.div>
  );
}

// ——— Emoji reactions ———

function ReactionBar({ onReact, hideOnPhones }: { onReact: (e: string) => void; hideOnPhones?: boolean }) {
  return (
    // Phones: a row above the bottom nav. Desktop: a vertical strip on the right, clear of the game.
    <Box sx={{ position: 'fixed', zIndex: 20, display: { xs: hideOnPhones ? 'none' : 'flex', lg: 'flex' }, gap: 0.5, p: 0.75, borderRadius: 999, background: 'rgba(16,27,53,.85)', backdropFilter: 'blur(12px)', border: '1px solid rgba(216,174,97,.25)',
      left: { xs: '50%', lg: 'auto' }, right: { lg: 18 }, bottom: { xs: 88, lg: 'auto' }, top: { lg: '50%' }, transform: { xs: 'translateX(-50%)', lg: 'translateY(-50%)' }, flexDirection: { xs: 'row', lg: 'column' } }}>
      {LIVE_REACTIONS.map((e) => (
        <ButtonBase key={e} onClick={() => onReact(e)} aria-label={`React ${e}`} sx={{ width: 42, height: 42, borderRadius: '50%', fontSize: 22, transition: 'transform .15s', '&:hover': { transform: 'scale(1.2)' }, '&:active': { transform: 'scale(.9)' } }}>{e}</ButtonBase>
      ))}
    </Box>
  );
}

function Reactions({ items }: { items: FloatingReaction[] }) {
  return (
    <Box aria-hidden sx={{ position: 'fixed', inset: 0, zIndex: 15, pointerEvents: 'none', overflow: 'hidden' }}>
      <AnimatePresence>
        {items.map((r) => (
          <motion.div key={r.id} initial={{ y: 0, opacity: 0, scale: 0.4 }} animate={{ y: -520, opacity: [0, 1, 1, 0], scale: [0.4, 1.3, 1, 1], x: [0, 18, -14, 8] }} transition={{ duration: 3, ease: 'easeOut' }}
            style={{ position: 'absolute', left: `${r.x}%`, bottom: 90, textAlign: 'center' }}>
            <div style={{ fontSize: 40, filter: 'drop-shadow(0 4px 10px rgba(0,0,0,.4))' }}>{r.emoji}</div>
            <div style={{ fontFamily: fonts.ui, fontSize: 11, fontWeight: 700, color: r.team != null ? LIVE_TEAMS[r.team].color : '#fff', textShadow: '0 1px 4px #000' }}>{r.name.split(' ')[0]}</div>
          </motion.div>
        ))}
      </AnimatePresence>
    </Box>
  );
}
