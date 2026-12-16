import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import type { QuestView } from '@loons-santa/shared';
import { Bursts, Guide, SharedDefs, Stage, Stars, pick, useBursts, useGuide, type Q } from './kit';
import { sfx } from './fx';

type V = Extract<QuestView, { kind: 'lights' }>;
const XS = [245, 415, 585, 755];
const YS = [200, 315, 430, 545];
const pos = (i: number) => ({ x: XS[i % 4], y: YS[Math.floor(i / 4)] });

export function LanternScene({ v, quest, word, solved }: { v: V; quest: Q; word?: string; solved: boolean }) {
  const [guide, say] = useGuide(`Light ONLY the letters of ${word ?? 'your word'}. Each lantern flips its neighbours too!`);
  const [bursts, fire] = useBursts();
  const prev = useRef(v.on);
  const inWord = (l: string) => !!word && word.includes(l);
  const on = solved ? v.letters.map((l) => inWord(l)) : v.on;
  const wrongLit = on.filter((x, i) => x && !inWord(v.letters[i])).length;
  const missing = on.filter((x, i) => !x && inWord(v.letters[i])).length;

  useEffect(() => {
    const before = prev.current;
    prev.current = v.on;
    v.on.forEach((x, i) => { if (x && !before[i]) { const p = pos(i); fire(p.x, p.y, inWord(v.letters[i]) ? '#FFD27A' : '#C084FC', 'sparks'); } });
    const w = v.on.filter((x, i) => x && !inWord(v.letters[i])).length;
    const m = v.on.filter((x, i) => !x && inWord(v.letters[i])).length;
    if (w + m <= 2 && w + m > 0) say(pick(['So close! Just a little more…', 'Almost there!', 'Only a couple to fix!']), 'happy', 2200);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.on]);
  useEffect(() => { if (solved) { sfx.solved(); say('The lanterns sing! Listen… it’s the Bell Song!', 'wow', 5000); } }, [solved, say]);

  const press = (i: number) => { sfx.lantern(!v.on[i]); quest('press', { i }).catch(() => {}); };

  return (
    <Stage over="Puzzle 3 · Lantern Hall" title="Light the Lantern Hall" tint="#FFB347"
      guide={<Guide line={guide.line} mood={guide.mood} side="left" />}>
      <SharedDefs />
      <defs>
        <linearGradient id="lSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#120726" /><stop offset="1" stopColor="#3A1240" /></linearGradient>
        <radialGradient id="lOn" cx=".5" cy=".45"><stop offset="0" stopColor="#FFF8D8" /><stop offset=".45" stopColor="#FFC24D" /><stop offset="1" stopColor="#E0532B" /></radialGradient>
        <radialGradient id="lWrong" cx=".5" cy=".45"><stop offset="0" stopColor="#F3E3FF" /><stop offset=".5" stopColor="#B57BFF" /><stop offset="1" stopColor="#5A1E9E" /></radialGradient>
        <radialGradient id="lOff" cx=".5" cy=".45"><stop offset="0" stopColor="#5A2A3E" /><stop offset="1" stopColor="#2A0F22" /></radialGradient>
        <radialGradient id="lHalo"><stop offset="0" stopColor="#FFB347" stopOpacity=".6" /><stop offset="1" stopColor="#FFB347" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width={1000} height={680} fill="url(#lSky)" />
      <Stars n={40} h={140} />
      {/* temple roof + pillars */}
      <path d="M0 40 L500 0 L1000 40 L1000 90 L0 90 Z" fill="#5A1414" />
      <rect y={88} width={1000} height={14} fill="#D8A040" />
      {[70, 930].map((x) => <g key={x}><rect x={x - 26} y={100} width={52} height={580} fill="#7A1E1E" /><rect x={x - 32} y={100} width={64} height={18} fill="#D8A040" /></g>)}
      <path d="M0 640 L1000 640 L1000 680 L0 680 Z" fill="#2A0F1A" />
      {/* floor reflections from lit lanterns */}
      {on.map((x, i) => x && <ellipse key={`f${i}`} cx={pos(i).x} cy={650} rx={50} ry={8} fill="#FFB347" opacity={0.25} />)}

      {/* word banner */}
      <g>
        <text x={120} y={135} fontSize={15} fontWeight={700} fill="#D8A040" fontFamily="Inter, sans-serif">LIGHT ONLY ▸</text>
        <rect x={300} y={104} width={340} height={46} rx={10} fill="#2A0F22" stroke="#D8A040" strokeWidth={2} />
        {[...(word ?? '')].map((l, k, arr) => {
          const x = 470 - ((arr.length - 1) * 44) / 2 + k * 44;
          const lit = on.some((o, i) => o && v.letters[i] === l);
          return <text key={k} x={x} y={137} textAnchor="middle" fontSize={26} fontWeight={900} fontFamily="Georgia, serif" fill={lit ? '#FFD27A' : '#7A5A6A'} style={lit ? { filter: 'drop-shadow(0 0 6px #FFB347)' } : undefined}>{l}</text>;
        })}
      </g>

      {/* strings */}
      {YS.map((y) => <path key={y} d={`M100 ${y - 70} Q 500 ${y - 30} 900 ${y - 70}`} stroke="#D8A040" strokeOpacity={0.5} strokeWidth={2} fill="none" />)}

      {/* lanterns */}
      {v.letters.map((l, i) => {
        const { x, y } = pos(i);
        const lit = on[i];
        const wrong = lit && !inWord(l) && !solved;
        const sag = 40 - Math.abs(x - 500) * 0.08;
        return (
          <g key={i} transform={`translate(${x} ${y - 66 + sag * 0.5})`} style={{ cursor: solved ? 'default' : 'pointer' }} onClick={() => !solved && press(i)}>
            <motion.g animate={{ rotate: [-3, 3, -3] }} transition={{ duration: 3 + (i % 3) * 0.5, repeat: Infinity, delay: i * 0.15 }} style={{ originX: 0.5, originY: 0 }}>
              <line x1={0} y1={0} x2={0} y2={18} stroke="#D8A040" strokeWidth={2} />
              <motion.g key={`${lit}`} initial={{ scale: 0.85 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 12 }}>
                {lit && <circle cx={0} cy={66} r={70} fill={wrong ? '#B57BFF' : 'url(#lHalo)'} opacity={wrong ? 0.25 : 1} />}
                <rect x={-22} y={16} width={44} height={10} rx={3} fill="#3A1E08" />
                <ellipse cx={0} cy={66} rx={46} ry={44} fill={lit ? (wrong ? 'url(#lWrong)' : 'url(#lOn)') : 'url(#lOff)'} stroke={lit ? '#FFE9A8' : '#5A2A3E'} strokeWidth={2} />
                {[-28, -12, 12, 28].map((dx) => <path key={dx} d={`M${dx * 0.5} 24 Q ${dx * 1.3} 66 ${dx * 0.5} 108`} stroke={lit ? '#E07A2B' : '#1A0812'} strokeOpacity={0.6} strokeWidth={1.5} fill="none" />)}
                <rect x={-22} y={106} width={44} height={10} rx={3} fill="#3A1E08" />
                <line x1={0} y1={116} x2={0} y2={134} stroke={lit ? '#FF5A3D' : '#5A1414'} strokeWidth={4} />
                <circle cx={0} cy={136} r={4} fill={lit ? '#FF5A3D' : '#5A1414'} />
                <text x={0} y={80} textAnchor="middle" fontSize={36} fontWeight={900} fontFamily="Georgia, serif" fill={lit ? '#5A1A00' : '#C98AA0'} opacity={lit ? 1 : 0.55}>{l}</text>
              </motion.g>
            </motion.g>
          </g>
        );
      })}

      {/* status */}
      {!solved && (
        <g>
          <rect x={690} y={100} width={240} height={56} rx={12} fill="rgba(10,4,20,.85)" stroke="#D8A040" strokeOpacity={0.5} />
          <text x={810} y={123} textAnchor="middle" fontSize={15} fontWeight={700} fill="#FFD27A" fontFamily="Inter, sans-serif">✓ word letters to light: {missing}</text>
          <text x={810} y={146} textAnchor="middle" fontSize={15} fontWeight={700} fill={wrongLit ? '#D8B4FE' : '#7A6A8A'} fontFamily="Inter, sans-serif">✗ extra lanterns lit: {wrongLit}</text>
        </g>
      )}
      <Bursts items={bursts} />
      {solved && <motion.text x={500} y={380} textAnchor="middle" fontSize={64} fontWeight={900} fill="#fff" stroke="#A0400B" strokeWidth={6} paintOrder="stroke" fontFamily="Inter, sans-serif" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring' }}>HALL ALIGHT!</motion.text>}
    </Stage>
  );
}
