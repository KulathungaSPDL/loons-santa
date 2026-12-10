import { useEffect, useRef, useState } from 'react';
import { Box, Button, ButtonBase, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Crown, RotateCcw, Zap } from 'lucide-react';
import { LIVE_TEAMS, type LivePlayer, type TugState, type TugTick } from '@loons-santa/shared';
import { PersonAvatar } from '@/components/common/PersonPicker';
import { Confetti } from '@/components/animations/Confetti';
import { colors, fonts } from '@/theme/tokens';
import { useTimeLeft } from './useLiveRoom';

interface Props { state: TugState; tick: TugTick | null; meId: string; isHost: boolean; pull: (n: number) => void; onAgain: () => void }

export function TugView({ state, tick, meId, isHost, pull, onAgain }: Props) {
  const me = state.players.find((p) => p.id === meId);
  const myTeam = me?.team ?? 0;
  const rope = state.phase === 'pulling' ? tick?.rope ?? 0 : state.phase === 'countdown' ? 0 : tick?.rope ?? 0;

  return (
    <Box>
      <Scoreboard state={state} />
      <Arena state={state} rope={rope} tick={tick} meId={meId} />
      {state.phase === 'pulling' && <PullPad team={myTeam} pull={pull} endsAt={state.endsAt} teamwork={tick?.teamwork[myTeam] ?? false} />}
      <AnimatePresence>{state.phase === 'countdown' && <Countdown key={`cd${state.round}`} startsAt={state.startsAt} round={state.round} />}</AnimatePresence>
      {state.phase === 'roundEnd' && <RoundEnd state={state} />}
      {state.phase === 'final' && <TugFinal state={state} meId={meId} isHost={isHost} onAgain={onAgain} />}
    </Box>
  );
}

function Scoreboard({ state }: { state: TugState }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: 2, mb: 2 }}>
      {[0, 1].map((t) => (
        <Box key={t} sx={{ order: t === 0 ? 0 : 2, textAlign: t === 0 ? 'left' : 'right' }}>
          <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 20, md: 28 }, color: LIVE_TEAMS[t].color, lineHeight: 1 }}>{LIVE_TEAMS[t].emoji} {LIVE_TEAMS[t].name}</Typography>
          <Box sx={{ display: 'flex', gap: 0.75, mt: 0.75, justifyContent: t === 0 ? 'flex-start' : 'flex-end' }}>
            {[0, 1].map((i) => <Box key={i} sx={{ width: 16, height: 16, borderRadius: '50%', border: `2px solid ${LIVE_TEAMS[t].color}`, background: state.wins[t] > i ? LIVE_TEAMS[t].color : 'transparent', boxShadow: state.wins[t] > i ? `0 0 12px ${LIVE_TEAMS[t].color}` : 'none' }} />)}
          </Box>
        </Box>
      ))}
      <Box sx={{ order: 1, textAlign: 'center' }}>
        <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.24em', color: colors.gold }}>ROUND</Typography>
        <Typography sx={{ fontFamily: fonts.ui, fontWeight: 900, fontSize: 32, color: '#fff', lineHeight: 1 }}>{Math.max(1, state.round)}</Typography>
      </Box>
    </Box>
  );
}

