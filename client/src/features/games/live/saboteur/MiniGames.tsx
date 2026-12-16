import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, ButtonBase, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { SabStation } from '@loons-santa/shared';
import { sfx } from '../quest/fx';
import { fonts } from '@/theme/tokens';

const HUD = { fontFamily: fonts.mono, letterSpacing: '.16em', textTransform: 'uppercase' as const };

/** A job's mini-game in a pop-up panel. onDone fires once it's finished. */
export function MiniGame({ station, onDone, onClose, fake }: { station: SabStation; onDone: () => void; onClose: () => void; fake?: boolean }) {
  const [finished, setFinished] = useState(false);
  const finish = () => { if (finished) return; setFinished(true); sfx.solved(); setTimeout(onDone, 700); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', inset: 0, zIndex: 30, display: 'grid', placeItems: 'center', background: 'rgba(3,6,18,.72)' }}>
      <motion.div initial={{ scale: 0.8, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }}>
        <Box sx={{ position: 'relative', width: { xs: '92vw', sm: 520 }, maxWidth: 560, p: { xs: 2, md: 3 }, borderRadius: '24px', background: 'linear-gradient(160deg, #2A1A3E, #0E1430)', border: '2px solid rgba(216,174,97,.5)', boxShadow: '0 30px 80px rgba(0,0,0,.7)' }}>
          <ButtonBase onClick={onClose} aria-label="Close" sx={{ position: 'absolute', top: 10, right: 10, width: 36, height: 36, borderRadius: '50%', background: 'rgba(255,255,255,.08)' }}><X size={18} /></ButtonBase>
          <Typography sx={{ ...HUD, fontSize: 11, color: '#FFD27A' }}>{fake ? 'Fake job (only you know)' : 'Workshop job'}</Typography>
          <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 26, color: '#fff', mb: 2 }}>{station.icon} {station.label}</Typography>
          {finished ? (
            <Box sx={{ textAlign: 'center', py: 5 }}>
              <motion.div initial={{ scale: 0 }} animate={{ scale: [0, 1.4, 1] }}><Typography sx={{ fontSize: 80 }}>✅</Typography></motion.div>
              <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 28, color: '#86EFAC' }}>Job done!</Typography>
            </Box>
          ) : (
            <Game station={station} done={finish} />
          )}
        </Box>
      </motion.div>
    </motion.div>
  );
}

function Game({ station, done }: { station: SabStation; done: () => void }) {
  switch (station.kind) {
    case 'timing': return <Timing station={station} done={done} />;
    case 'scrub': return <Scrub station={station} done={done} />;
    case 'sort': return <Sort station={station} done={done} />;
    case 'sequence': return <Sequence station={station} done={done} />;
    case 'match': return <Match station={station} done={done} />;
    case 'feed': return <Feed station={station} done={done} />;
    case 'wrap': return <Wrap station={station} done={done} />;
    default: return <Button variant="gold" onClick={done}>Done</Button>;
  }
}

