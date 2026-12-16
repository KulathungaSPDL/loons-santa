import { useState } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { KeyRound } from 'lucide-react';
import type { QuestKeys, QuestNode, QuestView } from '@loons-santa/shared';
import { Flame, Guide, HUD, SceneSnow, SharedDefs, Stage, Stars, useGuide, type Q } from './kit';
import { fonts } from '@/theme/tokens';
import { sfx } from './fx';

type V = Extract<QuestView, { kind: 'fork' }>;
const THEME: Partial<Record<QuestNode, { color: string; deep: string; icon: string }>> = {
  ember: { color: '#FF9A3D', deep: '#5A1A05', icon: '📜' },
  glacier: { color: '#6FD3FF', deep: '#0A2B55', icon: '🧊' },
  bells: { color: '#F5B841', deep: '#3D2A05', icon: '🔔' },
  riddles: { color: '#F472B6', deep: '#40103A', icon: '🛷' },
};

export function ForkScene({ v, quest, second, keys }: { v: V; quest: Q; second: boolean; keys: QuestKeys }) {
  const [guide, say] = useGuide(second ? 'Another crossroads! Which way, team?' : 'The path splits! Talk it over, then pick a portal.');
  const [hover, setHover] = useState<number | null>(null);
  const has = (need: string | null) => !need || (need === 'Frost Number' && keys.frost != null) || (need === 'Bell Song' && !!keys.song);
  const choose = (node: QuestNode) => { sfx.whoosh(); quest('choose', { node }).catch(() => {}); };

  return (
    <Stage over={second ? 'Crossroads · 2 of 2' : 'Crossroads · 1 of 2'} title="Choose your path" tint="#C084FC"
      guide={<Guide line={guide.line} mood={guide.mood} side="left" />}
      footer={
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: '1fr 1fr' }, gap: 1.5 }}>
          {v.options.map((o, i) => {
            const t = THEME[o.node]!;
            return (
              <ButtonBase key={o.node} onClick={() => choose(o.node)} onMouseEnter={() => { setHover(i); say(o.needs ? `Uses your ${o.needs}. ${has(o.needs) ? 'You have it!' : ''}` : 'No key needed… but it’s trickier!', 'idle', 2500); }} onMouseLeave={() => setHover(null)}
                sx={{ display: 'block', textAlign: 'left', p: 2, borderRadius: '18px', background: `linear-gradient(150deg, ${t.color}2A, rgba(8,12,30,.85))`, border: `2px solid ${hover === i ? t.color : `${t.color}55`}`, boxShadow: hover === i ? `0 0 40px -8px ${t.color}` : 'none', transition: 'all .2s' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                  <Typography sx={{ fontSize: 34 }}>{t.icon}</Typography>
                  <Box sx={{ flex: 1 }}>
                    <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 22, color: '#fff', lineHeight: 1.1 }}>{o.title}</Typography>
                    <Typography sx={{ ...HUD, fontSize: 10.5, color: t.color }}>{o.difficulty}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.4, borderRadius: 99, background: 'rgba(0,0,0,.35)', fontSize: 12, color: has(o.needs) ? '#5EEAD4' : '#FF8A95', whiteSpace: 'nowrap' }}><KeyRound size={13} />{o.needs ?? 'No key'}</Box>
                </Box>
                <Typography sx={{ mt: 1, fontSize: 13.5, color: 'rgba(245,235,214,.8)' }}>{o.blurb}</Typography>
              </ButtonBase>
            );
          })}
        </Box>
      }>
      <SharedDefs />
      <defs>
        <linearGradient id="fSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0A0B2A" /><stop offset="1" stopColor="#2D2370" /></linearGradient>
        {v.options.map((o) => { const t = THEME[o.node]!; return (
          <radialGradient key={o.node} id={`fP${o.node}`} cx=".5" cy=".6"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".25" stopColor={t.color} /><stop offset="1" stopColor={t.deep} /></radialGradient>
        ); })}
      </defs>
      <rect width={1000} height={680} fill="url(#fSky)" />
      <Stars n={70} h={300} />
      <motion.path d="M-20 140 C 260 60, 520 180, 760 80 S 980 120, 1020 70" stroke="#C084FC" strokeOpacity=".3" strokeWidth={60} fill="none" filter="url(#bigGlow)" animate={{ strokeOpacity: [0.15, 0.4, 0.15] }} transition={{ duration: 6, repeat: Infinity }} />
      {/* hills + pine forest */}
      <path d="M0 430 Q 200 360 420 420 T 1000 400 L1000 680 L0 680 Z" fill="#1B2350" />
      {Array.from({ length: 22 }, (_, k) => { const x = (k * 53) % 1000, h = 70 + (k * 37) % 60, y = 430 + (k % 3) * 8; return <path key={k} d={`M${x} ${y - h} L${x + 22} ${y} L${x - 22} ${y} Z`} fill="#0F1A3A" />; })}
      <path d="M0 520 Q 500 470 1000 520 L1000 680 L0 680 Z" fill="#E8F0FF" />
      {/* the forking path */}
      <path d="M440 680 Q 470 600 500 560 Q 420 500 270 470 L 300 460 Q 460 480 500 540 Q 540 480 700 460 L 730 470 Q 580 500 500 560 Q 530 600 560 680 Z" fill="#C9D6F0" />

      {/* portals */}
      {v.options.map((o, i) => {
        const t = THEME[o.node]!;
        const cx = i === 0 ? 240 : 760, cy = 360;
        const on = hover === i;
        return (
          <g key={o.node} style={{ cursor: 'pointer' }} onClick={() => choose(o.node)} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <motion.ellipse cx={cx} cy={cy} rx={150} ry={170} fill={t.color} filter="url(#bigGlow)" animate={{ opacity: on ? [0.5, 0.8, 0.5] : [0.2, 0.4, 0.2] }} transition={{ duration: 2, repeat: Infinity }} />
            <path d={`M${cx - 110} ${cy + 120} L${cx - 110} ${cy - 40} Q${cx - 110} ${cy - 160} ${cx} ${cy - 160} Q${cx + 110} ${cy - 160} ${cx + 110} ${cy - 40} L${cx + 110} ${cy + 120} Z`} fill="#3A3F63" stroke="#1A1D38" strokeWidth={4} />
            <path d={`M${cx - 80} ${cy + 120} L${cx - 80} ${cy - 30} Q${cx - 80} ${cy - 125} ${cx} ${cy - 125} Q${cx + 80} ${cy - 125} ${cx + 80} ${cy - 30} L${cx + 80} ${cy + 120} Z`} fill={`url(#fP${o.node})`} />
            {/* swirling portal */}
            <g>
              {[0, 1, 2].map((r) => <ellipse key={r} cx={cx} cy={cy + 10} rx={60 - r * 16} ry={90 - r * 22} fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={3} strokeDasharray="30 20" />)}
              <animateTransform attributeName="transform" type="rotate" from={`0 ${cx} ${cy + 10}`} to={`360 ${cx} ${cy + 10}`} dur={on ? '3s' : '9s'} repeatCount="indefinite" />
            </g>
            <motion.text x={cx} y={cy + 30} textAnchor="middle" fontSize={on ? 86 : 70} animate={{ y: [0, -10, 0] }} transition={{ duration: 2.2, repeat: Infinity }}>{t.icon}</motion.text>
            <path d={`M${cx - 120} ${cy - 40} Q${cx} ${cy - 190} ${cx + 120} ${cy - 40}`} stroke="#F4F8FF" strokeWidth={14} fill="none" strokeLinecap="round" />
            <rect x={cx - 110} y={cy - 236} width={220} height={44} rx={12} fill="rgba(5,8,22,.75)" stroke={t.color} strokeWidth={2} />
            <text x={cx} y={cy - 206} textAnchor="middle" fontSize={22} fontWeight={800} fill="#fff" fontFamily="Inter, sans-serif">{o.title}</text>
          </g>
        );
      })}

      {/* signpost */}
      <rect x={493} y={300} width={14} height={240} fill="#5A3A22" />
      <motion.g animate={{ rotate: [-2, 2, -2] }} transition={{ duration: 3, repeat: Infinity }}>
        <path d="M500 330 L400 330 L380 352 L400 374 L500 374 Z" fill="#8A5A32" stroke="#3A2214" strokeWidth={3} />
        <text x={445} y={360} textAnchor="middle" fontSize={20}>{THEME[v.options[0].node]!.icon}</text>
        <path d="M500 390 L600 390 L620 412 L600 434 L500 434 Z" fill="#8A5A32" stroke="#3A2214" strokeWidth={3} />
        <text x={555} y={420} textAnchor="middle" fontSize={20}>{THEME[v.options[1].node]!.icon}</text>
      </motion.g>
      <path d="M488 300 Q 500 286 512 300 Z" fill="#F4F8FF" />
      <rect x={470} y={520} width={60} height={8} rx={4} fill="#3A2214" />
      <Flame x={500} y={296} s={0.6} />
      <SceneSnow n={30} />
    </Stage>
  );
}
