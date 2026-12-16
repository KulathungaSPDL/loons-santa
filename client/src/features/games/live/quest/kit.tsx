import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { fonts } from '@/theme/tokens';

export const NEON = { cyan: '#5EEAD4', violet: '#A78BFA', pink: '#F472B6', ice: '#BFE9FF', ember: '#FFB347' };
export const HUD = { fontFamily: fonts.mono, letterSpacing: '.18em', textTransform: 'uppercase' as const };
export type Q = (type: string, extra?: object) => Promise<unknown>;

/** The game stage: a framed, responsive SVG scene with an optional guide and a heading strip. */
export function Stage({ over, title, children, guide, footer, shake = 0, tint = NEON.violet, vb = '0 0 1000 680' }: {
  over: string; title: string; children: React.ReactNode; guide?: React.ReactNode; footer?: React.ReactNode; shake?: number; tint?: string; vb?: string;
}) {
  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 2, mb: 1.25, flexWrap: 'wrap' }}>
        <Box>
          <Typography sx={{ ...HUD, fontSize: 11, color: NEON.pink }}>{over}</Typography>
          <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 26, md: 34 }, color: '#fff', lineHeight: 1.05, textShadow: `0 0 30px ${tint}88` }}>{title}</Typography>
        </Box>
      </Box>
      <motion.div key={shake} animate={shake ? { x: [0, -12, 11, -8, 6, -3, 0] } : {}} transition={{ duration: 0.45 }}>
        <Box sx={{ position: 'relative', borderRadius: { xs: '18px', md: '26px' }, overflow: 'hidden', border: `2px solid ${tint}66`, boxShadow: `0 0 0 6px rgba(5,8,22,.6), 0 30px 90px -30px ${tint}, inset 0 0 60px rgba(0,0,0,.5)`, background: '#050816', userSelect: 'none', touchAction: 'manipulation' }}>
          <svg viewBox={vb} style={{ display: 'block', width: '100%', height: 'auto' }}>{children}</svg>
          {guide}
        </Box>
      </motion.div>
      {footer && <Box sx={{ mt: 2 }}>{footer}</Box>}
    </Box>
  );
}

// ——— Particles ———

export interface Burst { id: number; x: number; y: number; color: string; kind: 'shards' | 'sparks' | 'notes' | 'drops' | 'stars' }

export function useBursts() {
  const [items, setItems] = useState<Burst[]>([]);
  const next = useRef(1);
  const fire = useCallback((x: number, y: number, color: string, kind: Burst['kind'] = 'sparks') => {
    const id = next.current++;
    setItems((xs) => [...xs.slice(-14), { id, x, y, color, kind }]);
    setTimeout(() => setItems((xs) => xs.filter((b) => b.id !== id)), 1400);
  }, []);
  return [items, fire] as const;
}

export function Bursts({ items }: { items: Burst[] }) {
  return <g pointerEvents="none">{items.map((b) => <BurstFx key={b.id} b={b} />)}</g>;
}

function BurstFx({ b }: { b: Burst }) {
  const parts = useMemo(() => Array.from({ length: b.kind === 'notes' ? 6 : 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2 + Math.random() * 0.5;
    const d = 50 + Math.random() * 90;
    return { dx: Math.cos(a) * d, dy: b.kind === 'notes' || b.kind === 'stars' ? -60 - Math.random() * 140 : Math.sin(a) * d + (b.kind === 'drops' ? 60 : 0), rot: Math.random() * 360, s: 0.6 + Math.random() * 0.8, delay: Math.random() * 0.12, dxN: (Math.random() - 0.5) * 120 };
  }), [b.kind]);
  return (
    <g transform={`translate(${b.x} ${b.y})`}>
      {parts.map((p, i) => (
        <motion.g key={i} initial={{ x: 0, y: 0, opacity: 1, scale: p.s, rotate: 0 }} animate={{ x: b.kind === 'notes' ? p.dxN : p.dx, y: p.dy, opacity: 0, rotate: p.rot }} transition={{ duration: 1.1, delay: p.delay, ease: 'easeOut' }}>
          {b.kind === 'shards' && <polygon points="0,-10 5,0 0,12 -4,1" fill={b.color} stroke="#fff" strokeOpacity=".7" strokeWidth={1} />}
          {b.kind === 'sparks' && <circle r={4} fill={b.color} style={{ filter: `drop-shadow(0 0 6px ${b.color})` }} />}
          {b.kind === 'drops' && <ellipse rx={3} ry={6} fill={b.color} opacity={0.9} />}
          {b.kind === 'stars' && <text fontSize={20} textAnchor="middle" fill={b.color}>✦</text>}
          {b.kind === 'notes' && <text fontSize={30} textAnchor="middle" fill={b.color} style={{ filter: `drop-shadow(0 0 6px ${b.color})` }}>{i % 2 ? '♪' : '♫'}</text>}
        </motion.g>
      ))}
      <motion.circle r={10} fill="none" stroke={b.color} strokeWidth={3} initial={{ r: 10, opacity: 0.9 }} animate={{ r: 90, opacity: 0 }} transition={{ duration: 0.7 }} />
    </g>
  );
}

