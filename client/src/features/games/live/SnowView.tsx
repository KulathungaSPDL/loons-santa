import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, ButtonBase, CircularProgress, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, Crown, Gift, RotateCcw, Snowflake, Users } from 'lucide-react';
import { LIVE_TEAMS, SF, type SnowEvent, type SnowState, type SnowTick } from '@loons-santa/shared';
import { PersonAvatar } from '@/components/common/PersonPicker';
import { Confetti } from '@/components/animations/Confetti';
import { getSocket } from '@/services/realtime';
import { colors, fonts } from '@/theme/tokens';
import { useTimeLeft } from './useLiveRoom';
import { SnowNet, newInput, newLocal } from './snow/net';

const SnowScene = lazy(() => import('./snow/SnowScene'));

interface Props { state: SnowState; meId: string; isHost: boolean; onAgain: () => void }
interface FeedItem { id: number; text: string; color: string }

const KEYMAP: Record<string, string> = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };

export function SnowView({ state, meId, isHost, onAgain }: Props) {
  if (state.phase === 'final') return <SnowFinal state={state} meId={meId} isHost={isHost} onAgain={onAgain} />;
  return <SnowArena state={state} meId={meId} />;
}

function SnowArena({ state, meId }: { state: SnowState; meId: string }) {
  const net = useMemo(() => new SnowNet(), []);
  const input = useRef(newInput());
  const local = useRef(newLocal());
  const [camMode, setCamMode] = useState<'follow' | 'arena'>('follow');
  const [hud, setHud] = useState({ s: [0, 0] as [number, number], f: 0 });
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [gold, setGold] = useState(false);
  const [flash, setFlash] = useState<{ id: number; text: string; color: string } | null>(null);
  const touch = useMemo(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches, []);
  const playing = state.phase === 'playing';
  const me = state.players.find((p) => p.id === meId);
  const mySlot = state.slots[meId];

  // Live positions arrive 20× a second straight into the net buffer (no React re-render).
  useEffect(() => {
    const s = getSocket();
    const onTick = (t: SnowTick) => net.push(t);
    s.on('snow:tick', onTick);
    return () => { s.off('snow:tick', onTick); };
  }, [net]);

  // A new match: forget the old field.
  useEffect(() => { if (state.phase === 'countdown') { net.reset(); local.current = newLocal(); } }, [state.phase, net]);

  // Scoreboard + my status, refreshed a few times a second.
  useEffect(() => {
    const t = setInterval(() => setHud((h) => {
      const s = net.cur?.s ?? [0, 0];
      const f = local.current.f;
      return h.s[0] === s[0] && h.s[1] === s[1] && h.f === f ? h : { s: [s[0], s[1]], f };
    }), 120);
    return () => clearInterval(t);
  }, [net]);

  // Kill feed + personal moments.
  const names = useMemo(() => {
    const m = new Map<number, { name: string; team: number }>();
    for (const p of state.players) if (state.slots[p.id] && p.team !== null) m.set(state.slots[p.id], { name: p.id === meId ? 'You' : p.name.split(' ')[0], team: p.team });
    return m;
  }, [state.players, state.slots, meId]);
  useEffect(() => {
    let id = 0;
    const push = (text: string, color: string) => {
      const item = { id: ++id + Date.now(), text, color };
      setFeed((f) => [item, ...f].slice(0, 5));
      setTimeout(() => setFeed((f) => f.filter((x) => x.id !== item.id)), 5000);
    };
    const say = (text: string, color: string) => setFlash({ id: Date.now() + Math.random(), text, color });
    return net.onEvents((events: SnowEvent[]) => {
      for (const e of events) {
        const A = 'a' in e ? names.get(e.a) : undefined;
        if (e.k === 'hit') {
          const B = names.get(e.b);
          if (A && B) push(`${A.name} ❄ ${B.name}`, LIVE_TEAMS[A.team].color);
          if (e.b === mySlot) say('❄ FROZEN! A teammate can thaw you', '#8FD3FF');
          else if (e.a === mySlot) say('🎯 Direct hit!', colors.goldSoft);
        } else if (e.k === 'deliver' && A) {
          push(`${A.name} delivered 🎁${e.v > 1 ? ` ×${e.v}` : ''}`, LIVE_TEAMS[e.team].color);
          if (e.a === mySlot) say(e.v > 1 ? '✨ GOLDEN DELIVERY! +3' : '🎁 Delivered! +1', colors.goldSoft);
        } else if (e.k === 'thaw' && A) {
          const B = names.get(e.b);
          push(`${A.name} 🔥 thawed ${B?.name ?? ''}`, LIVE_TEAMS[A.team].color);
          if (e.b === mySlot) say(`🔥 ${A.name} saved you!`, '#FFB25B');
          else if (e.a === mySlot) say('🔥 Teammate rescued!', '#FFB25B');
        } else if (e.k === 'pick' && e.a === mySlot) say(e.gold ? '✨ Golden present! Run home!' : '🎁 Got one! Run to your sleigh', colors.goldSoft);
        else if (e.k === 'gold') { setGold(true); setTimeout(() => setGold(false), 4500); }
      }
    });
  }, [net, names, mySlot]);
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 1800); return () => clearTimeout(t); }, [flash]);

  // Keyboard: WASD / arrows to move, Space to throw at the mouse (or the nearest rival), C for camera.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const k = KEYMAP[e.code];
      if (k) { input.current.keys.add(k); e.preventDefault(); }
      else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) input.current.throwAt = input.current.aim ?? 'auto'; }
      else if (e.code === 'KeyC' && !e.repeat) setCamMode((m) => (m === 'follow' ? 'arena' : 'follow'));
    };
    const up = (e: KeyboardEvent) => { const k = KEYMAP[e.code]; if (k) input.current.keys.delete(k); };
    const blur = () => input.current.keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, []);

  const frozen = (hud.f & SF.frozen) !== 0;
  const carrying = (hud.f & SF.carry) !== 0;
  const myColor = me?.team != null ? LIVE_TEAMS[me.team].color : colors.gold;

  return (
    <Box>
      <Box sx={{ position: 'relative', height: { xs: 'calc(100svh - 300px)', md: 'min(74vh, 780px)' }, minHeight: 380, borderRadius: { xs: '18px', md: '26px' }, overflow: 'hidden', border: '1px solid rgba(216,174,97,.28)', boxShadow: '0 30px 80px -30px rgba(0,0,0,.95)', background: '#0E1A36', userSelect: 'none' }}>
        <Suspense fallback={<Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><CircularProgress /></Box>}>
          <SnowScene code={state.code} net={net} players={state.players} slots={state.slots} meId={meId} playing={playing} camMode={camMode} input={input} local={local} />
        </Suspense>

        {/* Scoreboard */}
        <Box sx={{ position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)', display: 'flex', alignItems: 'stretch', borderRadius: 999, overflow: 'hidden', boxShadow: '0 10px 30px rgba(0,0,0,.45)', pointerEvents: 'none' }}>
          <TeamScore team={0} score={hud.s[0]} />
          <Timer state={state} />
          <TeamScore team={1} score={hud.s[1]} />
        </Box>

        {/* Camera toggle */}
        <ButtonBase onClick={() => setCamMode((m) => (m === 'follow' ? 'arena' : 'follow'))} aria-label="Switch camera"
          sx={{ position: 'absolute', top: 12, left: 12, gap: 0.75, px: 1.5, height: 36, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 700, fontSize: 12.5, color: '#fff', background: 'rgba(11,21,48,.7)', border: '1px solid rgba(255,255,255,.15)', backdropFilter: 'blur(8px)' }}>
          {camMode === 'follow' ? <Users size={15} /> : <Camera size={15} />} <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>{camMode === 'follow' ? 'Whole arena' : 'Follow me'}</Box>
        </ButtonBase>

        {/* Feed */}
        <Box sx={{ position: 'absolute', top: { xs: 58, md: 12 }, right: 12, display: 'grid', gap: 0.5, justifyItems: 'end', pointerEvents: 'none', maxWidth: '46%' }}>
          <AnimatePresence initial={false} mode="popLayout">
            {feed.map((f) => (
              <motion.div key={f.id} layout initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
                <Box sx={{ px: 1.25, py: 0.4, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 700, fontSize: 12.5, color: '#fff', background: 'rgba(11,21,48,.72)', borderLeft: `3px solid ${f.color}`, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.text}</Box>
              </motion.div>
            ))}
          </AnimatePresence>
        </Box>

        {/* Golden present announcement */}
        <AnimatePresence>
          {gold && (
            <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0, y: -20 }} style={{ position: 'absolute', top: '18%', left: 0, right: 0, textAlign: 'center', pointerEvents: 'none' }}>
              <Typography sx={{ display: 'inline-block', px: 3, py: 1, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 900, fontSize: { xs: 16, md: 22 }, color: colors.night, background: 'linear-gradient(180deg, #FFF1B8, #F2C14E)', boxShadow: '0 0 40px rgba(242,193,78,.7)' }}>✨ GOLDEN PRESENT in the middle! Worth 3 ✨</Typography>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Personal moments */}
        <AnimatePresence>
          {flash && (
            <motion.div key={flash.id} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0, scale: 1.2 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              style={{ position: 'absolute', top: '34%', left: 0, right: 0, textAlign: 'center', pointerEvents: 'none' }}>
              <Typography sx={{ fontFamily: fonts.ui, fontWeight: 900, fontSize: { xs: 22, md: 34 }, color: flash.color, textShadow: '0 3px 14px rgba(0,0,0,.8)' }}>{flash.text}</Typography>
            </motion.div>
          )}
        </AnimatePresence>

        {/* My status */}
        {playing && (frozen || carrying) && (
          <Box sx={{ position: 'absolute', bottom: touch ? 150 : 16, left: '50%', transform: 'translateX(-50%)', px: 2, py: 0.75, borderRadius: 999, display: 'flex', alignItems: 'center', gap: 1, pointerEvents: 'none', background: frozen ? 'rgba(80,170,230,.85)' : 'rgba(11,21,48,.8)', border: `2px solid ${frozen ? '#CFEFFF' : myColor}`, whiteSpace: 'nowrap' }}>
            {frozen ? <Snowflake size={16} color="#fff" /> : <Gift size={16} color={colors.goldSoft} />}
            <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800, fontSize: 13.5, color: '#fff' }}>{frozen ? 'Frozen… shout for a teammate!' : 'Hands full! Run to your sleigh'}</Typography>
          </Box>
        )}

        {touch && playing && <TouchControls input={input} />}
        <AnimatePresence>{state.phase === 'countdown' && <SnowCountdown key="cd" startsAt={state.startsAt} team={me?.team ?? 0} />}</AnimatePresence>
      </Box>
      {!touch && (
        <Typography sx={{ mt: 1.25, textAlign: 'center', fontSize: 13, color: 'rgba(245,235,214,.6)' }}>
          <b>WASD / arrows</b> move · <b>click</b> throws where you point · <b>Space</b> throws · <b>C</b> camera · walk into a frozen teammate to thaw them · carriers can’t throw, so escort them!
        </Typography>
      )}
    </Box>
  );
}

