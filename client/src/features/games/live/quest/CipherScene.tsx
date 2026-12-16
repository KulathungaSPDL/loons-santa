import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { QuestView } from '@loons-santa/shared';
import { Bursts, Flame, Guide, SharedDefs, Stage, pick, useBursts, useGuide, type Q } from './kit';
import { AnswerBox } from './AnswerBox';
import { sfx } from './fx';

type V = Extract<QuestView, { kind: 'cipher' }>;
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const STEP = 360 / 26;
const WX = 500, WY = 470, R1 = 168, R2 = 124;

export function CipherScene({ v, quest, frost, solved }: { v: V; quest: Q; frost?: number; solved: boolean }) {
  const [guide, say] = useGuide(`Turn the brass wheel to your Frost Number${frost != null ? ` (${frost})` : ''}. Drag it or use the arrows!`);
  const [bursts, fire] = useBursts();
  const [pickLetter, setPick] = useState<string | null>(null);
  const svgRef = useRef<SVGGElement>(null);
  const drag = useRef<{ last: number; acc: number } | null>(null);
  const prevOffset = useRef(v.offset);
  const [shake, setShake] = useState(0);

  useEffect(() => {
    if (v.offset !== prevOffset.current) {
      sfx.tick();
      prevOffset.current = v.offset;
      if (frost != null && v.offset === frost) { sfx.jingle(); fire(WX, WY - 60, '#FFD27A', 'sparks'); say('Click! That’s your Frost Number. Now read the scroll through the wheel!', 'happy', 4500); }
    }
  }, [v.offset, frost, fire, say]);
  useEffect(() => { if (solved) { sfx.solved(); say('The scroll speaks! The Lantern Word is yours!', 'wow', 5000); } }, [solved, say]);

  const turn = (d: number) => quest('turn', { d }).catch(() => {});

  // Drag to rotate: every 1/26 of a turn sends one click of the wheel.
  const angleOf = (e: React.PointerEvent) => {
    const svg = svgRef.current?.ownerSVGElement;
    if (!svg) return 0;
    const r = svg.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 1000 - WX;
    const y = ((e.clientY - r.top) / r.height) * 680 - WY;
    return (Math.atan2(y, x) * 180) / Math.PI;
  };
  const onDown = (e: React.PointerEvent) => { (e.target as Element).setPointerCapture?.(e.pointerId); drag.current = { last: angleOf(e), acc: 0 }; };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const a = angleOf(e);
    let d = a - drag.current.last;
    if (d > 180) d -= 360; if (d < -180) d += 360;
    drag.current.last = a;
    drag.current.acc += d;
    while (Math.abs(drag.current.acc) >= STEP) {
      const dir = Math.sign(drag.current.acc);
      drag.current.acc -= dir * STEP;
      turn(dir);
    }
  };
  const onUp = () => { drag.current = null; };

  const words = useMemo(() => v.cipher.split(' '), [v.cipher]);
  // Lay the scroll's letters out on two lines.
  const lines = useMemo(() => {
    const out: string[][] = [[]];
    let len = 0;
    for (const w of words) { if (len + w.length > 14 && out[out.length - 1].length) { out.push([]); len = 0; } out[out.length - 1].push(w); len += w.length + 1; }
    return out;
  }, [words]);

  return (
    <Stage over="Puzzle 2 · Ember Archive" title="Crack the ember scroll" tint="#FF9A3D" shake={shake}
      guide={<Guide line={guide.line} mood={guide.mood} side="right" />}
      footer={<AnswerBox quest={quest} label="Speak the word" placeholder="The last word of the hidden message" onWrong={() => { setShake((s) => s + 1); sfx.wrong(); say(pick(['Hmm, the scroll doesn’t glow. Check the wheel!', 'Not that one! Is the wheel on your Frost Number?']), 'oops'); }} />}>
      <SharedDefs />
      <defs>
        <linearGradient id="cWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1A0B05" /><stop offset="1" stopColor="#3D1C0C" /></linearGradient>
        <linearGradient id="cParch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F7E7C2" /><stop offset="1" stopColor="#E2C68E" /></linearGradient>
        <radialGradient id="cBrass" cx=".4" cy=".35"><stop offset="0" stopColor="#FFE7A8" /><stop offset=".5" stopColor="#C8902E" /><stop offset="1" stopColor="#6B4210" /></radialGradient>
        <radialGradient id="cDisc" cx=".45" cy=".4"><stop offset="0" stopColor="#5B3412" /><stop offset="1" stopColor="#2B1406" /></radialGradient>
        <radialGradient id="cWarm" cx=".5" cy=".3"><stop offset="0" stopColor="#FF9A3D" stopOpacity=".35" /><stop offset="1" stopColor="#FF9A3D" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width={1000} height={680} fill="url(#cWall)" />
      {/* bookshelves */}
      {[0, 1].map((side) => (
        <g key={side} transform={`translate(${side ? 830 : 0} 0)`}>
          <rect width={170} height={680} fill="#2A1208" />
          {[90, 210, 330, 450, 570].map((y) => (
            <g key={y}>
              <rect y={y} width={170} height={10} fill="#4A2412" />
              {Array.from({ length: 8 }, (_, k) => <rect key={k} x={8 + k * 20} y={y - 60 - ((k * 13) % 25)} width={16} height={60 + ((k * 13) % 25)} rx={2} fill={['#7A1E1E', '#1E4A3A', '#2E3A7A', '#7A5A1E', '#4A1E5A'][(k + y) % 5]} opacity={0.85} />)}
            </g>
          ))}
        </g>
      ))}
      <rect width={1000} height={680} fill="url(#cWarm)" />
      {/* desk */}
      <path d="M120 600 L880 600 L960 680 L40 680 Z" fill="#4A2412" />
      <rect x={120} y={590} width={760} height={14} fill="#6B3A1C" />

      {/* the scroll */}
      <motion.g initial={{ scaleY: 0.1, opacity: 0 }} animate={{ scaleY: 1, opacity: 1 }} transition={{ duration: 0.8, ease: 'easeOut' }} style={{ originY: 0 }}>
        <rect x={190} y={34} width={620} height={lines.length * 62 + 40} rx={6} fill="url(#cParch)" stroke="#A9783A" strokeWidth={2} />
        <rect x={172} y={24} width={656} height={22} rx={11} fill="#7A4A1E" />
        <rect x={172} y={lines.length * 62 + 64} width={656} height={22} rx={11} fill="#7A4A1E" />
        {lines.map((ws, li) => {
          const text = ws.join(' ');
          const w = text.length * 40;
          return [...text].map((ch, k) => {
            if (ch === ' ') return null;
            const x = 500 - w / 2 + k * 40 + 20, y = 92 + li * 62;
            const hot = pickLetter === ch;
            return (
              <g key={`${li}-${k}`} style={{ cursor: 'pointer' }} onClick={() => { setPick(ch); sfx.tick(); }}>
                <rect x={x - 17} y={y - 34} width={34} height={46} rx={6} fill={hot ? '#FFB347' : 'transparent'} opacity={hot ? 0.9 : 1} />
                <text x={x} y={y} textAnchor="middle" fontSize={36} fontFamily="Georgia, serif" fontWeight={700} fill={solved ? '#B8460B' : '#3A1E08'}>{ch}</text>
              </g>
            );
          });
        })}
      </motion.g>

      {/* candles */}
      {[175, 825].map((x) => (
        <g key={x}>
          <rect x={x - 16} y={520} width={32} height={74} rx={4} fill="#F3E6CC" />
          <path d={`M${x - 16} 530 q 8 10 0 22`} stroke="#E0CDA6" strokeWidth={4} fill="none" />
          <Flame x={x} y={520} s={0.9} />
        </g>
      ))}
      {/* floating embers */}
      {Array.from({ length: 14 }, (_, k) => (
        <motion.circle key={k} cx={180 + ((k * 61) % 640)} r={2 + (k % 3)} fill="#FFB347" initial={{ cy: 690, opacity: 0 }} animate={{ cy: [690, 200], opacity: [0, 1, 0], x: [0, (k % 2 ? 30 : -30)] }} transition={{ duration: 5 + (k % 4), repeat: Infinity, delay: k * 0.6 }} style={{ filter: 'drop-shadow(0 0 4px #FF8A1F)' }} />
      ))}

      {/* the decoder wheel */}
      <g ref={svgRef} style={{ cursor: 'grab', touchAction: 'none' }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <circle cx={WX} cy={WY + 8} r={R1 + 30} fill="#000" opacity={0.35} />
        <circle cx={WX} cy={WY} r={R1 + 28} fill="url(#cBrass)" stroke="#4A2C0A" strokeWidth={4} />
        {Array.from({ length: 52 }, (_, k) => { const a = (k / 52) * Math.PI * 2; return <line key={k} x1={WX + Math.cos(a) * (R1 + 18)} y1={WY + Math.sin(a) * (R1 + 18)} x2={WX + Math.cos(a) * (R1 + 26)} y2={WY + Math.sin(a) * (R1 + 26)} stroke="#6B4210" strokeWidth={2} />; })}
        {[...ALPHA].map((c, i) => {
          const a = ((i * STEP - 90) * Math.PI) / 180;
          const hot = pickLetter === c;
          return <g key={c}>
            {hot && <circle cx={WX + Math.cos(a) * R1} cy={WY + Math.sin(a) * R1} r={15} fill="#FFF3C4" stroke="#B8460B" strokeWidth={2} />}
            <text x={WX + Math.cos(a) * R1} y={WY + Math.sin(a) * R1 + 6} textAnchor="middle" fontFamily="Georgia, serif" fontWeight={800} fontSize={19} fill="#3A1E08">{c}</text>
          </g>;
        })}
        {/* inner disc turns */}
        <motion.g animate={{ rotate: v.offset * STEP }} transition={{ type: 'spring', stiffness: 160, damping: 16 }}>
          <circle cx={WX} cy={WY} r={R2 + 22} fill="url(#cDisc)" stroke="#E0A85A" strokeWidth={3} />
          {[...ALPHA].map((c, j) => {
            const a = ((j * STEP - 90) * Math.PI) / 180;
            const hot = pickLetter != null && ALPHA[(ALPHA.indexOf(pickLetter) - v.offset + 26) % 26] === c;
            return <g key={c} transform={`rotate(${j * STEP} ${WX + Math.cos(a) * R2} ${WY + Math.sin(a) * R2})`}>
              {hot && <circle cx={WX + Math.cos(a) * R2} cy={WY + Math.sin(a) * R2} r={14} fill="#5EEAD4" />}
              <text x={WX + Math.cos(a) * R2} y={WY + Math.sin(a) * R2 + 6} textAnchor="middle" fontFamily="Georgia, serif" fontWeight={700} fontSize={17} fill={hot ? '#062A26' : '#F7E7C2'}>{c}</text>
            </g>;
          })}
          {Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * Math.PI * 2; return <line key={k} x1={WX + Math.cos(a) * 62} y1={WY + Math.sin(a) * 62} x2={WX + Math.cos(a) * 100} y2={WY + Math.sin(a) * 100} stroke="#C8902E" strokeWidth={3} strokeOpacity={0.6} />; })}
        </motion.g>
        <circle cx={WX} cy={WY} r={58} fill="url(#cBrass)" stroke="#4A2C0A" strokeWidth={3} />
        <text x={WX} y={WY - 14} textAnchor="middle" fontSize={13} fontWeight={800} fill="#4A2C0A" fontFamily="Inter, sans-serif" letterSpacing="2">SHIFT</text>
        <motion.text key={v.offset} x={WX} y={WY + 26} textAnchor="middle" fontSize={44} fontWeight={900} fill={frost != null && v.offset === frost ? '#0E5A4A' : '#2B1406'} fontFamily="Georgia, serif" initial={{ scale: 1.5 }} animate={{ scale: 1 }}>{v.offset}</motion.text>
        {/* pointer at the top */}
        <path d={`M${WX} ${WY - R1 - 44} l -12 -20 l 24 0 Z`} fill="#B8460B" stroke="#3A1E08" strokeWidth={2} />
      </g>
      {/* arrow buttons */}
      {[-1, 1].map((d) => {
        const x = WX + d * (R1 + 66);
        return <motion.g key={d} style={{ cursor: 'pointer' }} onClick={() => turn(d)} whileHover={{ scale: 1.12 }} whileTap={{ scale: 0.9 }}>
          <circle cx={x} cy={WY} r={34} fill="#2B1406" stroke="#E0A85A" strokeWidth={3} />
          <path d={d < 0 ? `M${x + 8} ${WY - 14} L${x - 10} ${WY} L${x + 8} ${WY + 14}` : `M${x - 8} ${WY - 14} L${x + 10} ${WY} L${x - 8} ${WY + 14}`} stroke="#FFD9A0" strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </motion.g>;
      })}
      <Bursts items={bursts} />
    </Stage>
  );
}