// ——— Ambient ———

/** Falling snow inside a scene. */
export function SceneSnow({ n = 40, w = 1000, h = 680, color = '#fff' }: { n?: number; w?: number; h?: number; color?: string }) {
  const flakes = useMemo(() => Array.from({ length: n }, () => ({ x: Math.random() * w, r: 1 + Math.random() * 2.6, d: 6 + Math.random() * 8, delay: -Math.random() * 14, drift: (Math.random() - 0.5) * 80 })), [n, w]);
  return (
    <g pointerEvents="none">
      {flakes.map((f, i) => (
        <motion.circle key={i} cx={f.x} r={f.r} fill={color} opacity={0.75} initial={{ cy: -10, x: 0 }} animate={{ cy: h + 10, x: f.drift }} transition={{ duration: f.d, delay: f.delay, repeat: Infinity, ease: 'linear' }} />
      ))}
    </g>
  );
}

export function Stars({ n = 50, w = 1000, h = 300 }: { n?: number; w?: number; h?: number }) {
  const stars = useMemo(() => Array.from({ length: n }, (_, i) => ({ x: (i * 197) % w, y: (i * 89) % h, r: i % 5 === 0 ? 1.8 : 1, d: 1.5 + (i % 4) })), [n, w, h]);
  return <g pointerEvents="none">{stars.map((s, i) => <motion.circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: s.d, repeat: Infinity, delay: i * 0.13 }} />)}</g>;
}

/** Flickering flame, drawn at (x, y) = base of the flame. */
export function Flame({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} pointerEvents="none">
      <motion.ellipse cx={0} cy={-30} rx={55} ry={55} fill="url(#flameGlow)" animate={{ opacity: [0.55, 0.8, 0.6, 0.75] }} transition={{ duration: 0.9, repeat: Infinity }} />
      <motion.path d="M0 -46 C 14 -28, 16 -10, 0 0 C -16 -10, -14 -28, 0 -46 Z" fill="#FF8A1F" animate={{ scaleY: [1, 1.15, 0.92, 1.08, 1], scaleX: [1, 0.92, 1.05, 0.95, 1] }} transition={{ duration: 0.6, repeat: Infinity }} style={{ originX: 0.5, originY: 1 }} />
      <motion.path d="M0 -30 C 7 -20, 8 -8, 0 0 C -8 -8, -7 -20, 0 -30 Z" fill="#FFE27A" animate={{ scaleY: [1, 1.2, 0.9, 1] }} transition={{ duration: 0.45, repeat: Infinity }} style={{ originX: 0.5, originY: 1 }} />
    </g>
  );
}

/** Put once per scene: shared gradients used by Flame and friends. */
export function SharedDefs() {
  return (
    <defs>
      <radialGradient id="flameGlow"><stop offset="0" stopColor="#FFB347" stopOpacity=".55" /><stop offset="1" stopColor="#FFB347" stopOpacity="0" /></radialGradient>
      <filter id="softGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      <filter id="bigGlow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="14" /></filter>
    </defs>
  );
}

// ——— Pip, the snow owl guide ———