function Arena({ state, rope, tick, meId }: { state: TugState; rope: number; tick: TugTick | null; meId: string }) {
  const offset = (rope / 100) * 30; // % of width the rope has moved
  const teams = [0, 1].map((t) => state.players.filter((p) => p.team === t && p.connected));
  return (
    <Box sx={{ position: 'relative', height: { xs: 260, md: 340 }, borderRadius: '26px', overflow: 'hidden', background: 'linear-gradient(180deg, #0B1530 0%, #1E2E58 52%, #DCE6F4 52.2%, #AFC0DD 100%)', border: '1px solid rgba(216,174,97,.25)', boxShadow: '0 30px 70px -30px rgba(0,0,0,.9)' }}>
      {/* stars + moon */}
      {Array.from({ length: 30 }, (_, i) => <Box key={i} className="ls-twinkle" sx={{ position: 'absolute', left: `${(i * 37) % 100}%`, top: `${(i * 23) % 45}%`, width: 3, height: 3, borderRadius: '50%', background: '#fff', animationDelay: `${(i % 5) * 0.5}s` }} />)}
      <Box sx={{ position: 'absolute', right: '8%', top: '10%', width: 54, height: 54, borderRadius: '50%', background: '#FFF6DA', boxShadow: '0 0 60px 20px rgba(255,240,200,.35)' }} />
      {/* win zones */}
      {[20, 80].map((x, t) => (
        <Box key={x} sx={{ position: 'absolute', left: `${x}%`, top: '52%', bottom: 0, width: '4px', ml: '-2px', background: LIVE_TEAMS[t].color, boxShadow: `0 0 14px ${LIVE_TEAMS[t].color}` }} />
      ))}
      <Box sx={{ position: 'absolute', left: '50%', top: '52%', bottom: 0, width: '2px', ml: '-1px', background: 'rgba(30,40,70,.35)', backgroundImage: 'repeating-linear-gradient(180deg, rgba(30,40,70,.5) 0 8px, transparent 8px 16px)' }} />

      {/* rope + flag move together (the flag shows who's winning) */}
      <motion.div animate={{ x: `${offset}%` }} transition={{ type: 'spring', stiffness: 120, damping: 18 }} style={{ position: 'absolute', inset: 0 }}>
        <Box sx={{ position: 'absolute', left: '-10%', right: '-10%', top: '66%', height: 8, borderRadius: 4, background: 'repeating-linear-gradient(110deg, #C8A270 0 10px, #9B7643 10px 20px)', boxShadow: '0 3px 6px rgba(0,0,0,.35)' }} />
        <Box sx={{ position: 'absolute', left: '50%', top: '66%', transform: 'translate(-50%, -100%)' }}>
          <Box sx={{ width: 3, height: 52, background: '#2A2320', mx: 'auto' }} />
          <motion.div animate={{ rotate: [-4, 4, -4] }} transition={{ duration: 0.8, repeat: Infinity }} style={{ position: 'absolute', top: 0, left: 3, width: 34, height: 24, background: colors.ruby, clipPath: 'polygon(0 0, 100% 50%, 0 100%)', transformOrigin: 'left center' }} />
        </Box>
      </motion.div>

      {/* Pullers lean with the rope but only partly, so both teams always stay in view. */}
      <motion.div animate={{ x: `${offset * 0.35}%` }} transition={{ type: 'spring', stiffness: 120, damping: 18 }} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {teams.map((members, t) => (
          <Box key={t} sx={{ position: 'absolute', top: '66%', [t === 0 ? 'left' : 'right']: '11%', width: '34%', display: 'flex', flexDirection: t === 0 ? 'row' : 'row-reverse', alignItems: 'flex-end', transform: 'translateY(-78%)', gap: { xs: 0.25, md: 0.75 } }}>
            {members.slice(0, 8).map((p) => <Puller key={p.id} p={p} active={(tick?.pullers[p.id] ?? 0) > 0 && state.phase === 'pulling'} me={p.id === meId} side={t} />)}
            {members.length > 8 && <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800, color: '#1A1F33', fontSize: 14, mb: 1 }}>+{members.length - 8}</Typography>}
          </Box>
        ))}
      </motion.div>

      {/* power meters */}
      {state.phase === 'pulling' && tick && [0, 1].map((t) => (
        <Box key={t} sx={{ position: 'absolute', top: 14, [t === 0 ? 'left' : 'right']: 14, width: { xs: 110, md: 180 } }}>
          <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, fontWeight: 700, color: '#fff', textAlign: t === 0 ? 'left' : 'right' }}>POWER</Typography>
          <Box sx={{ height: 10, borderRadius: 999, background: 'rgba(255,255,255,.12)', overflow: 'hidden', transform: t === 1 ? 'scaleX(-1)' : 'none' }}>
            <Box sx={{ height: '100%', width: `${Math.min(100, tick.power[t] * 6)}%`, background: LIVE_TEAMS[t].color, transition: 'width .12s' }} />
          </Box>
          <AnimatePresence>
            {tick.teamwork[t] && (
              <motion.div initial={{ scale: 0 }} animate={{ scale: [1, 1.1, 1] }} exit={{ scale: 0 }} transition={{ duration: 0.6, repeat: Infinity }} style={{ marginTop: 6, textAlign: t === 0 ? 'left' : 'right' }}>
                <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.25, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 900, fontSize: 12, color: colors.night, background: colors.goldSoft, boxShadow: `0 0 16px ${colors.gold}` }}><Zap size={12} /> TEAMWORK ×1.25</Box>
              </motion.div>
            )}
          </AnimatePresence>
        </Box>
      ))}
    </Box>
  );
}

