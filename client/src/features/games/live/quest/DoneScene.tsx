import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Guide, SharedDefs, Stage, Stars, useGuide } from './kit';

/** Inside the open vault: the team has finished and watches the race. */
export function DoneScene() {
  const [guide, say] = useGuide('You made it! Watch the map while the other teams catch up.');
  useEffect(() => { const t = setInterval(() => say('Legendary questing, team! 🏆', 'happy', 3000), 9000); return () => clearInterval(t); }, [say]);
  return (
    <Stage over="Quest complete" title="Inside the Aurora Vault" tint="#FFD66B" guide={<Guide line={guide.line} mood={guide.mood} side="left" />}>
      <SharedDefs />
      <defs>
        <radialGradient id="dGlow" cx=".5" cy=".45"><stop offset="0" stopColor="#FFF6D6" /><stop offset=".35" stopColor="#FFD66B" /><stop offset=".7" stopColor="#7C3AED" /><stop offset="1" stopColor="#0A0B2A" /></radialGradient>
      </defs>
      <rect width={1000} height={680} fill="url(#dGlow)" />
      <Stars n={50} h={680} />
      <g>
        {Array.from({ length: 16 }, (_, k) => <line key={k} x1={500} y1={300} x2={500 + Math.cos(k * 0.39) * 700} y2={300 + Math.sin(k * 0.39) * 700} stroke="#FFF6D6" strokeOpacity={0.18} strokeWidth={18} />)}
        <animateTransform attributeName="transform" type="rotate" from="0 500 300" to="360 500 300" dur="40s" repeatCount="indefinite" />
      </g>
      {/* gold piles */}
      {[[200, 600, 160], [800, 610, 170], [500, 650, 260]].map(([x, y, w], k) => (
        <g key={k}>
          <ellipse cx={x} cy={y} rx={w} ry={50} fill="#C88A1A" />
          {Array.from({ length: 14 }, (_, j) => <ellipse key={j} cx={x - w * 0.8 + ((j * 37) % (w * 1.6))} cy={y - 20 - ((j * 13) % 30)} rx={16} ry={7} fill="#FFD66B" stroke="#8A5A0A" />)}
        </g>
      ))}
      {/* pedestal + floating star shard */}
      <path d="M430 560 L570 560 L550 470 L450 470 Z" fill="#3A2A6A" stroke="#C4B5FD" strokeWidth={3} />
      <rect x={420} y={455} width={160} height={20} rx={6} fill="#5A4A9A" />
      <motion.g animate={{ y: [0, -24, 0] }} transition={{ duration: 3, repeat: Infinity }}>
        <circle cx={500} cy={320} r={110} fill="#FFF6D6" opacity={0.5} filter="url(#bigGlow)" />
        <text x={500} y={370} textAnchor="middle" fontSize={150}>⭐</text>
      </motion.g>
      {Array.from({ length: 20 }, (_, k) => (
        <motion.text key={k} x={100 + ((k * 47) % 800)} fontSize={18 + (k % 3) * 8} fill="#FFF6D6" initial={{ y: 700, opacity: 0 }} animate={{ y: [700, 80], opacity: [0, 1, 0] }} transition={{ duration: 5 + (k % 4), repeat: Infinity, delay: k * 0.4 }}>✦</motion.text>
      ))}
      <text x={500} y={140} textAnchor="middle" fontSize={56} fontWeight={900} fill="#fff" stroke="#3B1A7A" strokeWidth={6} paintOrder="stroke" fontFamily="Inter, sans-serif">QUEST COMPLETE!</text>
    </Stage>
  );
}
