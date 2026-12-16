import { useEffect, useRef, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import type { QuestView } from '@loons-santa/shared';
import { Bursts, Guide, HUD, SceneSnow, SharedDefs, Stage, Stars, pick, useBursts, useGuide, type Q } from './kit';
import { AnswerBox } from './AnswerBox';
import { sfx } from './fx';

type V = Extract<QuestView, { kind: 'riddles' }>;
const DEER_X = [560, 700, 840];

export function SleighScene({ v, quest, solved }: { v: V; quest: Q; solved: boolean }) {
  const [guide, say] = useGuide('Each reindeer guards a riddle. Answer all three to fly!');
  const [bursts, fire] = useBursts();
  const [shake, setShake] = useState(0);
  const prev = useRef(v.riddles.map((r) => r.solved));
  const done = solved ? v.riddles.map(() => true) : v.riddles.map((r) => r.solved);

  useEffect(() => {
    v.riddles.forEach((r, i) => { if (r.solved && !prev.current[i]) { sfx.jingle(); sfx.match(); fire(DEER_X[i], 430, '#FF5A3D', 'stars'); say(pick(['Correct! Look at that nose glow!', 'Yes! One more reindeer ready!', 'Hoo-hoo! Brilliant!']), 'happy'); } });
    prev.current = v.riddles.map((r) => r.solved);
  }, [v.riddles, fire, say]);
  useEffect(() => { if (solved) { sfx.whoosh(); sfx.solved(); say('Up, up and away! The Star Shard is yours!', 'wow', 5000); } }, [solved, say]);

  return (
    <Stage over="Puzzle 4 · Riddle Sleigh" title="Wake the reindeer team" tint="#F472B6" shake={shake}
      guide={<Guide line={guide.line} mood={guide.mood} side="left" />}
      footer={
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'repeat(3, minmax(0,1fr))' }, gap: 1.5 }}>
          {v.riddles.map((r, i) => (
            <Box key={i} sx={{ position: 'relative', p: 2, pt: 2.5, borderRadius: '6px 18px 18px 18px', background: r.solved ? 'linear-gradient(160deg, #FFF3D6, #F3D9A0)' : 'linear-gradient(160deg, #FFFDF6, #EADFC8)', color: '#2A1A10', boxShadow: '0 10px 30px rgba(0,0,0,.4)', transform: `rotate(${[-1.2, 0.8, -0.6][i]}deg)` }}>
              <Box sx={{ position: 'absolute', top: 10, left: 10, width: 12, height: 12, borderRadius: '50%', background: '#2A1A10', boxShadow: 'inset 0 0 0 3px #C8A270' }} />
              <Typography sx={{ ...HUD, fontSize: 10.5, color: r.solved ? '#1E7A4A' : '#B93643', textAlign: 'right' }}>🦌 Reindeer {i + 1}{r.solved ? ' · awake!' : ''}</Typography>
              <Typography sx={{ mt: 0.75, fontSize: 15, fontWeight: 600, fontFamily: 'Georgia, serif' }}>{r.q}</Typography>
              {r.solved
                ? <Typography sx={{ mt: 1.25, fontFamily: 'monospace', fontWeight: 900, fontSize: 18, color: '#1E7A4A' }}>✓ {r.answer}</Typography>
                : <Box sx={{ mt: 1.25 }}><AnswerBox compact quest={quest} label="Answer" placeholder="One word" extra={{ i }} onWrong={() => { setShake((s) => s + 1); sfx.wrong(); say('The reindeer yawns… try another answer!', 'oops'); }} /></Box>}
            </Box>
          ))}
        </Box>
      }>
      <SharedDefs />
      <defs>
        <linearGradient id="sSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0A0B2A" /><stop offset=".7" stopColor="#3A2A7A" /><stop offset="1" stopColor="#8A5AB5" /></linearGradient>
        <linearGradient id="sSleigh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E5484D" /><stop offset="1" stopColor="#7A1420" /></linearGradient>
      </defs>
      <rect width={1000} height={680} fill="url(#sSky)" />
      <Stars n={70} h={320} />
      <circle cx={820} cy={120} r={70} fill="#FFF6DA" filter="url(#softGlow)" />
      <circle cx={845} cy={105} r={62} fill="#3A2A7A" opacity={0.15} />
      <path d="M0 470 Q 250 400 520 460 T 1000 430 L1000 680 L0 680 Z" fill="#DDE8FF" />
      <path d="M0 540 Q 300 500 600 540 T 1000 530 L1000 680 L0 680 Z" fill="#F4F8FF" />
      {Array.from({ length: 9 }, (_, k) => { const x = 30 + k * 115, h = 60 + (k % 3) * 25; return <g key={k}><path d={`M${x} ${450 - h} L${x + 28} ${455} L${x - 28} ${455} Z`} fill="#1E3A3A" /><path d={`M${x} ${450 - h} L${x + 14} ${450 - h * 0.6} L${x - 14} ${450 - h * 0.6} Z`} fill="#fff" opacity={0.8} /></g>; })}

      {/* the whole team flies away when solved */}
      <motion.g animate={solved ? { x: 700, y: -420, rotate: -8 } : { x: 0, y: 0 }} transition={{ duration: 2.4, ease: 'easeIn', delay: 0.5 }}>
        {/* harness */}
        <path d={`M330 470 Q 600 ${done.every(Boolean) ? 440 : 470} ${DEER_X[2]} 440`} stroke="#D8A040" strokeWidth={4} fill="none" />
        {/* sleigh */}
        <g>
          <path d="M120 480 Q 110 400 170 390 L 330 400 Q 360 410 350 470 L 330 500 L 140 500 Z" fill="url(#sSleigh)" stroke="#3A0A10" strokeWidth={4} />
          <path d="M100 520 L 360 520 Q 390 520 395 495" stroke="#D8A040" strokeWidth={7} fill="none" strokeLinecap="round" />
          <line x1={160} y1={500} x2={150} y2={520} stroke="#D8A040" strokeWidth={6} />
          <line x1={320} y1={500} x2={330} y2={520} stroke="#D8A040" strokeWidth={6} />
          {/* presents */}
          <rect x={160} y={350} width={50} height={46} fill="#3FAE7A" stroke="#1E5A3A" strokeWidth={3} /><rect x={180} y={350} width={10} height={46} fill="#F5B841" />
          <rect x={215} y={334} width={60} height={62} fill="#4F8FE3" stroke="#1E3A7A" strokeWidth={3} /><rect x={240} y={334} width={10} height={62} fill="#F472B6" />
          <rect x={280} y={360} width={40} height={36} fill="#F5B841" stroke="#8A5A0A" strokeWidth={3} />
        </g>
        {/* reindeer */}
        {DEER_X.map((x, i) => <Reindeer key={i} x={x} awake={done[i]} i={i} />)}
        {solved && Array.from({ length: 16 }, (_, k) => <motion.circle key={k} cx={120 - k * 18} cy={500 + (k % 3) * 8} r={6 - k * 0.3} fill="#FFD27A" animate={{ opacity: [1, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: k * 0.05 }} />)}
      </motion.g>
      <Bursts items={bursts} />
      <SceneSnow n={30} />
      {solved && <motion.text x={500} y={300} textAnchor="middle" fontSize={64} fontWeight={900} fill="#fff" stroke="#8A1E5A" strokeWidth={6} paintOrder="stroke" fontFamily="Inter, sans-serif" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: 1.2 }}>UP AND AWAY!</motion.text>}
    </Stage>
  );
}

