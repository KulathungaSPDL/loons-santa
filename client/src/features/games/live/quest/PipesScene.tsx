import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { QuestView } from '@loons-santa/shared';
import { Bursts, Guide, SceneSnow, SharedDefs, Stage, pick, useBursts, useGuide, type Q } from './kit';
import { AnswerBox } from './AnswerBox';
import { sfx } from './fx';

type V = Extract<QuestView, { kind: 'pipes' }>;
const T = 88, GX = 280, GY = 120;
const ENDS: Record<number, [number, number]> = { 1: [0, -T / 2], 2: [T / 2, 0], 4: [0, T / 2], 8: [-T / 2, 0] };

export function PipesScene({ v, quest, solved }: { v: V; quest: Q; solved: boolean }) {
  const [guide, say] = useGuide('Water comes in on the left. Click pipes to turn them!');
  const [bursts, fire] = useBursts();
  const [shake, setShake] = useState(0);
  const prevLit = useRef(v.tiles.filter((t) => t.lit).length);
  const prevConnected = useRef(v.connected);
  const connected = v.connected || solved;

  useEffect(() => {
    const lit = v.tiles.filter((t) => t.lit).length;
    if (lit > prevLit.current + 1) { sfx.splash(); if (lit >= 6 && !v.connected) say(pick(['It’s flowing further!', 'Nice! Keep it going!', 'Splish splash!']), 'happy', 2000); }
    prevLit.current = lit;
    if (v.connected && !prevConnected.current) {
      sfx.solved();
      fire(GX + 5 * T + 60, GY + (v.startRow + 0.5) * T, '#7FD8FF', 'drops');
      say('The water flows! Read the glowing letters in order!', 'wow', 6000);
    }
    prevConnected.current = v.connected;
  }, [v.tiles, v.connected, v.startRow, fire, say]);

  const rotate = (i: number) => { sfx.clunk(); quest('rotate', { i }).catch(() => {}); };

  return (
    <Stage over="Puzzle 2 · Glacier Pipes" title="Unfreeze the glacier pipes" tint="#6FD3FF" shake={shake}
      guide={<Guide line={guide.line} mood={guide.mood} side="left" />}
      footer={<AnswerBox quest={quest} label="Speak the word" placeholder={connected ? 'The word the water spells' : 'Get the water flowing first…'} disabled={!connected} onWrong={() => { setShake((s) => s + 1); sfx.wrong(); say('Not that word… read the letters the water reaches, in order!', 'oops'); }} />}>
      <SharedDefs />
      <defs>
        <linearGradient id="pCave" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#06132E" /><stop offset="1" stopColor="#123A63" /></linearGradient>
        <linearGradient id="pCopper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F0B27A" /><stop offset=".5" stopColor="#B8692E" /><stop offset="1" stopColor="#6B3410" /></linearGradient>
        <linearGradient id="pFall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E9FAFF" /><stop offset="1" stopColor="#5EC8FF" /></linearGradient>
        <radialGradient id="pTile" cx=".5" cy=".4"><stop offset="0" stopColor="#1E3F6E" /><stop offset="1" stopColor="#0D2141" /></radialGradient>
      </defs>
      <rect width={1000} height={680} fill="url(#pCave)" />
      {/* cave walls + stalactites + crystals */}
      <path d="M0 0 L1000 0 L1000 60 Q 900 110 820 70 Q 700 120 600 60 Q 480 110 380 60 Q 260 110 160 70 Q 80 100 0 60 Z" fill="#0A1B3A" />
      {Array.from({ length: 18 }, (_, k) => { const x = 20 + k * 56, l = 30 + ((k * 29) % 50); return <path key={k} d={`M${x - 14} 60 L${x} ${60 + l} L${x + 14} 60 Z`} fill="#9FDCF7" opacity={0.6} />; })}
      {[[60, 600], [930, 620], [120, 640], [880, 560]].map(([x, y], k) => <g key={k} opacity={0.8}><path d={`M${x} ${y} l 16 -60 l 16 60 Z M${x + 20} ${y} l 12 -40 l 12 40 Z`} fill="#6FD3FF" filter="url(#softGlow)" /></g>)}
      <path d="M0 640 Q 500 600 1000 640 L1000 680 L0 680 Z" fill="#DDEFFF" />

      {/* source: frozen waterfall on the left */}
      <rect x={110} y={60} width={110} height={GY + (v.startRow + 0.5) * T - 40} fill="url(#pFall)" opacity={0.85} />
      {Array.from({ length: 6 }, (_, k) => <motion.line key={k} x1={122 + k * 18} x2={122 + k * 18} y1={60} y2={GY + (v.startRow + 0.5) * T - 30} stroke="#fff" strokeWidth={3} strokeDasharray="14 20" animate={{ strokeDashoffset: [0, -68] }} transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }} opacity={0.7} />)}
      <rect x={100} y={GY + (v.startRow + 0.5) * T - 46} width={190} height={46} rx={10} fill="url(#pCopper)" />
      <rect x={GX - 20} y={GY + (v.startRow + 0.5) * T - 13} width={30} height={26} fill="#5EC8FF" />
      <motion.path d={`M${GX - 30} ${GY + (v.startRow + 0.5) * T - 18} l 18 18 l -18 18`} stroke="#fff" strokeWidth={5} fill="none" strokeLinecap="round" animate={{ x: [0, 8, 0] }} transition={{ duration: 0.8, repeat: Infinity }} />

      {/* the pipe grid */}
      <rect x={GX - 14} y={GY - 14} width={5 * T + 28} height={5 * T + 28} rx={18} fill="#081A36" stroke="#3E7CB8" strokeWidth={3} />
      {v.tiles.map((t, i) => {
        const r = Math.floor(i / v.size), c = i % v.size;
        const x = GX + c * T + T / 2, y = GY + r * T + T / 2;
        const lit = t.lit || solved;
        return (
          <g key={i} transform={`translate(${x} ${y})`} style={{ cursor: solved ? 'default' : 'pointer' }} onClick={() => !solved && rotate(i)}>
            <rect x={-T / 2 + 3} y={-T / 2 + 3} width={T - 6} height={T - 6} rx={12} fill="url(#pTile)" stroke={lit ? '#5EC8FF' : '#1E3F6E'} strokeWidth={2} />
            <motion.g key={t.open} initial={{ rotate: -90 }} animate={{ rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }}>
              <rect x={-T / 2} y={-T / 2} width={T} height={T} fill="transparent" />
              {[1, 2, 4, 8].filter((b) => t.open & b).map((b) => (
                <g key={b}>
                  <line x1={0} y1={0} x2={ENDS[b][0]} y2={ENDS[b][1]} stroke="url(#pCopper)" strokeWidth={26} strokeLinecap="butt" />
                  <line x1={0} y1={0} x2={ENDS[b][0]} y2={ENDS[b][1]} stroke={lit ? '#5EC8FF' : '#2A1608'} strokeWidth={13} />
                  {lit && <line x1={0} y1={0} x2={ENDS[b][0]} y2={ENDS[b][1]} stroke="#E9FAFF" strokeWidth={5} strokeDasharray="8 10"><animate attributeName="stroke-dashoffset" from="36" to="0" dur="0.5s" repeatCount="indefinite" /></line>}
                  <rect x={ENDS[b][0] * 0.82 - 9} y={ENDS[b][1] * 0.82 - 9} width={18} height={18} rx={3} fill="#8A4A1E" transform={`rotate(${b === 1 || b === 4 ? 0 : 0})`} opacity={0.9} />
                </g>
              ))}
            </motion.g>
            {t.letter ? (
              <g>
                {lit && <circle r={30} fill="#5EC8FF" opacity={0.45} filter="url(#softGlow)" />}
                <circle r={22} fill={lit ? '#0E4A6E' : '#7A1E1E'} stroke={lit ? '#E9FAFF' : '#F0B27A'} strokeWidth={3} />
                {[0, 1, 2, 3, 4, 5].map((k) => <line key={k} x1={0} y1={0} x2={Math.cos(k * 1.047) * 22} y2={Math.sin(k * 1.047) * 22} stroke={lit ? '#5EC8FF' : '#B8692E'} strokeWidth={2} opacity={0.5} />)}
                <text y={9} textAnchor="middle" fontSize={26} fontWeight={900} fontFamily="Inter, sans-serif" fill="#fff">{t.letter}</text>
              </g>
            ) : (
              <circle r={14} fill="url(#pCopper)" stroke="#6B3410" strokeWidth={2} />
            )}
          </g>
        );
      })}

      {/* exit: the water wheel on the right */}
      <rect x={GX + 5 * T + 4} y={GY - 6} width={22} height={5 * T + 12} rx={8} fill={connected ? '#5EC8FF' : '#163055'} filter={connected ? 'url(#softGlow)' : undefined} />
      <g transform={`translate(${GX + 5 * T + 115} ${GY + 2.5 * T})`}>
        <motion.g animate={{ rotate: connected ? 360 : 0 }} transition={connected ? { duration: 3, repeat: Infinity, ease: 'linear' } : { duration: 0.5 }}>
          <circle r={70} fill="none" stroke="#8A5A32" strokeWidth={10} />
          {Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * Math.PI * 2; return <g key={k}><line x1={0} y1={0} x2={Math.cos(a) * 70} y2={Math.sin(a) * 70} stroke="#6B3A1C" strokeWidth={6} /><rect x={Math.cos(a) * 70 - 12} y={Math.sin(a) * 70 - 12} width={24} height={24} fill="#A86B3A" transform={`rotate(${(a * 180) / Math.PI} ${Math.cos(a) * 70} ${Math.sin(a) * 70})`} /></g>; })}
          <circle r={14} fill="#3A2214" />
        </motion.g>
      </g>
      {connected && Array.from({ length: 8 }, (_, k) => <motion.circle key={k} cx={GX + 5 * T + 115 + (k - 4) * 10} r={4} fill="#BFE9FF" initial={{ cy: GY + 2.5 * T + 70, opacity: 1 }} animate={{ cy: GY + 2.5 * T + 160, opacity: 0 }} transition={{ duration: 0.8, repeat: Infinity, delay: k * 0.1 }} />)}
      <Bursts items={bursts} />
      <SceneSnow n={20} color="#BFE9FF" />
      {solved && <motion.text x={500} y={360} textAnchor="middle" fontSize={64} fontWeight={900} fill="#fff" stroke="#0A5A8A" strokeWidth={6} paintOrder="stroke" fontFamily="Inter, sans-serif" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring' }}>WORD FOUND!</motion.text>}
    </Stage>
  );
}