function TeamScore({ team, score }: { team: number; score: number }) {
  const t = LIVE_TEAMS[team];
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexDirection: team === 0 ? 'row' : 'row-reverse', px: { xs: 1.25, md: 2 }, background: `linear-gradient(180deg, ${t.color}, ${t.color}CC)` }}>
      <Typography sx={{ fontSize: { xs: 18, md: 22 } }}>{t.emoji}</Typography>
      <Typography sx={{ display: { xs: 'none', md: 'block' }, fontFamily: fonts.ui, fontWeight: 700, fontSize: 13, color: '#fff' }}>{t.name}</Typography>
      <motion.div key={score} initial={{ scale: 1.8 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}>
        <Typography sx={{ fontFamily: fonts.ui, fontWeight: 900, fontSize: { xs: 24, md: 30 }, color: '#fff', minWidth: 28, textAlign: 'center', textShadow: '0 2px 6px rgba(0,0,0,.35)' }}>{score}</Typography>
      </motion.div>
    </Box>
  );
}

function Timer({ state }: { state: SnowState }) {
  const left = useTimeLeft(state.phase === 'playing' ? state.endsAt : undefined);
  const ms = state.phase === 'playing' ? left : state.durationMs;
  const s = Math.ceil(ms / 1000);
  return (
    <Box sx={{ display: 'grid', placeItems: 'center', px: { xs: 1.5, md: 2.25 }, background: 'rgba(11,21,48,.92)' }}>
      <Typography sx={{ fontFamily: fonts.ui, fontWeight: 900, fontSize: { xs: 18, md: 22 }, color: s <= 10 && state.phase === 'playing' ? '#FF8A96' : '#fff', fontVariantNumeric: 'tabular-nums' }}>{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</Typography>
    </Box>
  );
}

/** Phones and tablets: a thumb joystick on the left, a big throw button (auto-aim) on the right. */
function TouchControls({ input }: { input: React.MutableRefObject<ReturnType<typeof newInput>> }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const baseRef = useRef<HTMLDivElement>(null);
  const R = 52;
  const update = (e: React.PointerEvent) => {
    const r = baseRef.current!.getBoundingClientRect();
    let x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(x, y);
    if (d > R) { x = (x / d) * R; y = (y / d) * R; }
    setKnob({ x, y });
    input.current.joy = { x: x / R, z: y / R };
  };
  const end = () => { setKnob({ x: 0, y: 0 }); input.current.joy = { x: 0, z: 0 }; };
  return (
    <>
      <Box ref={baseRef} onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); update(e); }} onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') update(e); }} onPointerUp={end} onPointerCancel={end}
        sx={{ position: 'absolute', left: 18, bottom: 18, width: 132, height: 132, borderRadius: '50%', background: 'rgba(11,21,48,.45)', border: '2px solid rgba(255,255,255,.25)', touchAction: 'none' }}>
        <Box sx={{ position: 'absolute', left: '50%', top: '50%', width: 58, height: 58, ml: '-29px', mt: '-29px', borderRadius: '50%', background: 'rgba(255,255,255,.85)', boxShadow: '0 4px 14px rgba(0,0,0,.4)', transform: `translate(${knob.x}px, ${knob.y}px)`, pointerEvents: 'none' }} />
      </Box>
      <ButtonBase onPointerDown={(e) => { e.preventDefault(); input.current.throwAt = 'auto'; navigator.vibrate?.(10); }} aria-label="Throw a snowball"
        sx={{ position: 'absolute', right: 22, bottom: 26, width: 104, height: 104, borderRadius: '50%', flexDirection: 'column', touchAction: 'none', fontFamily: fonts.ui, fontWeight: 900, fontSize: 15, color: '#1A2340', background: 'radial-gradient(circle at 35% 30%, #FFFFFF, #CFE4FF 70%)', border: '4px solid rgba(255,255,255,.9)', boxShadow: '0 10px 30px rgba(0,0,0,.45)', '&:active': { transform: 'scale(.92)' } }}>
        <Snowflake size={26} />THROW
      </ButtonBase>
    </>
  );
}