/** Pip sits in a corner of every scene and comments on what the team does. */
export function Guide({ line, mood = 'idle', side = 'left' }: { line: string | null; mood?: 'idle' | 'happy' | 'oops' | 'wow'; side?: 'left' | 'right' }) {
  return (
    <Box sx={{ position: 'absolute', bottom: { xs: 4, md: 10 }, [side]: { xs: 4, md: 10 }, display: 'flex', alignItems: side === 'left' ? 'flex-start' : 'flex-end', flexDirection: 'column-reverse', gap: 0.5, pointerEvents: 'none', width: { xs: '46%', md: '25%' } }}>
      <motion.div animate={mood === 'happy' || mood === 'wow' ? { y: [0, -18, 0, -10, 0] } : mood === 'oops' ? { rotate: [0, -12, 10, -6, 0] } : { y: [0, -3, 0] }} transition={mood === 'idle' ? { duration: 2.6, repeat: Infinity } : { duration: 0.7 }} key={`${mood}${line}`}>
        <Owl mood={mood} />
      </motion.div>
      <AnimatePresence mode="wait">
        {line && (
          <motion.div key={line} initial={{ opacity: 0, scale: 0.6, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ type: 'spring', stiffness: 380, damping: 22 }}
            style={{ transformOrigin: side === 'left' ? 'bottom left' : 'bottom right' }}>
            <Box sx={{ display: { xs: 'none', sm: 'block' }, position: 'relative', px: { xs: 1, md: 1.5 }, py: { xs: 0.5, md: 0.85 }, borderRadius: '14px', background: '#FFFDF6', color: '#1B1A33', fontFamily: fonts.ui, fontWeight: 700, fontSize: { xs: 10.5, md: 13 }, lineHeight: 1.3, boxShadow: '0 8px 24px rgba(0,0,0,.45)', border: '2px solid #1B1A33',
              '&::after': { content: '""', position: 'absolute', bottom: -9, [side]: 22, width: 14, height: 14, background: '#FFFDF6', borderRight: '2px solid #1B1A33', borderBottom: '2px solid #1B1A33', transform: 'rotate(45deg)' } }}>{line}</Box>
          </motion.div>
        )}
      </AnimatePresence>
    </Box>
  );
}

function Owl({ mood }: { mood: string }) {
  const eye = mood === 'happy' ? 'happy' : mood === 'oops' ? 'oops' : 'open';
  return (
    <Box component="svg" viewBox="0 0 100 110" sx={{ width: { xs: 40, md: 64 }, height: 'auto', filter: 'drop-shadow(0 6px 10px rgba(0,0,0,.5))' }}>
      <ellipse cx={50} cy={66} rx={36} ry={40} fill="#F4F7FF" stroke="#1B1A33" strokeWidth={3} />
      <path d="M18 40 L 26 14 L 38 32 Z M82 40 L 74 14 L 62 32 Z" fill="#F4F7FF" stroke="#1B1A33" strokeWidth={3} strokeLinejoin="round" />
      <ellipse cx={50} cy={80} rx={20} ry={20} fill="#DCE6FA" />
      {[0, 1, 2].map((i) => <path key={i} d={`M${40 + i * 7} ${74 + (i % 2) * 8} q 3 4 6 0`} stroke="#9AAAD0" strokeWidth={2} fill="none" />)}
      {/* scarf */}
      <path d="M20 56 Q 50 70 80 56 L 80 64 Q 50 78 20 64 Z" fill="#D94557" stroke="#1B1A33" strokeWidth={2} />
      <path d="M68 62 L 74 84 L 64 82 Z" fill="#D94557" stroke="#1B1A33" strokeWidth={2} />
      {[36, 64].map((x) => (
        <g key={x}>
          <circle cx={x} cy={44} r={12} fill="#fff" stroke="#1B1A33" strokeWidth={3} />
          {eye === 'open' && <motion.circle cx={x} cy={45} r={6} fill="#1B1A33" animate={{ scaleY: [1, 1, 0.1, 1] }} transition={{ duration: 4, repeat: Infinity, times: [0, 0.9, 0.95, 1] }} />}
          {eye === 'happy' && <path d={`M${x - 7} 47 q 7 -9 14 0`} stroke="#1B1A33" strokeWidth={3.5} fill="none" strokeLinecap="round" />}
          {eye === 'oops' && <path d={`M${x - 5} 40 l 10 10 M${x + 5} 40 l -10 10`} stroke="#1B1A33" strokeWidth={3} strokeLinecap="round" />}
        </g>
      ))}
      <path d="M46 54 L 54 54 L 50 62 Z" fill="#F5B841" stroke="#1B1A33" strokeWidth={2} strokeLinejoin="round" />
      <path d="M38 104 l -4 6 M44 105 l 0 6 M62 104 l 4 6 M56 105 l 0 6" stroke="#F5B841" strokeWidth={3} strokeLinecap="round" />
    </Box>
  );
}

/** Keeps Pip's current line and mood; lines fade back to idle after a while. */
export function useGuide(initial: string) {
  const [state, setState] = useState<{ line: string | null; mood: 'idle' | 'happy' | 'oops' | 'wow' }>({ line: initial, mood: 'idle' });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { timer.current = setTimeout(() => setState((s) => (s.line === initial ? { line: null, mood: 'idle' } : s)), 6000); return () => clearTimeout(timer.current); }, [initial]);
  const say = useCallback((line: string, mood: 'idle' | 'happy' | 'oops' | 'wow' = 'idle', ms = 3200) => {
    setState({ line, mood });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState((s) => ({ ...s, mood: 'idle', line: null })), ms);
  }, []);
  return [state, say] as const;
}

export const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