// ——— Timing: stop the needle in the green zone, 3 times ———
function Timing({ station, done }: { station: SabStation; done: () => void }) {
  const [hits, setHits] = useState(0);
  const [zone, setZone] = useState(() => 0.25 + Math.random() * 0.5);
  const [shake, setShake] = useState(0);
  const needle = useRef(0);
  const [, force] = useState(0);
  useEffect(() => {
    let raf = 0; const t0 = performance.now();
    const loop = (t: number) => { needle.current = (Math.sin(((t - t0) / 1000) * (2.2 + hits * 0.6)) + 1) / 2; force((x) => x + 1); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [hits]);
  const width = 0.16;
  const press = () => {
    if (Math.abs(needle.current - zone) <= width / 2) {
      sfx.match();
      const n = hits + 1; setHits(n); setZone(0.2 + Math.random() * 0.6);
      if (n >= 3) done();
    } else { sfx.wrong(); setShake((s) => s + 1); }
  };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'Space') { e.preventDefault(); press(); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); });
  const ang = (v: number) => Math.PI + v * Math.PI;
  const pt = (v: number, r: number) => [150 + Math.cos(ang(v)) * r, 160 + Math.sin(ang(v)) * r];
  const [z1, z2] = [pt(zone - width / 2, 110), pt(zone + width / 2, 110)];
  const hint = { cookies: 'Take the cookies out when they’re golden!', stardust: 'Pour the stardust when the gauge is in the green!', stoke: 'Shovel coal at just the right moment!', stack: 'Drop each present when the crane is lined up!' }[station.id] ?? 'Hit it in the green zone!';
  return (
    <Box sx={{ textAlign: 'center' }}>
      <Typography sx={{ color: 'rgba(255,255,255,.75)', mb: 1 }}>{hint} ({hits}/3)</Typography>
      <motion.div key={shake} animate={shake ? { x: [0, -10, 10, -6, 0] } : {}}>
        <svg viewBox="0 0 300 180" style={{ width: '100%', maxWidth: 380 }}>
          <path d="M40 160 A110 110 0 0 1 260 160" stroke="#2A2A44" strokeWidth={26} fill="none" />
          <path d={`M${z1[0]} ${z1[1]} A110 110 0 0 1 ${z2[0]} ${z2[1]}`} stroke="#3FD48A" strokeWidth={26} fill="none" />
          <line x1={150} y1={160} x2={pt(needle.current, 120)[0]} y2={pt(needle.current, 120)[1]} stroke="#FFD27A" strokeWidth={6} strokeLinecap="round" />
          <circle cx={150} cy={160} r={14} fill="#FFD27A" />
          <text x={150} y={110} textAnchor="middle" fontSize={44}>{station.icon}</text>
        </svg>
      </motion.div>
      <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1, my: 1 }}>{[0, 1, 2].map((k) => <Box key={k} sx={{ width: 16, height: 16, borderRadius: '50%', background: k < hits ? '#3FD48A' : 'rgba(255,255,255,.12)' }} />)}</Box>
      <Button variant="gold" size="large" onClick={press} sx={{ minWidth: 180, fontSize: 20 }}>NOW! <Box component="span" sx={{ ml: 1, fontSize: 12, opacity: 0.7 }}>(space)</Box></Button>
    </Box>
  );
}

// ——— Scrub: rub away the dirt ———
function Scrub({ station, done }: { station: SabStation; done: () => void }) {
  const blobs0 = useMemo(() => Array.from({ length: 9 }, () => ({ x: 60 + Math.random() * 280, y: 50 + Math.random() * 150, r: 18 + Math.random() * 14 })), []);
  const [dirt, setDirt] = useState(() => blobs0.map(() => 1));
  const [down, setDown] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const finished = useRef(false);
  const rub = (e: React.PointerEvent) => {
    if (!down && e.pointerType !== 'mouse') return;
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 400, y = ((e.clientY - r.top) / r.height) * 250;
    setDirt((d) => {
      const next = d.map((v, i) => (Math.hypot(blobs0[i].x - x, blobs0[i].y - y) < blobs0[i].r + 20 ? Math.max(0, v - (down ? 0.16 : 0.06)) : v));
      if (next.some((v, i) => v === 0 && d[i] > 0)) sfx.tick();
      if (!finished.current && next.every((v) => v === 0)) { finished.current = true; done(); }
      return next;
    });
  };
  const left = dirt.filter((v) => v > 0).length;
  return (
    <Box sx={{ textAlign: 'center' }}>
      <Typography sx={{ color: 'rgba(255,255,255,.75)', mb: 1 }}>{station.id === 'brush' ? 'Brush the mud out of the reindeer’s fur!' : 'Scrub the sleigh until it shines!'} Rub with your mouse or finger. ({left} spots left)</Typography>
      <svg ref={svg} viewBox="0 0 400 250" style={{ width: '100%', borderRadius: 16, background: 'radial-gradient(circle, #3A4A7A, #151B3A)', cursor: 'grab', touchAction: 'none' }}
        onPointerDown={(e) => { setDown(true); rub(e); }} onPointerUp={() => setDown(false)} onPointerLeave={() => setDown(false)} onPointerMove={rub}>
        <text x={200} y={175} textAnchor="middle" fontSize={150}>{station.id === 'brush' ? '🦌' : '🛷'}</text>
        {blobs0.map((b, i) => dirt[i] > 0 && (
          <g key={i} opacity={dirt[i]}>
            <circle cx={b.x} cy={b.y} r={b.r} fill="#5A3A1A" />
            <circle cx={b.x - b.r * 0.4} cy={b.y - b.r * 0.3} r={b.r * 0.5} fill="#6B4A2A" />
            <circle cx={b.x + b.r * 0.5} cy={b.y + b.r * 0.4} r={b.r * 0.35} fill="#4A2A10" />
          </g>
        ))}
        {dirt.map((v, i) => v === 0 && <text key={`s${i}`} x={blobs0[i].x} y={blobs0[i].y} fontSize={18} textAnchor="middle">✨</text>)}
      </svg>
    </Box>
  );
}