function SnowCountdown({ startsAt, team }: { startsAt: number; team: number }) {
  const left = useTimeLeft(startsAt);
  const n = Math.ceil(left / 1000);
  const label = n > 3 ? 'Get ready!' : n > 0 ? String(n) : 'GO!';
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', alignContent: 'center', background: 'rgba(6,12,30,.45)', pointerEvents: 'none', textAlign: 'center' }}>
      <AnimatePresence mode="popLayout">
        <motion.div key={label} initial={{ scale: 2.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }}>
          <Typography sx={{ fontFamily: fonts.ui, fontWeight: 900, fontSize: { xs: 64, md: 120 }, color: '#fff', textShadow: `0 0 40px ${LIVE_TEAMS[team].color}` }}>{label}</Typography>
        </motion.div>
      </AnimatePresence>
      <Typography sx={{ mt: 1, px: 2, fontFamily: fonts.ui, fontWeight: 700, fontSize: { xs: 14, md: 18 }, color: '#fff' }}>
        You’re on <Box component="span" sx={{ color: LIVE_TEAMS[team].color }}>{LIVE_TEAMS[team].emoji} {LIVE_TEAMS[team].name}</Box>. Grab presents 🎁 and bring them to your sleigh!
      </Typography>
    </motion.div>
  );
}

