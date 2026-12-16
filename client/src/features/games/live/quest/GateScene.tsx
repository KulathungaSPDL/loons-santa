import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { QuestView } from '@loons-santa/shared';
import { Bursts, Flame, Guide, SceneSnow, SharedDefs, Stage, Stars, pick, useBursts, useGuide, type Q } from './kit';
import { sfx } from './fx';

type V = Extract<QuestView, { kind: 'memory' }>;
const XS = [300, 425, 575, 700];
const YS = [250, 360, 470, 580];
const pos = (i: number) => ({ x: XS[i % 4], y: YS[Math.floor(i / 4)] });
const HEX = Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * Math.PI * 2 - Math.PI / 2; return `${Math.cos(a) * 48},${Math.sin(a) * 48}`; }).join(' ');

export function GateScene({ v, quest, solved }: { v: V; quest: Q; solved: boolean }) {
  const [bursts, fire] = useBursts();
  const [guide, say] = useGuide('Hoo! Crack the crystals and find the pairs!');
  const [combo, setCombo] = useState(0);
  const [comboKey, setComboKey] = useState(0);
  const prev = useRef(v.cards);

  const cards = solved ? v.cards.map((c) => ({ ...c, matched: true, face: c.face ?? '✨' })) : v.cards;
  const matched = cards.filter((c) => c.matched).length;

  useEffect(() => {
    const before = prev.current;
    prev.current = v.cards;
    let refroze = false;
    v.cards.forEach((c, i) => {
      const was = before[i];
      if (!was) return;
      const { x, y } = pos(i);
      if (!was.face && c.face && !c.matched) { sfx.crack(); fire(x, y, '#CFF3FF', 'shards'); }
      if (!was.matched && c.matched) { fire(x, y, '#FFD66B', 'sparks'); if (!was.face) fire(x, y, '#CFF3FF', 'shards'); }
      if (was.face && !c.face) refroze = true;
    });
    const newMatches = v.cards.filter((c, i) => c.matched && !before[i]?.matched).length / 2;
    if (newMatches > 0) {
      const n = combo + 1;
      setCombo(n);
      setComboKey((k) => k + 1);
      if (n >= 2) sfx.combo(n); else sfx.match();
      say(n >= 3 ? pick(['Unstoppable! 🔥', 'What a memory!', 'Combo master!']) : pick(['Hoo-ray! A pair!', 'Brilliant!', 'The ice is melting!', 'Yes! Keep going!']), 'happy');
    } else if (refroze) {
      sfx.freeze();
      setCombo(0);
      say(pick(['Brrr… not a pair. Remember where they were!', 'Frozen again! Who saw that one?', 'Hoo… close! Try again.']), 'oops');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.cards]);

  useEffect(() => { if (solved) { sfx.solved(); say('The gate is open! Onward!', 'wow', 5000); } }, [solved, say]);

  return (
    <Stage over="Puzzle 1 · The Frozen Gate" title="Thaw the Frozen Gate" tint="#6FC3FF" guide={<Guide line={guide.line} mood={guide.mood} />}>
      <SharedDefs />
      <defs>
        <linearGradient id="gSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0B0F33" /><stop offset=".6" stopColor="#1B2A66" /><stop offset="1" stopColor="#3B5A9A" /></linearGradient>
        <linearGradient id="gIce" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F2FCFF" /><stop offset=".45" stopColor="#8FD3F5" /><stop offset="1" stopColor="#2C5FA8" /></linearGradient>
        <linearGradient id="gStone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5B6890" /><stop offset="1" stopColor="#2A3358" /></linearGradient>
        <linearGradient id="gDoor" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#4A2C1A" /><stop offset=".5" stopColor="#6B4227" /><stop offset="1" stopColor="#4A2C1A" /></linearGradient>
        <radialGradient id="gBeyond"><stop offset="0" stopColor="#FFF6D6" /><stop offset=".5" stopColor="#FFC86B" /><stop offset="1" stopColor="#B45AE0" /></radialGradient>
        <radialGradient id="gOrb"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".6" stopColor="#FFF3C9" /><stop offset="1" stopColor="#FFC94D" /></radialGradient>
        <radialGradient id="gGold"><stop offset="0" stopColor="#FFF7D6" /><stop offset=".7" stopColor="#FFD66B" /><stop offset="1" stopColor="#C88A1A" /></radialGradient>
        <clipPath id="gHexClip"><polygon points={HEX} /></clipPath>
        <clipPath id="gOpening"><path d="M230 680 L230 290 Q230 140 500 140 Q770 140 770 290 L770 680 Z" /></clipPath>
      </defs>

      {/* sky, aurora, moon, mountains */}
      <rect width={1000} height={680} fill="url(#gSky)" />
      <Stars n={60} h={260} />
      <motion.path d="M-20 120 C 200 40, 420 160, 640 70 S 960 110, 1020 50" stroke="#5EEAD4" strokeOpacity=".25" strokeWidth={50} fill="none" filter="url(#bigGlow)" animate={{ strokeOpacity: [0.15, 0.35, 0.15] }} transition={{ duration: 7, repeat: Infinity }} />
      <circle cx={880} cy={90} r={38} fill="#FFF6DA" filter="url(#softGlow)" />
      <path d="M0 520 L120 380 L220 470 L340 330 L430 450 L520 360 L640 470 L760 340 L880 450 L1000 380 L1000 680 L0 680 Z" fill="#22336A" />
      <path d="M0 600 Q 250 560 500 600 T 1000 590 L1000 680 L0 680 Z" fill="#E8F1FF" />

      {/* the arch */}
      <path d="M150 680 L150 270 Q150 50 500 50 Q850 50 850 270 L850 680 Z" fill="url(#gStone)" stroke="#1A2142" strokeWidth={4} />
      {Array.from({ length: 9 }, (_, k) => <line key={k} x1={150} y1={300 + k * 45} x2={230} y2={300 + k * 45} stroke="#1A2142" strokeOpacity=".5" strokeWidth={2} />)}
      {Array.from({ length: 9 }, (_, k) => <line key={`r${k}`} x1={770} y1={300 + k * 45} x2={850} y2={300 + k * 45} stroke="#1A2142" strokeOpacity=".5" strokeWidth={2} />)}
      {Array.from({ length: 11 }, (_, k) => { const a = Math.PI + (k / 10) * Math.PI; return <line key={`a${k}`} x1={500 + Math.cos(a) * 270} y1={290 + Math.sin(a) * 150} x2={500 + Math.cos(a) * 350} y2={270 + Math.sin(a) * 220} stroke="#1A2142" strokeOpacity=".5" strokeWidth={2} />; })}
      {/* snow on top of the arch */}
      <path d="M170 150 Q 300 40 500 40 Q 700 40 830 150 Q 820 120 760 96 Q 640 52 500 54 Q 360 52 240 96 Q 180 120 170 150 Z" fill="#F4F8FF" />

      {/* beyond the doors: warm light, revealed as they open */}
      <g clipPath="url(#gOpening)">
        <rect x={230} y={140} width={540} height={540} fill="url(#gBeyond)" />
        <motion.g animate={solved ? { opacity: 1 } : { opacity: 0 }}>
          <g>
            {Array.from({ length: 10 }, (_, k) => <line key={k} x1={500} y1={420} x2={500 + Math.cos(k * 0.63) * 500} y2={420 + Math.sin(k * 0.63) * 500} stroke="#FFF6D6" strokeWidth={14} strokeOpacity={0.35} />)}
            <animateTransform attributeName="transform" type="rotate" from="0 500 420" to="360 500 420" dur="30s" repeatCount="indefinite" />
          </g>
        </motion.g>
        {/* left + right door */}
        <motion.g animate={{ scaleX: solved ? 0.08 : 1 }} transition={{ duration: 1.6, ease: 'easeInOut', delay: 0.3 }} style={{ originX: 0 }}>
          <rect x={230} y={140} width={270} height={540} fill="url(#gDoor)" />
          {[230, 360, 500, 620].map((y) => <rect key={y} x={230} y={y} width={270} height={14} fill="#2B2B36" />)}
          {Array.from({ length: 6 }, (_, k) => <line key={k} x1={275 + k * 45} y1={140} x2={275 + k * 45} y2={680} stroke="#3A2214" strokeWidth={3} />)}
        </motion.g>
        <motion.g animate={{ scaleX: solved ? 0.08 : 1 }} transition={{ duration: 1.6, ease: 'easeInOut', delay: 0.3 }} style={{ originX: 1 }}>
          <rect x={500} y={140} width={270} height={540} fill="url(#gDoor)" />
          {[230, 360, 500, 620].map((y) => <rect key={y} x={500} y={y} width={270} height={14} fill="#2B2B36" />)}
          {Array.from({ length: 6 }, (_, k) => <line key={k} x1={545 + k * 45} y1={140} x2={545 + k * 45} y2={680} stroke="#3A2214" strokeWidth={3} />)}
        </motion.g>
        {/* the ice sheet over the doors melts as pairs are found */}
        <motion.g animate={{ opacity: solved ? 0 : 0.9 - (matched / 16) * 0.7 }} transition={{ duration: 0.8 }}>
          <rect x={230} y={140} width={540} height={540} fill="#BFE9FF" opacity={0.55} />
          <path d="M260 200 L330 300 L300 380 L380 470 M720 180 L650 260 L690 350 L610 430 M420 640 L470 560 L540 600 L600 520" stroke="#fff" strokeWidth={3} fill="none" opacity={0.7} />
        </motion.g>
      </g>
      {/* icicles */}
      {Array.from({ length: 16 }, (_, k) => {
        const x = 250 + k * 33, t = (x - 500) / 270;
        const y = 290 - Math.sqrt(Math.max(0, 1 - t * t)) * 150;
        const len = 18 + ((k * 7) % 5) * 9;
        return <g key={k}>
          <path d={`M${x - 8} ${y} L${x} ${y + len} L${x + 8} ${y} Z`} fill="#DFF6FF" stroke="#9ED6F2" strokeWidth={1} />
          {k % 3 === 0 && <motion.circle cx={x} cy={y + len} r={3} fill="#BFE9FF" animate={{ cy: [y + len, y + len + 120], opacity: [1, 0] }} transition={{ duration: 1.4, repeat: Infinity, delay: k * 0.37, repeatDelay: 1.5 + (k % 4) }} />}
        </g>;
      })}

      {/* keystone with the 8 pair-lights */}
      <circle cx={500} cy={95} r={34} fill="#2A3358" stroke="#8FD3F5" strokeWidth={3} />
      <text x={500} y={108} textAnchor="middle" fontSize={34}>{solved ? '🔓' : '❄️'}</text>
      {Array.from({ length: 8 }, (_, k) => {
        const a = Math.PI + ((k + 0.5) / 8) * Math.PI;
        const lit = k < matched / 2;
        return <circle key={k} cx={500 + Math.cos(a) * 58} cy={98 + Math.sin(a) * 50} r={7} fill={lit ? '#FFD66B' : '#1A2142'} stroke={lit ? '#FFF6D6' : '#5B6890'} strokeWidth={2} filter={lit ? 'url(#softGlow)' : undefined} />;
      })}

      {/* torches */}
      {[105, 895].map((x) => (
        <g key={x}>
          <rect x={x - 6} y={330} width={12} height={60} rx={3} fill="#4A2C1A" />
          <path d={`M${x - 16} 330 L${x + 16} 330 L${x + 10} 344 L${x - 10} 344 Z`} fill="#2B2B36" />
          <Flame x={x} y={330} s={1.1} />
        </g>
      ))}

      {/* crystals */}
      {!solved && cards.map((c, i) => {
        const { x, y } = pos(i);
        const open = !!c.face;
        return (
          <g key={i} transform={`translate(${x} ${y})`} style={{ cursor: open ? 'default' : 'pointer' }} onClick={() => { if (!open) quest('flip', { i }).catch(() => {}); }}>
            <motion.g initial={false} animate={{ y: [0, -4, 0] }} transition={{ duration: 3 + (i % 4) * 0.4, repeat: Infinity, delay: i * 0.2 }}>
              <motion.g whileHover={open ? undefined : { scale: 1.12 }} whileTap={open ? undefined : { scale: 0.92 }}>
                {c.matched ? (
                  <>
                    <motion.circle r={54} fill="#FFD66B" opacity={0.35} filter="url(#bigGlow)" animate={{ opacity: [0.25, 0.55, 0.25] }} transition={{ duration: 1.8, repeat: Infinity }} />
                    <polygon points={HEX} fill="url(#gGold)" stroke="#FFF6D6" strokeWidth={3} />
                    <text y={16} textAnchor="middle" fontSize={44}>{c.face}</text>
                  </>
                ) : open ? (
                  <motion.g initial={{ scale: 0.6, rotate: -15 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }}>
                    <polygon points={HEX} fill="#D6F2FF" stroke="#fff" strokeWidth={3} opacity={0.9} />
                    <circle r={36} fill="url(#gOrb)" />
                    <path d="M-30 -30 L-8 -6 L-20 14 M28 -26 L10 -2 L24 22" stroke="#7CC4EA" strokeWidth={2.5} fill="none" />
                    <text y={16} textAnchor="middle" fontSize={44}>{c.face}</text>
                  </motion.g>
                ) : (
                  <>
                    <ellipse cy={52} rx={34} ry={7} fill="#000" opacity={0.25} />
                    <polygon points={HEX} fill="url(#gIce)" stroke="#E9FAFF" strokeWidth={3} />
                    <path d="M0 -48 L0 48 M-41 -24 L41 24 M41 -24 L-41 24" stroke="#fff" strokeOpacity=".35" strokeWidth={2} />
                    <polygon points="-20,-30 -4,-40 -12,-12" fill="#fff" opacity={0.7} />
                    <g clipPath="url(#gHexClip)"><g transform="rotate(-35)">
                      <motion.rect x={-80} y={-6} width={40} height={10} fill="#fff" initial={{ opacity: 0, x: 0 }} animate={{ opacity: [0, 0.85, 0], x: [0, 120] }} transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 3 + (i % 5), delay: i * 0.3 }} />
                    </g></g>
                  </>
                )}
              </motion.g>
            </motion.g>
          </g>
        );
      })}

      <Bursts items={bursts} />
      <SceneSnow n={35} />

      <AnimatePresence>
        {combo >= 2 && !solved && (
          <motion.g key={comboKey} initial={{ opacity: 0, scale: 0.4, y: 20 }} animate={{ opacity: [0, 1, 1, 0], scale: [0.4, 1.3, 1, 1], y: -30 }} transition={{ duration: 1.6 }}>
            <text x={500} y={340} textAnchor="middle" fontSize={64} fontWeight={900} fill="#FFD66B" stroke="#7A2E00" strokeWidth={4} paintOrder="stroke" fontFamily="Inter, sans-serif">COMBO ×{combo}!</text>
          </motion.g>
        )}
      </AnimatePresence>
      {solved && (
        <motion.text x={500} y={420} textAnchor="middle" fontSize={70} fontWeight={900} fill="#fff" stroke="#6B2BB5" strokeWidth={6} paintOrder="stroke" fontFamily="Inter, sans-serif" initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 1.2, type: 'spring' }}>GATE OPEN!</motion.text>
      )}
    </Stage>
  );
}