function Puller({ p, active, me, side }: { p: LivePlayer; active: boolean; me: boolean; side: number }) {
  return (
    <motion.div animate={active ? { x: side === 0 ? [-6, 0] : [6, 0], rotate: side === 0 ? [-14, -8] : [14, 8] } : { rotate: side === 0 ? -6 : 6 }} transition={{ duration: 0.12 }} style={{ textAlign: 'center' }}>
      <Box sx={{ filter: me ? `drop-shadow(0 0 10px ${colors.gold})` : 'none' }}><PersonAvatar person={p} size={me ? 40 : 32} /></Box>
      <Typography noWrap sx={{ maxWidth: 52, fontFamily: fonts.ui, fontSize: 10, fontWeight: 800, color: '#1A1F33' }}>{me ? 'YOU' : p.name.split(' ')[0]}</Typography>
    </motion.div>
  );
}

/** Big pull button: tap, click or Space. Taps are batched and sent 10× a second. */
function PullPad({ team, pull, endsAt, teamwork }: { team: number; pull: (n: number) => void; endsAt: number; teamwork: boolean }) {
  const pending = useRef(0);
  const [taps, setTaps] = useState(0);
  const [ripples, setRipples] = useState<number[]>([]);
  const left = useTimeLeft(endsAt);

  useEffect(() => {
    const t = setInterval(() => { if (pending.current) { pull(pending.current); pending.current = 0; } }, 100);
    return () => clearInterval(t);
  }, [pull]);
  const tap = () => {
    pending.current++;
    setTaps((n) => n + 1);
    const id = Date.now() + Math.random();
    setRipples((r) => [...r.slice(-6), id]);
    setTimeout(() => setRipples((r) => r.filter((x) => x !== id)), 500);
    navigator.vibrate?.(8);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); tap(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const c = LIVE_TEAMS[team].color;
  return (
    <Box sx={{ mt: 3, textAlign: 'center' }}>
      <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800, fontSize: 18, color: left < 5000 ? '#FF8A96' : '#fff', mb: 1.5 }}>{Math.ceil(left / 1000)}s left · {teamwork ? 'Your team is pulling together! 💪' : 'Rally your team: everyone pull!'}</Typography>
      <Box sx={{ position: 'relative', display: 'inline-block' }}>
        {ripples.map((id) => (
          <motion.div key={id} initial={{ scale: 1, opacity: 0.6 }} animate={{ scale: 1.8, opacity: 0 }} transition={{ duration: 0.5 }} style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: `4px solid ${c}`, pointerEvents: 'none' }} />
        ))}
        <ButtonBase onPointerDown={(e) => { e.preventDefault(); tap(); }} aria-label="Pull the rope"
          sx={{ width: { xs: 180, md: 210 }, height: { xs: 180, md: 210 }, borderRadius: '50%', flexDirection: 'column', userSelect: 'none', touchAction: 'manipulation', background: `radial-gradient(circle at 35% 30%, ${c}, ${c}CC 55%, #00000055)`, border: '6px solid rgba(255,255,255,.85)', boxShadow: `0 0 0 8px ${c}44, 0 20px 50px -10px ${c}`, '&:active': { transform: 'scale(.94)' }, transition: 'transform .06s' }}>
          <Typography sx={{ fontFamily: fonts.ui, fontWeight: 900, fontSize: { xs: 36, md: 44 }, color: '#fff', lineHeight: 1, textShadow: '0 3px 8px rgba(0,0,0,.35)' }}>PULL!</Typography>
          <Typography sx={{ mt: 0.5, fontFamily: fonts.ui, fontWeight: 700, fontSize: 14, color: 'rgba(255,255,255,.9)' }}>{taps} taps</Typography>
        </ButtonBase>
      </Box>
      <Typography sx={{ mt: 1.5, fontSize: 12.5, color: 'rgba(245,235,214,.55)' }}>Tap fast, or hammer the Space bar</Typography>
    </Box>
  );
}

function Countdown({ startsAt, round }: { startsAt: number; round: number }) {
  const left = useTimeLeft(startsAt);
  const n = Math.ceil(left / 1000);
  const label = n > 3 ? `Round ${round}` : n > 0 ? String(n) : 'PULL!';
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', inset: 0, zIndex: 30, display: 'grid', placeItems: 'center', background: 'rgba(6,12,30,.55)', backdropFilter: 'blur(3px)', pointerEvents: 'none' }}>
      <AnimatePresence mode="popLayout">
        <motion.div key={label} initial={{ scale: 2.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }}>
          <Typography sx={{ fontFamily: fonts.ui, fontWeight: 900, fontSize: { xs: 90, md: 150 }, color: '#fff', textShadow: `0 0 40px ${colors.gold}` }}>{label}</Typography>
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}