/** Short how-to for the lobby. */
export function SnowRules() {
  const items = [
    ['🎁', 'Grab presents', 'Run over a present to pick it up, then carry it to your team’s sleigh.'],
    ['❄️', 'Freeze rivals', 'Snowballs freeze enemies for 3 s and make them drop their present.'],
    ['🔥', 'Rescue friends', 'Walk into a frozen teammate to thaw them instantly.'],
    ['🛡️', 'Escort carriers', 'Hands full means no throwing, so teammates must protect them.'],
    ['✨', 'Golden present', 'Appears in the middle every 40 s. Worth 3!'],
  ];
  return (
    <Box sx={{ mt: 3, display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2, minmax(0,1fr))', lg: 'repeat(5, minmax(0,1fr))' }, gap: 1.25 }}>
      {items.map(([emoji, title, text]) => (
        <Box key={title} sx={{ p: 1.5, borderRadius: '16px', background: 'rgba(6,12,30,.5)', border: '1px solid rgba(255,255,255,.08)' }}>
          <Typography sx={{ fontSize: 24, lineHeight: 1 }}>{emoji}</Typography>
          <Typography sx={{ mt: 0.75, fontFamily: fonts.ui, fontWeight: 800, fontSize: 14, color: '#fff' }}>{title}</Typography>
          <Typography sx={{ mt: 0.25, fontSize: 12.5, color: 'rgba(245,235,214,.7)' }}>{text}</Typography>
        </Box>
      ))}
    </Box>
  );
}

// ——— Results ———

function SnowFinal({ state, meId, isHost, onAgain }: { state: Extract<SnowState, { phase: 'final' }>; meId: string; isHost: boolean; onAgain: () => void }) {
  const [a, b] = state.teamScores;
  const winner = a === b ? null : a > b ? 0 : 1;
  const myTeam = state.players.find((p) => p.id === meId)?.team;
  const rows = [...state.players].filter((p) => p.team !== null).sort((x, y) => y.score - x.score);
  const top = rows.slice(0, 10);
  if (!top.some((p) => p.id === meId)) { const mine = rows.find((p) => p.id === meId); if (mine) top.push(mine); }
  const stat = (id: string) => state.stats[id] ?? { gifts: 0, hits: 0, thaws: 0, frozen: 0 };
  return (
    <Box sx={{ textAlign: 'center' }}>
      <Confetti count={140} />
      <Typography sx={{ fontSize: 70, lineHeight: 1 }}>{winner != null ? LIVE_TEAMS[winner].emoji : '🤝'}</Typography>
      <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 36, md: 56 }, color: winner != null ? LIVE_TEAMS[winner].color : '#fff', lineHeight: 1.05 }}>
        {winner != null ? `${LIVE_TEAMS[winner].name} win!` : 'It’s a draw!'}
      </Typography>
      <Box sx={{ mt: 2, display: 'inline-flex', borderRadius: 999, overflow: 'hidden' }}>
        <TeamScore team={0} score={a} /><TeamScore team={1} score={b} />
      </Box>
      <Typography sx={{ mt: 1.5, color: 'rgba(245,235,214,.8)', fontSize: 17 }}>
        {winner != null && myTeam === winner ? 'Your team delivered Christmas! 🎉' : winner != null ? 'Great fight. Rematch?' : 'Perfectly matched!'}
      </Typography>

      {/* MVPs */}
      <Box sx={{ mt: 3, display: 'flex', justifyContent: 'center', gap: 2, flexWrap: 'wrap' }}>
        {[0, 1].map((t) => {
          const id = state.mvp[t];
          const p = id ? state.players.find((x) => x.id === id) : null;
          if (!p) return null;
          const s = stat(p.id);
          return (
            <Box key={t} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.25, borderRadius: '18px', background: `linear-gradient(160deg, ${LIVE_TEAMS[t].color}55, rgba(11,21,48,.8))`, border: `1px solid ${LIVE_TEAMS[t].color}` }}>
              <PersonAvatar person={p} size={44} />
              <Box sx={{ textAlign: 'left' }}>
                <Typography sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.18em', color: colors.goldSoft }}><Crown size={13} /> {LIVE_TEAMS[t].name.toUpperCase()} MVP</Typography>
                <Typography sx={{ fontWeight: 800, color: '#fff' }}>{p.id === meId ? 'You!' : p.name}</Typography>
                <Typography sx={{ fontSize: 12.5, color: 'rgba(255,255,255,.75)' }}>🎁 {s.gifts} · ❄ {s.hits} · 🔥 {s.thaws}</Typography>
              </Box>
            </Box>
          );
        })}
      </Box>

      <Box sx={{ mt: 3, mx: 'auto', maxWidth: 640, display: 'grid', gap: 0.75 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: '28px 1fr repeat(3, 44px) 56px', gap: 1, px: 1.25, fontFamily: fonts.ui, fontSize: 11.5, fontWeight: 700, color: 'rgba(245,235,214,.6)', textAlign: 'right' }}>
          <span /><Box sx={{ textAlign: 'left' }}>Player</Box><span title="Presents delivered">🎁</span><span title="Hits">❄</span><span title="Rescues">🔥</span><span>Score</span>
        </Box>
        {top.map((p) => {
          const s = stat(p.id);
          return (
            <Box key={p.id} sx={{ display: 'grid', gridTemplateColumns: '28px 1fr repeat(3, 44px) 56px', gap: 1, alignItems: 'center', p: 1.25, borderRadius: '14px', textAlign: 'right', background: p.id === meId ? 'rgba(216,174,97,.2)' : 'rgba(255,255,255,.05)', borderLeft: `3px solid ${LIVE_TEAMS[p.team!].color}` }}>
              <Typography sx={{ fontWeight: 800, color: 'rgba(255,255,255,.6)', textAlign: 'left' }}>{rows.indexOf(p) + 1}</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                <PersonAvatar person={p} size={28} />
                <Typography noWrap sx={{ fontWeight: 600, textAlign: 'left' }}>{p.id === meId ? 'You' : p.name}</Typography>
              </Box>
              <Typography>{s.gifts}</Typography><Typography>{s.hits}</Typography><Typography>{s.thaws}</Typography>
              <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800 }}>{p.score}</Typography>
            </Box>
          );
        })}
      </Box>
      <Typography sx={{ mt: 2.5, color: 'rgba(245,235,214,.7)' }}>{state.pointsAwarded ? 'Santa points awarded: 40 for the winners, 15 for everyone who played (25 each on a draw), +10 for MVPs.' : 'Adding up Santa points…'}</Typography>
      {isHost && <Button variant="gold" size="large" startIcon={<RotateCcw size={18} />} onClick={onAgain} sx={{ mt: 3 }}>Rematch!</Button>}
    </Box>
  );
}
