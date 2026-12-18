import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, ButtonBase, CircularProgress, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, ChevronLeft, ChevronRight, Flag, Map as MapIcon, RotateCcw, Zap } from 'lucide-react';
import { KART, KART_GATES, KART_SURFACES, KART_TRACK, KF, type KartEvent, type KartState, type KartTick } from '@loons-santa/shared';
import { PersonAvatar } from '@/components/common/PersonPicker';
import { Confetti } from '@/components/animations/Confetti';
import { getSocket } from '@/services/realtime';
import { colors, fonts } from '@/theme/tokens';
import { useTimeLeft } from './useLiveRoom';
import { KartNet, newInput, newLocal, type KartInput } from './kart/net';

const KartScene = lazy(() => import('./kart/KartScene'));

interface Props { state: KartState; meId: string; isHost: boolean; onAgain: () => void }
interface FeedItem { id: number; text: string; color: string }

const KEYMAP: Record<string, string> = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
const ordinal = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;
const raceTime = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}.${Math.floor((ms % 1000) / 100)}`;

export function KartView({ state, meId, isHost, onAgain }: Props) {
  if (state.phase === 'final') return <KartFinal state={state} meId={meId} isHost={isHost} onAgain={onAgain} />;
  return <KartRace state={state} meId={meId} />;
}

interface Hud { rank: number; total: number; lap: number; speed: number; surface: string; target: string | null; cooldown: number; wrongWay: boolean; spinning: boolean; boost: boolean; finished: boolean; dots: { x: number; z: number; me: boolean; color: string }[] }
const emptyHud: Hud = { rank: 0, total: 0, lap: 1, speed: 0, surface: 'road', target: null, cooldown: 1, wrongWay: false, spinning: false, boost: false, finished: false, dots: [] };

function KartRace({ state, meId }: { state: Exclude<KartState, { phase: 'final' }>; meId: string }) {
  const net = useMemo(() => new KartNet(), []);
  const input = useRef(newInput());
  const local = useRef(newLocal());
  const [camMode, setCamMode] = useState<'chase' | 'overview'>('chase');
  const [hud, setHud] = useState<Hud>(emptyHud);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [flash, setFlash] = useState<{ id: number; text: string; color: string } | null>(null);
  const touch = useMemo(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches, []);
  // Only one tab per player drives; if this player is driving in another tab, this one just watches.
  const driving = !state.drivers[meId] || state.drivers[meId] === getSocket().id;
  const racing = state.phase === 'racing';
  const mySlot = state.slots[meId];
  const order = state.phase === 'racing' ? state.order : [];
  const myPlace = order.indexOf(meId) + 1;

  const bySlot = useMemo(() => {
    const m = new Map<number, { id: string; name: string; color: string }>();
    for (const p of state.players) if (state.slots[p.id]) m.set(state.slots[p.id], { id: p.id, name: p.id === meId ? 'You' : p.name.split(' ')[0], color: p.avatarColor });
    return m;
  }, [state.players, state.slots, meId]);

  // Live positions arrive 20× a second straight into the net buffer (no React re-render).
  useEffect(() => {
    const s = getSocket();
    const onTick = (t: KartTick) => net.push(t);
    s.on('kart:tick', onTick);
    return () => { s.off('kart:tick', onTick); };
  }, [net]);

  // A new race: forget the old one.
  useEffect(() => { if (state.phase === 'countdown') { net.reset(); local.current = newLocal(); } }, [state.phase, net]);

  // HUD: position, lap, speed, hit target, mini-map. Refreshed ~8× a second.
  useEffect(() => {
    const t = setInterval(() => {
      const cur = net.cur;
      if (!cur) return;
      const L = local.current;
      const rows = [...cur.karts.entries()].map(([slot, k]) => ({ slot, k, done: order.indexOf(bySlot.get(slot)?.id ?? '') }));
      rows.sort((a, b) => {
        if (a.done >= 0 || b.done >= 0) return (a.done < 0 ? 1e9 : a.done) - (b.done < 0 ? 1e9 : b.done);
        return b.k.prog - a.k.prog;
      });
      const now = performance.now();
      const mine = cur.karts.get(mySlot);
      setHud({
        rank: rows.findIndex((r) => r.slot === mySlot) + 1,
        total: rows.length,
        lap: Math.max(1, Math.min(state.laps, Math.floor((mine?.prog ?? 0) / 1000) + 1)),
        speed: Math.round(L.speed * 3.6),
        surface: L.surface,
        target: L.target ? bySlot.get(L.target)?.name ?? 'Rival' : null,
        cooldown: Math.min(1, (now - L.lastHit) / KART.hitCooldownMs),
        wrongWay: L.wrongWay,
        spinning: L.body.spinUntil > now,
        boost: L.body.boostUntil > now,
        finished: !!mine && (mine.f & KF.finished) !== 0,
        dots: rows.map((r) => {
          const me = r.slot === mySlot;
          const x = me && L.ready ? L.body.x : r.k.x, z = me && L.ready ? L.body.z : r.k.z;
          return { x, z, me, color: bySlot.get(r.slot)?.color ?? '#fff' };
        }),
      });
    }, 120);
    return () => clearInterval(t);
  }, [net, mySlot, bySlot, order, state.laps]);

  // Feed + personal moments.
  useEffect(() => {
    let id = 0;
    const push = (text: string, color: string) => {
      const item = { id: ++id + Date.now(), text, color };
      setFeed((f) => [item, ...f].slice(0, 5));
      setTimeout(() => setFeed((f) => f.filter((x) => x.id !== item.id)), 5000);
    };
    const say = (text: string, color: string) => setFlash({ id: Date.now() + Math.random(), text, color });
    return net.onEvents((events: KartEvent[]) => {
      for (const e of events) {
        const A = bySlot.get(e.a);
        if (e.k === 'hit') {
          const B = bySlot.get(e.b);
          if (A && B) push(`${A.name} 💥 ${B.name}`, A.color);
          if (e.b === mySlot) say('💫 BUMPED! Spinning out…', '#FF9A3C');
          else if (e.a === mySlot) say('💥 Direct hit! +20', colors.goldSoft);
        } else if (e.k === 'finish' && A) {
          push(`🏁 ${A.name} finished ${ordinal(e.place)}`, A.color);
          if (e.a === mySlot) say(e.place === 1 ? '🏆 YOU WIN!' : `🏁 You finished ${ordinal(e.place)}!`, colors.goldSoft);
          else if (e.place === 1) say(`🏁 ${A.name} wins! Hurry to the line!`, '#FFFFFF');
        } else if (e.k === 'lap' && e.a === mySlot) say(e.lap === state.laps ? '🔔 FINAL LAP!' : `Lap ${e.lap} of ${state.laps}`, '#8FD3FF');
        else if (e.k === 'gate' && e.a === mySlot) say('🚩 Checkpoint +10', '#8FD3FF');
        else if (e.k === 'gift' && e.a === mySlot) say('🎁 Gift +15', colors.goldSoft);
      }
    });
  }, [net, bySlot, mySlot, state.laps]);
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 1500); return () => clearTimeout(t); }, [flash]);

  // Keyboard: WASD / arrows to drive, Space or F to hit, C for the camera.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const k = KEYMAP[e.code];
      if (k) { input.current.keys.add(k); e.preventDefault(); }
      else if ((e.code === 'Space' || e.code === 'KeyF') && !e.repeat) { e.preventDefault(); input.current.hit = true; }
      else if (e.code === 'KeyC' && !e.repeat) setCamMode((m) => (m === 'chase' ? 'overview' : 'chase'));
    };
    const up = (e: KeyboardEvent) => { const k = KEYMAP[e.code]; if (k) input.current.keys.delete(k); };
    const blur = () => input.current.keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, []);

  const canHit = racing && !!hud.target && hud.cooldown >= 1 && !hud.spinning && !hud.finished;
  const surface = KART_SURFACES[hud.surface as keyof typeof KART_SURFACES];

  return (
    <Box>
      <Box sx={{ position: 'relative', height: { xs: 'calc(100svh - 300px)', md: 'min(76vh, 800px)' }, minHeight: 400, borderRadius: { xs: '18px', md: '26px' }, overflow: 'hidden', border: '1px solid rgba(216,174,97,.28)', boxShadow: '0 30px 80px -30px rgba(0,0,0,.95)', background: '#0B1430', userSelect: 'none' }}>
        <Suspense fallback={<Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><CircularProgress /></Box>}>
          <KartScene code={state.code} net={net} players={state.players} slots={state.slots} meId={meId} racing={racing && driving} camMode={camMode} input={input} local={local} />
        </Suspense>

        {/* Position + lap */}
        <Box sx={{ position: 'absolute', top: 12, left: 12, display: 'flex', gap: 1, pointerEvents: 'none' }}>
          <Box sx={{ px: 1.75, py: 0.5, borderRadius: '16px', background: 'rgba(11,21,48,.78)', border: '1px solid rgba(255,255,255,.15)', textAlign: 'center' }}>
            <Typography sx={{ fontFamily: fonts.ui, fontSize: 10.5, letterSpacing: '.18em', color: 'rgba(255,255,255,.6)' }}>POS</Typography>
            <Typography sx={{ fontFamily: fonts.ui, fontWeight: 900, fontSize: { xs: 24, md: 32 }, lineHeight: 1, color: hud.rank === 1 ? colors.goldSoft : '#fff' }}>
              {myPlace ? ordinal(myPlace) : hud.rank ? ordinal(hud.rank) : '–'}<Box component="span" sx={{ fontSize: '0.5em', color: 'rgba(255,255,255,.6)' }}>/{hud.total || state.players.length}</Box>
            </Typography>
          </Box>
          <Box sx={{ px: 1.75, py: 0.5, borderRadius: '16px', background: 'rgba(11,21,48,.78)', border: '1px solid rgba(255,255,255,.15)', textAlign: 'center' }}>
            <Typography sx={{ fontFamily: fonts.ui, fontSize: 10.5, letterSpacing: '.18em', color: 'rgba(255,255,255,.6)' }}>LAP</Typography>
            <Typography sx={{ fontFamily: fonts.ui, fontWeight: 900, fontSize: { xs: 24, md: 32 }, lineHeight: 1, color: '#fff' }}>{hud.finished ? '🏁' : hud.lap}<Box component="span" sx={{ fontSize: '0.5em', color: 'rgba(255,255,255,.6)' }}>/{state.laps}</Box></Typography>
          </Box>
        </Box>

        {/* Timer + camera */}
        <Box sx={{ position: 'absolute', top: { xs: 80, md: 12 }, left: { xs: 12, md: '50%' }, transform: { xs: 'none', md: 'translateX(-50%)' }, display: 'flex', alignItems: 'center', gap: 1 }}>
          <RaceClock state={state} />
          <ButtonBase onClick={() => setCamMode((m) => (m === 'chase' ? 'overview' : 'chase'))} aria-label="Switch camera"
            sx={{ gap: 0.75, px: 1.5, height: 36, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 700, fontSize: 12.5, color: '#fff', background: 'rgba(11,21,48,.7)', border: '1px solid rgba(255,255,255,.15)' }}>
            {camMode === 'chase' ? <MapIcon size={15} /> : <Camera size={15} />} <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>{camMode === 'chase' ? 'Whole track' : 'Behind me'}</Box>
          </ButtonBase>
        </Box>

        {/* Mini-map */}
        <MiniMap dots={hud.dots} />

        {/* Feed */}
        <Box sx={{ position: 'absolute', top: { xs: 128, md: 190 }, right: 12, display: 'grid', gap: 0.5, justifyItems: 'end', pointerEvents: 'none', maxWidth: '46%' }}>
          <AnimatePresence initial={false} mode="popLayout">
            {feed.map((f) => (
              <motion.div key={f.id} layout initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
                <Box sx={{ px: 1.25, py: 0.4, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 700, fontSize: 12.5, color: '#fff', background: 'rgba(11,21,48,.72)', borderLeft: `3px solid ${f.color}`, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.text}</Box>
              </motion.div>
            ))}
          </AnimatePresence>
        </Box>

        {/* Personal moments */}
        <AnimatePresence>
          {flash && (
            <motion.div key={flash.id} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0, scale: 1.2 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              style={{ position: 'absolute', top: '26%', left: 0, right: 0, textAlign: 'center', pointerEvents: 'none' }}>
              <Typography sx={{ fontFamily: fonts.ui, fontWeight: 900, fontSize: { xs: 22, md: 34 }, color: flash.color, textShadow: '0 3px 14px rgba(0,0,0,.8)' }}>{flash.text}</Typography>
            </motion.div>
          )}
        </AnimatePresence>

        {!driving && (
          <Box sx={{ position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)', px: 2, py: 0.75, borderRadius: 999, background: 'rgba(11,21,48,.85)', border: '1px solid rgba(255,255,255,.25)', pointerEvents: 'none', whiteSpace: 'nowrap' }}>
            <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 13.5, color: '#fff' }}>👀 You’re driving in another tab. This one is just watching.</Typography>
          </Box>
        )}
        {racing && hud.wrongWay && (
          <Box sx={{ position: 'absolute', top: '40%', left: '50%', transform: 'translateX(-50%)', px: 3, py: 1, borderRadius: 999, background: 'rgba(200,40,55,.9)', border: '2px solid #fff', pointerEvents: 'none' }}>
            <Typography sx={{ fontFamily: fonts.ui, fontWeight: 900, fontSize: { xs: 18, md: 24 }, color: '#fff' }}>⛔ WRONG WAY! Turn around</Typography>
          </Box>
        )}
        {racing && order.length > 0 && !hud.finished && <Hurry endsAt={state.endsAt} />}

        {/* Speed + surface */}
        {racing && (
          <Box sx={{ position: 'absolute', bottom: touch ? 104 : 16, left: 16, pointerEvents: 'none' }}>
            <Typography sx={{ fontFamily: fonts.ui, fontWeight: 900, fontSize: { xs: 30, md: 42 }, lineHeight: 1, color: hud.boost ? '#6FF3FF' : '#fff', textShadow: '0 2px 10px rgba(0,0,0,.6)' }}>
              {hud.speed}<Box component="span" sx={{ fontSize: '0.4em', ml: 0.5, color: 'rgba(255,255,255,.7)' }}>km/h</Box>
            </Typography>
            <Typography sx={{ mt: 0.25, display: 'inline-block', px: 1, py: 0.2, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 700, fontSize: 12, color: '#fff', background: 'rgba(11,21,48,.7)' }}>
              {hud.boost ? '⚡ BOOST' : surface?.label ?? 'Road'}
            </Typography>
          </Box>
        )}

        {/* HIT button: lights up when a rival is close */}
        {racing && driving && !touch && (
          <ButtonBase onPointerDown={(e) => { e.preventDefault(); input.current.hit = true; }} disabled={!canHit} aria-label="Hit the nearest kart"
            sx={{ position: 'absolute', right: 20, bottom: 20, width: 112, height: 112, borderRadius: '50%', flexDirection: 'column', fontFamily: fonts.ui, fontWeight: 900, fontSize: 18, ...hitStyle(canHit, hud.cooldown) }}>
            <Zap size={26} />HIT!
            <Typography sx={{ fontSize: 11, fontWeight: 700, opacity: 0.9, maxWidth: 90 }} noWrap>{hud.cooldown < 1 ? 'Recharging' : hud.target ? hud.target : 'Get closer'}</Typography>
          </ButtonBase>
        )}

        {touch && racing && driving && <TouchControls input={input} canHit={canHit} cooldown={hud.cooldown} target={hud.target} />}
        <AnimatePresence>{state.phase === 'countdown' && <Lights key="cd" startsAt={state.startsAt} />}</AnimatePresence>
      </Box>
      {!touch && (
        <Typography sx={{ mt: 1.25, textAlign: 'center', fontSize: 13, color: 'rgba(245,235,214,.6)' }}>
          <b>W / ↑</b> gas · <b>S / ↓</b> brake and reverse · <b>A D / ← →</b> steer · <b>Space</b> or <b>F</b> to HIT when a rival is close · <b>C</b> camera · pass every 🚩 checkpoint in order
        </Typography>
      )}
    </Box>
  );
}

const hitStyle = (on: boolean, cooldown: number) => ({
  color: on ? '#3A0D06' : 'rgba(255,255,255,.75)',
  background: on ? 'radial-gradient(circle at 35% 30%, #FFE7A8, #FF7A2E 70%)' : `conic-gradient(rgba(255,122,46,.55) ${cooldown * 360}deg, rgba(11,21,48,.75) 0)`,
  border: `4px solid ${on ? '#FFF2C4' : 'rgba(255,255,255,.25)'}`,
  boxShadow: on ? '0 0 34px rgba(255,140,60,.85)' : '0 10px 30px rgba(0,0,0,.45)',
  transform: on ? 'scale(1.06)' : 'scale(1)',
  transition: 'transform .15s, box-shadow .15s',
  touchAction: 'none' as const,
  '&:active': { transform: 'scale(.92)' },
});

function RaceClock({ state }: { state: Exclude<KartState, { phase: 'final' }> }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(t); }, []);
  const ms = state.phase === 'racing' ? Math.max(0, now - state.startedAt) : 0;
  return (
    <Box sx={{ px: 1.75, height: 36, display: 'grid', placeItems: 'center', borderRadius: 999, background: 'rgba(11,21,48,.85)', border: '1px solid rgba(255,255,255,.15)' }}>
      <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800, fontSize: 16, color: '#fff', fontVariantNumeric: 'tabular-nums' }}>⏱ {raceTime(ms)}</Typography>
    </Box>
  );
}

function Hurry({ endsAt }: { endsAt: number }) {
  const left = useTimeLeft(endsAt);
  return (
    <Box sx={{ position: 'absolute', top: 60, left: '50%', transform: 'translateX(-50%)', px: 2, py: 0.5, borderRadius: 999, background: 'rgba(200,40,55,.85)', pointerEvents: 'none', whiteSpace: 'nowrap' }}>
      <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800, fontSize: 14, color: '#fff' }}>🏁 Winner is in! {Math.ceil(left / 1000)} s to finish</Typography>
    </Box>
  );
}

/** Track outline with every kart as a dot. */
const MAP = (() => {
  const T = KART_TRACK;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < T.x.length; i++) { minX = Math.min(minX, T.x[i]); maxX = Math.max(maxX, T.x[i]); minZ = Math.min(minZ, T.z[i]); maxZ = Math.max(maxZ, T.z[i]); }
  const pad = 14, w = maxX - minX + pad * 2, h = maxZ - minZ + pad * 2;
  const px = (x: number) => x - minX + pad, pz = (z: number) => maxZ - z + pad; // north up
  const d = T.x.filter((_, i) => i % 4 === 0).map((x, k) => `${k ? 'L' : 'M'}${px(x).toFixed(1)},${pz(T.z[k * 4]).toFixed(1)}`).join(' ') + ' Z';
  const g = KART_GATES[0];
  return { w, h, d, px, pz, start: { x: px(T.x[g]), z: pz(T.z[g]) } };
})();

function MiniMap({ dots }: { dots: Hud['dots'] }) {
  return (
    <Box sx={{ position: 'absolute', top: 12, right: 12, width: { xs: 112, md: 190 }, p: 0.75, borderRadius: '16px', background: 'rgba(11,21,48,.7)', border: '1px solid rgba(255,255,255,.15)', pointerEvents: 'none' }}>
      <svg viewBox={`0 0 ${MAP.w} ${MAP.h}`} width="100%" style={{ display: 'block' }} aria-hidden>
        <path d={MAP.d} fill="none" stroke="rgba(255,255,255,.25)" strokeWidth={16} strokeLinejoin="round" />
        <path d={MAP.d} fill="none" stroke="rgba(255,255,255,.85)" strokeWidth={3} strokeLinejoin="round" />
        <rect x={MAP.start.x - 5} y={MAP.start.z - 5} width={10} height={10} fill="#fff" stroke="#111" strokeWidth={2} />
        {dots.filter((d) => !d.me).map((d, i) => <circle key={i} cx={MAP.px(d.x)} cy={MAP.pz(d.z)} r={5.5} fill={d.color} stroke="#0B1530" strokeWidth={2} />)}
        {dots.filter((d) => d.me).map((d, i) => <circle key={`me${i}`} cx={MAP.px(d.x)} cy={MAP.pz(d.z)} r={8} fill="#FFD36B" stroke="#fff" strokeWidth={3} />)}
      </svg>
    </Box>
  );
}

/** Phones and tablets: steer with ◀ ▶ on the left; the kart drives itself forward; brake and HIT on the right. */
function TouchControls({ input, canHit, cooldown, target }: { input: React.MutableRefObject<KartInput>; canHit: boolean; cooldown: number; target: string | null }) {
  useEffect(() => { input.current.touchGas = true; return () => { input.current.touchGas = false; input.current.touchSteer = 0; input.current.touchBrake = false; }; }, [input]);
  const hold = (on: () => void, off: () => void) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.target as HTMLElement).setPointerCapture?.(e.pointerId); on(); },
    onPointerUp: off, onPointerCancel: off, onPointerLeave: off,
  });
  const pad = { width: 64, height: 64, borderRadius: '50%', color: '#fff', background: 'rgba(11,21,48,.6)', border: '2px solid rgba(255,255,255,.35)', touchAction: 'none' as const, '&:active': { background: 'rgba(255,255,255,.25)' } };
  return (
    <>
      <Box sx={{ position: 'absolute', left: 10, bottom: 18, display: 'flex', gap: 1.25 }}>
        <ButtonBase aria-label="Steer left" sx={pad} {...hold(() => { input.current.touchSteer = -1; }, () => { input.current.touchSteer = 0; })}><ChevronLeft size={34} /></ButtonBase>
        <ButtonBase aria-label="Steer right" sx={pad} {...hold(() => { input.current.touchSteer = 1; }, () => { input.current.touchSteer = 0; })}><ChevronRight size={34} /></ButtonBase>
      </Box>
      <Box sx={{ position: 'absolute', right: 10, bottom: 18, display: 'flex', alignItems: 'flex-end', gap: 1.25 }}>
        <ButtonBase aria-label="Brake" sx={{ ...pad, width: 58, height: 58, fontFamily: fonts.ui, fontWeight: 800, fontSize: 11 }} {...hold(() => { input.current.touchBrake = true; }, () => { input.current.touchBrake = false; })}>BRAKE</ButtonBase>
        <ButtonBase disabled={!canHit} aria-label="Hit the nearest kart" onPointerDown={(e) => { e.preventDefault(); input.current.hit = true; navigator.vibrate?.(15); }}
          sx={{ width: 88, height: 88, borderRadius: '50%', flexDirection: 'column', fontFamily: fonts.ui, fontWeight: 900, fontSize: 15, ...hitStyle(canHit, cooldown) }}>
          <Zap size={24} />HIT!
          <Typography sx={{ fontSize: 10, fontWeight: 700, maxWidth: 80 }} noWrap>{cooldown < 1 ? 'Recharging' : target ?? 'Get closer'}</Typography>
        </ButtonBase>
      </Box>
    </>
  );
}

/** Start lights: three reds, then green. */
function Lights({ startsAt }: { startsAt: number }) {
  const left = useTimeLeft(startsAt);
  const n = Math.ceil(left / 1000);
  const reds = Math.max(0, Math.min(3, 4 - n));
  const go = left <= 0;
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', alignContent: 'center', background: 'rgba(6,12,30,.35)', pointerEvents: 'none', textAlign: 'center' }}>
      <Box sx={{ display: 'flex', gap: { xs: 1.5, md: 2.5 }, p: { xs: 1.5, md: 2 }, borderRadius: '22px', background: '#121522', border: '3px solid #2A2F45', boxShadow: '0 20px 50px rgba(0,0,0,.6)' }}>
        {[0, 1, 2].map((k) => {
          const on = go || k < reds;
          const c = go ? '#3BE37A' : '#FF3B4E';
          return <Box key={k} sx={{ width: { xs: 46, md: 70 }, height: { xs: 46, md: 70 }, borderRadius: '50%', background: on ? c : '#2A2F45', boxShadow: on ? `0 0 30px ${c}` : 'inset 0 4px 10px rgba(0,0,0,.6)', transition: 'all .15s' }} />;
        })}
      </Box>
      <Typography sx={{ mt: 2, fontFamily: fonts.ui, fontWeight: 900, fontSize: { xs: 34, md: 56 }, color: '#fff', textShadow: '0 0 30px rgba(255,211,107,.8)' }}>{go ? 'GO!' : n > 3 ? 'Engines ready…' : String(n)}</Typography>
      <Typography sx={{ mt: 0.5, px: 2, fontFamily: fonts.ui, fontWeight: 700, fontSize: { xs: 13, md: 17 }, color: 'rgba(255,255,255,.85)' }}>Pass every 🚩 checkpoint · grab 🎁 gifts · bump rivals with HIT!</Typography>
    </motion.div>
  );
}

/** Short how-to for the lobby. */
export function KartRules() {
  const items = [
    ['🏁', 'First to finish wins', 'Race the laps. The first kart across the line wins; everyone else has 30 s to finish.'],
    ['🚩', 'Checkpoints', 'Drive through every arch in order (+10 each). Shortcuts don’t count.'],
    ['🎁', 'Gifts', 'Grab gifts on the track for +15. They come back a few seconds later.'],
    ['💥', 'Bump rivals', 'When someone is close, the HIT button lights up. Hit them and they spin out (+20).'],
    ['❄️', 'Know the ground', 'Snow slides, mud and sand slow you down, rocks shake you about. Cyan pads give a boost!'],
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

function KartFinal({ state, meId, isHost, onAgain }: { state: Extract<KartState, { phase: 'final' }>; meId: string; isHost: boolean; onAgain: () => void }) {
  const people = new Map(state.players.map((p) => [p.id, p]));
  const rows = state.results.filter((r) => people.has(r.id));
  const podium = rows.slice(0, 3);
  const mine = rows.find((r) => r.id === meId);
  const top = rows.slice(0, 12);
  if (mine && !top.includes(mine)) top.push(mine);
  const stat = (id: string) => state.stats[id] ?? { gates: 0, gifts: 0, hits: 0, spun: 0 };
  const winner = podium[0] ? people.get(podium[0].id) : null;
  return (
    <Box sx={{ textAlign: 'center' }}>
      <Confetti count={140} />
      <Typography sx={{ fontSize: 64, lineHeight: 1 }}>🏆</Typography>
      <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 34, md: 54 }, color: colors.goldSoft, lineHeight: 1.05 }}>
        {!winner ? 'Race over' : podium[0].finishMs === null ? `${winner.id === meId ? 'You' : winner.name} led the race!` : `${winner.id === meId ? 'You' : winner.name} ${winner.id === meId ? 'win' : 'wins'}!`}
      </Typography>
      <Typography sx={{ mt: 1, color: 'rgba(245,235,214,.8)', fontSize: 17 }}>
        {mine ? (mine.finishMs !== null ? `You finished ${ordinal(mine.place)} in ${raceTime(mine.finishMs)}.` : `You were ${ordinal(mine.place)} when the flag dropped.`) : 'Thanks for watching!'}
      </Typography>

      {/* Podium */}
      <Box sx={{ mt: 3, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: { xs: 1, md: 2 } }}>
        {[1, 0, 2].map((k) => {
          const r = podium[k];
          const p = r && people.get(r.id);
          if (!r || !p) return <Box key={k} sx={{ width: { xs: 96, md: 140 } }} />;
          const h = [150, 112, 86][k];
          const c = ['#F2C14E', '#C9D2E0', '#D08A4E'][k];
          return (
            <Box key={k} sx={{ width: { xs: 96, md: 140 }, display: 'grid', justifyItems: 'center', gap: 0.75 }}>
              <PersonAvatar person={p} size={k === 0 ? 56 : 46} />
              <Typography noWrap sx={{ maxWidth: '100%', fontWeight: 800, color: '#fff', fontSize: 14 }}>{p.id === meId ? 'You' : p.name}</Typography>
              <Box sx={{ width: '100%', height: h, borderRadius: '14px 14px 0 0', background: `linear-gradient(180deg, ${c}, ${c}88)`, display: 'grid', placeItems: 'center', boxShadow: `0 0 30px ${c}55` }}>
                <Box>
                  <Typography sx={{ fontFamily: fonts.ui, fontWeight: 900, fontSize: { xs: 30, md: 40 }, color: colors.night, lineHeight: 1 }}>{k + 1}</Typography>
                  <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 12, color: colors.night }}>{r.finishMs !== null ? raceTime(r.finishMs) : 'DNF'}</Typography>
                </Box>
              </Box>
            </Box>
          );
        })}
      </Box>

      <Box sx={{ mt: 3, mx: 'auto', maxWidth: 720, display: 'grid', gap: 0.75 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: '30px 1fr 78px repeat(3, 40px) 56px', gap: 1, px: 1.25, fontFamily: fonts.ui, fontSize: 11.5, fontWeight: 700, color: 'rgba(245,235,214,.6)', textAlign: 'right' }}>
          <span /><Box sx={{ textAlign: 'left' }}>Driver</Box><span>Time</span><span title="Checkpoints">🚩</span><span title="Gifts">🎁</span><span title="Hits landed">💥</span><span>Score</span>
        </Box>
        {top.map((r) => {
          const p = people.get(r.id)!;
          const s = stat(r.id);
          return (
            <Box key={r.id} sx={{ display: 'grid', gridTemplateColumns: '30px 1fr 78px repeat(3, 40px) 56px', gap: 1, alignItems: 'center', p: 1.25, borderRadius: '14px', textAlign: 'right', background: r.id === meId ? 'rgba(216,174,97,.2)' : 'rgba(255,255,255,.05)', borderLeft: `3px solid ${p.avatarColor}` }}>
              <Typography sx={{ fontWeight: 800, color: 'rgba(255,255,255,.7)', textAlign: 'left' }}>{r.place}</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                <PersonAvatar person={p} size={28} />
                <Typography noWrap sx={{ fontWeight: 600, textAlign: 'left' }}>{p.id === meId ? 'You' : p.name}</Typography>
              </Box>
              <Typography sx={{ fontVariantNumeric: 'tabular-nums', fontSize: 14 }}>{r.finishMs !== null ? raceTime(r.finishMs) : <Box component="span" sx={{ color: 'rgba(255,255,255,.5)' }}>{r.laps}/{state.laps} laps</Box>}</Typography>
              <Typography>{s.gates}</Typography><Typography>{s.gifts}</Typography><Typography>{s.hits}</Typography>
              <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800 }}>{p.score}</Typography>
            </Box>
          );
        })}
      </Box>
      <Typography sx={{ mt: 2.5, color: 'rgba(245,235,214,.7)' }}>{state.pointsAwarded ? 'Santa points awarded: 50 for 1st, 35 for 2nd, 25 for 3rd, 15 for finishing, 10 for racing.' : 'Adding up Santa points…'}</Typography>
      {isHost && <Button variant="gold" size="large" startIcon={<RotateCcw size={18} />} onClick={onAgain} sx={{ mt: 3 }}>Race again!</Button>}
      {!isHost && <Typography sx={{ mt: 2, fontSize: 13, color: 'rgba(245,235,214,.55)' }}><Flag size={13} style={{ verticalAlign: '-2px' }} /> The host can start a rematch.</Typography>}
    </Box>
  );
}