// ——— Sort: send each item to the right bin ———
function Sort({ station, done }: { station: SabStation; done: () => void }) {
  const theme = station.id === 'lights'
    ? { items: [['💡', 'warm', '#FFB347'], ['💡', 'cool', '#5EEAD4']], bins: [['warm', '🔥 Warm lights'], ['cool', '❄️ Cool lights']], hint: 'Sort the bulbs by colour!' }
    : { items: [['✉️', 'nice', '#3FD48A'], ['✉️', 'naughty', '#FF4D5E']], bins: [['nice', '😇 Nice list'], ['naughty', '😈 Naughty list']], hint: 'Green stamp = Nice. Red stamp = Naughty.' };
  const queue = useMemo(() => Array.from({ length: 6 }, () => Math.floor(Math.random() * 2)), []);
  const [i, setI] = useState(0);
  const [shake, setShake] = useState(0);
  const pick = (bin: string) => {
    const it = theme.items[queue[i]];
    if (it[1] === bin) { sfx.pop(); if (i + 1 >= queue.length) done(); setI(i + 1); }
    else { sfx.wrong(); setShake((s) => s + 1); }
  };
  const it = theme.items[queue[Math.min(i, queue.length - 1)]];
  return (
    <Box sx={{ textAlign: 'center' }}>
      <Typography sx={{ color: 'rgba(255,255,255,.75)', mb: 1.5 }}>{theme.hint} ({i}/{queue.length})</Typography>
      <Box sx={{ height: 140, display: 'grid', placeItems: 'center' }}>
        <AnimatePresence mode="popLayout">
          <motion.div key={`${i}-${shake}`} initial={{ y: -60, opacity: 0 }} animate={shake ? { x: [0, -12, 12, -8, 0], y: 0, opacity: 1 } : { y: 0, opacity: 1 }} exit={{ scale: 0.3, opacity: 0 }}>
            <Box sx={{ position: 'relative', fontSize: 90, lineHeight: 1 }}>
              {it[0]}
              <Box sx={{ position: 'absolute', right: -6, top: 6, width: 28, height: 28, borderRadius: '6px', background: it[2], border: '3px solid #fff', boxShadow: `0 0 16px ${it[2]}` }} />
            </Box>
          </motion.div>
        </AnimatePresence>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, mt: 1 }}>
        {theme.bins.map(([id, label]) => (
          <ButtonBase key={id} onClick={() => pick(id)} sx={{ py: 3, borderRadius: '18px', fontFamily: fonts.ui, fontWeight: 800, fontSize: 18, color: '#fff', background: 'rgba(255,255,255,.06)', border: '2px dashed rgba(255,255,255,.3)', '&:hover': { background: 'rgba(255,255,255,.12)' } }}>{label}</ButtonBase>
        ))}
      </Box>
    </Box>
  );
}

// ——— Sequence: watch, then repeat ———
function Sequence({ station, done }: { station: SabStation; done: () => void }) {
  const icons = station.id === 'robot' ? ['🔩', '⚙️', '🔋', '🦾', '👀'] : station.id === 'stamp' ? ['⭐', '❄️', '🎄', '🔔', '🦌'] : ['🔴', '🟡', '🔵', '🟢', '⭐'];
  const seq = useMemo(() => Array.from({ length: 4 }, () => Math.floor(Math.random() * icons.length)), [icons.length]);
  const [showing, setShowing] = useState(true);
  const [lit, setLit] = useState<number | null>(null);
  const [pos, setPos] = useState(0);
  const [round, setRound] = useState(0);
  useEffect(() => {
    setShowing(true); setPos(0);
    const timers = seq.map((b, k) => [setTimeout(() => { setLit(b); sfx.bell(b % 4); }, 600 + k * 750), setTimeout(() => setLit(null), 600 + k * 750 + 450)]).flat();
    timers.push(setTimeout(() => setShowing(false), 600 + seq.length * 750));
    return () => timers.forEach(clearTimeout);
  }, [seq, round]);
  const press = (b: number) => {
    if (showing) return;
    setLit(b); setTimeout(() => setLit(null), 200);
    if (seq[pos] === b) { sfx.bell(b % 4); if (pos + 1 >= seq.length) done(); else setPos(pos + 1); }
    else { sfx.wrong(); setRound((r) => r + 1); }
  };
  const verb = station.id === 'robot' ? 'Add the parts' : station.id === 'stamp' ? 'Stamp the letters' : 'Hang the decorations';
  return (
    <Box sx={{ textAlign: 'center' }}>
      <Typography sx={{ color: showing ? '#FFD27A' : 'rgba(255,255,255,.75)', mb: 2, fontWeight: 700 }}>{showing ? 'Watch carefully…' : `${verb} in the same order! (${pos}/${seq.length})`}</Typography>
      <Box sx={{ display: 'flex', justifyContent: 'center', gap: { xs: 1, sm: 1.5 }, flexWrap: 'wrap' }}>
        {icons.map((ic, b) => (
          <ButtonBase key={b} onClick={() => press(b)} sx={{ width: { xs: 62, sm: 80 }, height: { xs: 62, sm: 80 }, borderRadius: '20px', fontSize: { xs: 32, sm: 40 }, transition: 'all .12s', transform: lit === b ? 'scale(1.15)' : 'none', background: lit === b ? 'rgba(255,210,122,.45)' : 'rgba(255,255,255,.06)', border: `2px solid ${lit === b ? '#FFD27A' : 'rgba(255,255,255,.15)'}`, boxShadow: lit === b ? '0 0 30px #FFD27A' : 'none' }}>{ic}</ButtonBase>
        ))}
      </Box>
    </Box>
  );
}

