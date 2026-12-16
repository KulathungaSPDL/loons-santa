import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { QUEST_BELLS, type QuestView } from '@loons-santa/shared';
import { Bursts, Guide, SceneSnow, SharedDefs, Stage, pick, useBursts, useGuide, type Q } from './kit';
import { sfx } from './fx';

type V = Extract<QuestView, { kind: 'bells' }>;
const BX = [220, 405, 595, 780];
const BY = 250;

export function BellScene({ v, quest, solved }: { v: V; quest: Q; solved: boolean }) {
  const [guide, say] = useGuide('Ring the bells in the order of the Bell Song on your keyring!');
  const [bursts, fire] = useBursts();
  const [swing, setSwing] = useState<{ bell: number; n: number; ok: boolean } | null>(null);
  const [shake, setShake] = useState(0);
  const last = useRef(v.ring?.n ?? 0);

  useEffect(() => {
    if (!v.ring || v.ring.n === last.current) return;
    last.current = v.ring.n;
    setSwing(v.ring);
    const b = v.ring.bell;
    sfx.bell(b);
    if (v.ring.ok) {
      fire(BX[b], BY + 40, QUEST_BELLS[b].color, 'notes');
      if (v.progress >= 3) say(pick(['Beautiful! Keep going!', 'What a melody!', 'Almost the whole song!']), 'happy', 1800);
    } else {
      setTimeout(() => sfx.wrong(), 120);
      setShake((s) => s + 1);
      say(pick(['CLANG! Wrong bell. From the top!', 'Oops, off key! Start the song again.', 'Hoo… that wasn’t it. Again!']), 'oops');
    }
  }, [v.ring, v.progress, fire, say]);
  useEffect(() => { if (solved) { [0, 1, 2, 3].forEach((b, k) => setTimeout(() => { sfx.bell(b); fire(BX[b], BY + 40, QUEST_BELLS[b].color, 'notes'); }, k * 180)); say('What a song! The Star Shard is yours!', 'wow', 5000); } }, [solved, fire, say]);

  const ring = (i: number) => { if (!solved) quest('ring', { i }).catch(() => {}); };
  const progress = solved ? v.length : v.progress;

  return (
    <Stage over="Puzzle 4 · Bell Tower" title="Ring the Bell Song" tint="#F5B841" shake={shake}
      guide={<Guide line={guide.line} mood={guide.mood} side="right" />}>
      <SharedDefs />
      <defs>
        <linearGradient id="bWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2A2238" /><stop offset="1" stopColor="#141022" /></linearGradient>
        <linearGradient id="bWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8A5A32" /><stop offset="1" stopColor="#4A2C14" /></linearGradient>
        <radialGradient id="bNight" cx=".5" cy=".4"><stop offset="0" stopColor="#3A4A9A" /><stop offset="1" stopColor="#0B1033" /></radialGradient>
        {QUEST_BELLS.map((b, i) => (
          <linearGradient key={i} id={`bB${i}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={b.color} stopOpacity=".7" /><stop offset=".35" stopColor="#fff" stopOpacity=".9" /><stop offset=".5" stopColor={b.color} /><stop offset="1" stopColor="#1A1022" stopOpacity=".9" /></linearGradient>
        ))}
      </defs>
      <rect width={1000} height={680} fill="url(#bWall)" />
      {/* stone blocks */}
      {Array.from({ length: 14 }, (_, r) => Array.from({ length: 9 }, (_, c) => <rect key={`${r}-${c}`} x={c * 120 - (r % 2) * 60} y={r * 50} width={118} height={48} fill="none" stroke="#000" strokeOpacity={0.18} />))}
      {/* arched window with moon */}
      <path d="M410 600 L410 470 Q410 400 500 400 Q590 400 590 470 L590 600 Z" fill="url(#bNight)" stroke="#6B5A8A" strokeWidth={6} />
      <circle cx={540} cy={460} r={24} fill="#FFF6DA" filter="url(#softGlow)" />
      <line x1={500} y1={400} x2={500} y2={600} stroke="#6B5A8A" strokeWidth={5} />
      <line x1={410} y1={500} x2={590} y2={500} stroke="#6B5A8A" strokeWidth={5} />
      {/* beam */}
      <rect x={60} y={110} width={880} height={44} rx={6} fill="url(#bWood)" stroke="#2A1608" strokeWidth={3} />
      {[100, 900].map((x) => <rect key={x} x={x - 18} y={110} width={36} height={570} fill="url(#bWood)" stroke="#2A1608" strokeWidth={3} />)}

      {/* song progress */}
      <g>
        <rect x={330} y={30} width={340} height={56} rx={28} fill="rgba(5,4,14,.75)" stroke="#F5B841" strokeOpacity={0.5} />
        {Array.from({ length: v.length }, (_, k) => {
          const x = 500 - ((v.length - 1) * 54) / 2 + k * 54;
          const done = k < progress;
          return <motion.text key={`${k}${done}`} x={x} y={70} textAnchor="middle" fontSize={32} fill={done ? '#FFD27A' : '#4A4060'} initial={done ? { scale: 2 } : false} animate={{ scale: 1 }} style={done ? { filter: 'drop-shadow(0 0 8px #F5B841)' } : undefined}>♪</motion.text>;
        })}
      </g>

      {/* bells */}
      {QUEST_BELLS.map((b, i) => {
        const hit = swing?.bell === i;
        return (
          <g key={b.name} style={{ cursor: 'pointer' }} onClick={() => ring(i)}>
            {/* sound rings */}
            <AnimatePresence>
              {hit && swing.ok && [0, 1, 2].map((k) => (
                <motion.circle key={`${swing.n}-${k}`} cx={BX[i]} cy={BY + 50} fill="none" stroke={b.color} strokeWidth={4} initial={{ r: 40, opacity: 0.9 }} animate={{ r: 170, opacity: 0 }} transition={{ duration: 1.2, delay: k * 0.18 }} />
              ))}
            </AnimatePresence>
            <g transform={`translate(${BX[i]} 154)`}>
              <motion.g key={hit ? swing.n : 'still'} animate={solved ? { rotate: [0, -28, 24, -16, 10, 0] } : hit ? (swing.ok ? { rotate: [0, -26, 22, -14, 8, 0] } : { rotate: [0, -6, 6, -4, 0], x: [0, -6, 6, 0] }) : { rotate: 0 }} transition={{ duration: solved ? 1.4 : 1.1, repeat: solved ? Infinity : 0, delay: solved ? i * 0.15 : 0 }} style={{ originX: 0.5, originY: 0 }}>
                <rect x={-6} y={0} width={12} height={34} fill="#3A2214" />
                <rect x={-26} y={28} width={52} height={16} rx={5} fill="#5A3A22" />
                {(hit && swing.ok) || solved ? <circle cx={0} cy={110} r={95} fill={b.color} opacity={0.25} filter="url(#bigGlow)" /> : null}
                <path d="M0 40 C -46 40, -50 100, -58 150 L -74 176 L 74 176 L 58 150 C 50 100, 46 40, 0 40 Z" fill={`url(#bB${i})`} stroke="#1A1022" strokeWidth={3} />
                <path d="M-74 176 Q 0 196 74 176" stroke="#1A1022" strokeWidth={3} fill="#2A1A3A" />
                <path d="M-36 80 C -34 62, -22 50, -8 46" stroke="#fff" strokeOpacity=".55" strokeWidth={6} fill="none" strokeLinecap="round" />
                <text x={0} y={140} textAnchor="middle" fontSize={22} fontWeight={900} fontFamily="Georgia, serif" fill="#1A1022" opacity={0.55}>{b.name.toUpperCase()}</text>
                <motion.circle cx={0} cy={192} r={14} fill="#E7C46B" stroke="#6B4A10" strokeWidth={2} />
              </motion.g>
            </g>
            {/* bell rope */}
            <motion.g whileHover={{ y: 6 }} whileTap={{ y: 22 }}>
              <path d={`M${BX[i]} 360 Q ${BX[i] + 8} 450 ${BX[i]} 560`} stroke="#C8A270" strokeWidth={6} fill="none" strokeDasharray="10 4" />
              <rect x={BX[i] - 16} y={556} width={32} height={58} rx={14} fill={b.color} stroke="#1A1022" strokeWidth={3} />
              <text x={BX[i]} y={640} textAnchor="middle" fontSize={16} fontWeight={800} fill={b.color} fontFamily="Inter, sans-serif">{b.name}</text>
            </motion.g>
          </g>
        );
      })}
      <Bursts items={bursts} />
      <SceneSnow n={12} />
      {solved && <motion.text x={500} y={380} textAnchor="middle" fontSize={64} fontWeight={900} fill="#fff" stroke="#8A5A0A" strokeWidth={6} paintOrder="stroke" fontFamily="Inter, sans-serif" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: 0.6 }}>STAR SHARD WON!</motion.text>}
    </Stage>
  );
}