function RoundEnd({ state }: { state: Extract<TugState, { phase: 'roundEnd' }> }) {
  const last = state.rounds[state.rounds.length - 1];
  const left = useTimeLeft(state.endsAt);
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
      {last?.winner != null && <Confetti key={state.round} count={60} />}
      <Box sx={{ mt: 3, mx: 'auto', maxWidth: 640, p: 3, borderRadius: '22px', textAlign: 'center', background: last?.winner != null ? `linear-gradient(160deg, ${LIVE_TEAMS[last.winner].color}, #0B1530)` : 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.15)' }}>
        <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 30, md: 40 }, color: '#fff' }}>{last?.winner != null ? `${LIVE_TEAMS[last.winner].emoji} ${LIVE_TEAMS[last.winner].name} take round ${state.round}!` : 'It’s a draw!'}</Typography>
        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 3, mt: 2, flexWrap: 'wrap' }}>
          {[0, 1].map((t) => last?.mvp[t] && (
            <Box key={t} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Crown size={16} color={colors.gold} />
              <Typography sx={{ color: '#fff', fontWeight: 600 }}>{LIVE_TEAMS[t].emoji} MVP: {last.mvp[t]!.name.split(' ')[0]} ({last.mvp[t]!.taps} taps)</Typography>
            </Box>
          ))}
        </Box>
        <Typography sx={{ mt: 2, fontSize: 13, color: 'rgba(255,255,255,.7)' }}>Next round in {Math.ceil(left / 1000)}…</Typography>
      </Box>
    </motion.div>
  );
}

function TugFinal({ state, meId, isHost, onAgain }: { state: Extract<TugState, { phase: 'final' }>; meId: string; isHost: boolean; onAgain: () => void }) {
  const winner = state.wins[0] === state.wins[1] ? null : state.wins[0] > state.wins[1] ? 0 : 1;
  const myTeam = state.players.find((p) => p.id === meId)?.team;
  const top = [...state.players].sort((a, b) => b.score - a.score).slice(0, 5);
  return (
    <Box sx={{ mt: 3, textAlign: 'center' }}>
      <Confetti count={130} />
      <Typography sx={{ fontSize: 70, lineHeight: 1 }}>{winner != null ? LIVE_TEAMS[winner].emoji : '🤝'}</Typography>
      <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 36, md: 56 }, color: winner != null ? LIVE_TEAMS[winner].color : '#fff', lineHeight: 1.05 }}>
        {winner != null ? `${LIVE_TEAMS[winner].name} win ${state.wins[winner]}–${state.wins[1 - winner]}!` : 'A perfect draw!'}
      </Typography>
      <Typography sx={{ mt: 1, color: 'rgba(245,235,214,.8)', fontSize: 17 }}>
        {winner != null && myTeam === winner ? 'Your team pulled together. What a squad! 🎉' : winner != null ? 'So close! Rematch?' : 'Equal strength. Respect!'}
      </Typography>
      <Box sx={{ mt: 3, mx: 'auto', maxWidth: 520, display: 'grid', gap: 1 }}>
        <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, color: colors.white, textAlign: 'left' }}>Strongest pullers</Typography>
        {top.map((p, i) => (
          <Box key={p.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.25, borderRadius: '14px', background: p.id === meId ? 'rgba(216,174,97,.2)' : 'rgba(255,255,255,.05)' }}>
            <Typography sx={{ width: 22, fontWeight: 800, color: i === 0 ? colors.goldSoft : 'rgba(255,255,255,.6)' }}>{i + 1}</Typography>
            <PersonAvatar person={p} size={30} />
            <Typography noWrap sx={{ flex: 1, textAlign: 'left', fontWeight: 600 }}>{p.id === meId ? 'You' : p.name} {p.team != null && LIVE_TEAMS[p.team].emoji}</Typography>
            <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800 }}>{p.score} taps</Typography>
          </Box>
        ))}
      </Box>
      <Typography sx={{ mt: 2.5, color: 'rgba(245,235,214,.7)' }}>{state.pointsAwarded ? 'Santa points awarded: 40 for winners, 15 for everyone who pulled, +10 for MVPs.' : 'Adding up Santa points…'}</Typography>
      {isHost && <Button variant="gold" size="large" startIcon={<RotateCcw size={18} />} onClick={onAgain} sx={{ mt: 3 }}>Rematch!</Button>}
    </Box>
  );
}