function Reindeer({ x, awake, i }: { x: number; awake: boolean; i: number }) {
  return (
    <motion.g animate={awake ? { y: [0, -14, 0] } : { y: 0 }} transition={awake ? { duration: 0.9, repeat: Infinity, delay: i * 0.2 } : {}}>
      <g transform={`translate(${x} 430)`}>
        {/* legs */}
        {[-30, -14, 18, 32].map((dx, k) => <motion.line key={k} x1={dx} y1={20} x2={dx + (awake ? (k % 2 ? 8 : -8) : 0)} y2={74} stroke="#5A3A22" strokeWidth={8} strokeLinecap="round" />)}
        {/* body */}
        <ellipse cx={0} cy={10} rx={50} ry={30} fill="#9A6A3E" stroke="#3A2214" strokeWidth={3} />
        <ellipse cx={4} cy={22} rx={30} ry={14} fill="#C8A270" />
        {/* harness */}
        <path d="M-30 -10 Q 0 10 30 -14" stroke="#B93643" strokeWidth={8} fill="none" />
        {[-18, 0, 18].map((dx) => <circle key={dx} cx={dx} cy={-2 + Math.abs(dx) * -0.1} r={5} fill="#F5B841" />)}
        {/* neck + head */}
        <path d="M30 -6 L 52 -46 L 66 -40 L 46 0 Z" fill="#9A6A3E" stroke="#3A2214" strokeWidth={3} />
        <ellipse cx={66} cy={-52} rx={24} ry={17} fill="#9A6A3E" stroke="#3A2214" strokeWidth={3} />
        {/* antlers */}
        <path d="M56 -66 L 46 -96 M 50 -82 L 36 -88 M 70 -66 L 76 -98 M 74 -84 L 88 -92" stroke="#6B4A2A" strokeWidth={5} strokeLinecap="round" fill="none" />
        {/* eye */}
        {awake ? <path d="M62 -58 q 5 -6 10 0" stroke="#1A1022" strokeWidth={3} fill="none" strokeLinecap="round" /> : <path d="M62 -56 l 10 0" stroke="#1A1022" strokeWidth={3} strokeLinecap="round" />}
        {/* nose */}
        {awake && <circle cx={90} cy={-48} r={22} fill="#FF3D2E" opacity={0.35} filter="url(#softGlow)" />}
        <circle cx={90} cy={-48} r={9} fill={awake ? '#FF3D2E' : '#3A2214'} stroke="#1A1022" strokeWidth={2} />
        {/* Z z z */}
        {!awake && <motion.text x={80} y={-90} fontSize={22} fontWeight={900} fill="#BFE9FF" fontFamily="Inter, sans-serif" animate={{ y: [-90, -120], opacity: [1, 0] }} transition={{ duration: 2, repeat: Infinity, delay: i * 0.5 }}>z z</motion.text>}
        <rect x={-22} y={-58} width={44} height={26} rx={6} fill="#FFFDF6" stroke="#3A2214" strokeWidth={2} transform="rotate(-8)" />
        <text x={-2} y={-38} textAnchor="middle" fontSize={18} fontWeight={900} fill="#B93643" fontFamily="Inter, sans-serif" transform="rotate(-8)">{i + 1}</text>
      </g>
    </motion.g>
  );
}