// ——— Match: paint each item its colour ———
const PAINTS = ['#E5484D', '#3FAE7A', '#4F8FE3', '#F5B841'];
function Match({ station, done }: { station: SabStation; done: () => void }) {
  const want = useMemo(() => [0, 1, 2, 3].sort(() => Math.random() - 0.5), []);
  const [have, setHave] = useState<(number | null)[]>([null, null, null, null]);
  const [brush, setBrush] = useState<number | null>(null);
  const soldiers = station.id === 'paint';
  const paint = (k: number) => {
    if (brush === null || have[k] !== null) return;
    if (brush !== want[k]) { sfx.wrong(); return; }
    sfx.pop();
    const next = have.map((v, i) => (i === k ? brush : v));
    setHave(next);
    if (next.every((v) => v !== null)) done();
  };
  return (
    <Box sx={{ textAlign: 'center' }}>
      <Typography sx={{ color: 'rgba(255,255,255,.75)', mb: 1.5 }}>Pick a colour, then paint each {soldiers ? 'soldier' : 'bauble'} to match its outline.</Typography>
      <svg viewBox="0 0 400 170" style={{ width: '100%' }}>
        {want.map((w, k) => {
          const x = 60 + k * 93, fill = have[k] !== null ? PAINTS[have[k]!] : '#2A2A44';
          return (
            <g key={k} style={{ cursor: 'pointer' }} onClick={() => paint(k)}>
              {soldiers ? (
                <g>
                  <rect x={x - 22} y={20} width={44} height={36} rx={6} fill="#1A1A22" stroke={PAINTS[w]} strokeWidth={4} strokeDasharray={have[k] === null ? '6 4' : undefined} />
                  <circle cx={x} cy={72} r={16} fill="#F7D6B4" />
                  <rect x={x - 24} y={88} width={48} height={56} rx={8} fill={fill} stroke={PAINTS[w]} strokeWidth={4} strokeDasharray={have[k] === null ? '6 4' : undefined} />
                  <line x1={x - 24} y1={110} x2={x + 24} y2={110} stroke="#fff" strokeWidth={3} />
                </g>
              ) : (
                <g>
                  <rect x={x - 6} y={28} width={12} height={12} fill="#D8AE61" />
                  <circle cx={x} cy={90} r={44} fill={fill} stroke={PAINTS[w]} strokeWidth={5} strokeDasharray={have[k] === null ? '8 6' : undefined} />
                  <ellipse cx={x - 14} cy={74} rx={10} ry={6} fill="#fff" opacity=".35" />
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1.5, mt: 1 }}>
        {PAINTS.map((c, i) => (
          <ButtonBase key={c} onClick={() => setBrush(i)} aria-label={`Colour ${i + 1}`} sx={{ width: 54, height: 54, borderRadius: '50%', background: c, border: `4px solid ${brush === i ? '#fff' : 'transparent'}`, boxShadow: brush === i ? `0 0 20px ${c}` : 'none', transform: brush === i ? 'scale(1.12)' : 'none', transition: 'all .15s' }} />
        ))}
      </Box>
    </Box>
  );
}

// ——— Feed: give everyone what they need ———
function Feed({ station, done }: { station: SabStation; done: () => void }) {
  const letters = station.id === 'letters';
  const [need, setNeed] = useState([2, 2, 2, 2]);
  const [flying, setFlying] = useState<{ k: number; id: number } | null>(null);
  const give = (k: number) => {
    if (need[k] <= 0) return;
    sfx.pop();
    setFlying({ k, id: Date.now() });
    const next = need.map((v, i) => (i === k ? v - 1 : v));
    setNeed(next);
    if (next.every((v) => v === 0)) done();
  };
  return (
    <Box sx={{ textAlign: 'center' }}>
      <Typography sx={{ color: 'rgba(255,255,255,.75)', mb: 1.5 }}>{letters ? 'Post 2 letters into each of Santa’s mailboxes!' : 'Give each hungry reindeer 2 carrots!'}</Typography>
      <Box sx={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1 }}>
        {need.map((n, k) => (
          <ButtonBase key={k} onClick={() => give(k)} sx={{ flexDirection: 'column', py: 2, borderRadius: '18px', background: n === 0 ? 'rgba(63,212,138,.15)' : 'rgba(255,255,255,.05)', border: `2px solid ${n === 0 ? '#3FD48A' : 'rgba(255,255,255,.12)'}` }}>
            <Box sx={{ height: 28, fontSize: 20 }}>{n > 0 ? Array.from({ length: n }, () => (letters ? '✉️' : '🥕')).join('') : '💚'}</Box>
            <motion.div animate={flying?.k === k ? { scale: [1, 1.25, 1], rotate: [0, -8, 8, 0] } : {}} key={flying?.k === k ? flying.id : 'idle'}>
              <Box sx={{ fontSize: 50, filter: n > 0 ? 'none' : 'drop-shadow(0 0 10px #3FD48A)' }}>{letters ? '📮' : '🦌'}</Box>
            </motion.div>
          </ButtonBase>
        ))}
      </Box>
    </Box>
  );
}

// ——— Wrap: do the steps in order ———
function Wrap({ station, done }: { station: SabStation; done: () => void }) {
  const cocoa = station.id === 'cocoa';
  const steps = cocoa ? [['☕', 'Mug'], ['🍫', 'Cocoa'], ['🥛', 'Hot milk'], ['🍡', 'Marshmallows']] : [['📦', 'Box'], ['🧻', 'Paper'], ['🎗️', 'Ribbon'], ['🎀', 'Bow']];
  const order = useMemo(() => steps.map((_, i) => i).sort(() => Math.random() - 0.5), [steps.length]);
  const [at, setAt] = useState(0);
  const [shake, setShake] = useState(0);
  const press = (i: number) => {
    if (i !== at) { sfx.wrong(); setShake((s) => s + 1); return; }
    sfx.pop();
    if (at + 1 >= steps.length) done();
    setAt(at + 1);
  };
  return (
    <Box sx={{ textAlign: 'center' }}>
      <Typography sx={{ color: 'rgba(255,255,255,.75)', mb: 1 }}>{cocoa ? 'Make the cocoa in the right order: mug, cocoa, milk, then marshmallows!' : 'Wrap it in order: box, paper, ribbon, then the bow!'}</Typography>
      <motion.div key={shake} animate={shake ? { x: [0, -10, 10, -6, 0] } : {}}>
        <Box sx={{ height: 120, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 0.5, fontSize: 64 }}>
          {steps.slice(0, at).map(([ic], k) => <motion.span key={k} initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>{ic}</motion.span>)}
          {at === 0 && <Typography sx={{ alignSelf: 'center', color: 'rgba(255,255,255,.35)' }}>(empty table)</Typography>}
        </Box>
      </motion.div>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1, mt: 1.5 }}>
        {order.map((i) => (
          <ButtonBase key={i} onClick={() => press(i)} disabled={i < at} sx={{ flexDirection: 'column', py: 1.5, borderRadius: '16px', opacity: i < at ? 0.25 : 1, background: 'rgba(255,255,255,.06)', border: '2px solid rgba(255,255,255,.12)' }}>
            <Box sx={{ fontSize: 36 }}>{steps[i][0]}</Box>
            <Typography sx={{ fontSize: 13, fontWeight: 700 }}>{steps[i][1]}</Typography>
          </ButtonBase>
        ))}
      </Box>
    </Box>
  );
}
