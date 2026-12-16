import { useEffect, useRef, useState } from 'react';
import { Box, Button, ButtonBase, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { QUEST_BELLS, type QuestView } from '@loons-santa/shared';
import { Bursts, Guide, HUD, SharedDefs, Stage, Stars, useBursts, useGuide, type Q } from './kit';
import { useTimeLeft } from '../useLiveRoom';
import { fonts } from '@/theme/tokens';
import { sfx } from './fx';

type V = Extract<QuestView, { kind: 'vault' }>;
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const CX = 500, CY = 330;
const RINGS = [
  { r: 250, n: 10, label: (k: number) => String(k), tint: '#BFE9FF' },
  { r: 190, n: 26, label: (k: number) => ALPHA[k], tint: '#C4B5FD' },
  { r: 132, n: 4, label: (k: number) => QUEST_BELLS[k].name[0], tint: '#F5B841' },
];

export function VaultScene({ v, quest, solved }: { v: V; quest: Q; solved: boolean }) {
  const [guide, say] = useGuide('Three rings, three clues. Agree as a team before you pull!');
  const [bursts, fire] = useBursts();
  const [shake, setShake] = useState(0);
  const [alarm, setAlarm] = useState(0);
  const [handle, setHandle] = useState(0);
  const locked = useTimeLeft(v.lockedUntil > Date.now() ? v.lockedUntil : undefined);
  const prev = useRef(v.rings);

  useEffect(() => { if (v.rings.some((x, k) => x !== prev.current[k])) sfx.tick(); prev.current = v.rings; }, [v.rings]);
  useEffect(() => { if (solved) { sfx.vaultOpen(); fire(CX, CY, '#FFD66B', 'stars'); say('IT’S OPEN!!! You did it!', 'wow', 6000); } }, [solved, fire, say]);

  const spin = (ring: number, d: number) => { if (!solved) quest('spin', { ring, d }).catch(() => {}); };
  const pull = () => {
    setHandle((h) => h + 1);
    sfx.clunk();
    quest('open').catch(() => { setShake((s) => s + 1); setAlarm((a) => a + 1); sfx.alarm(); say('BZZT! Wrong combination. The vault locks for 15 seconds!', 'oops', 4000); });
  };
  const values = [String(v.rings[0]), ALPHA[v.rings[1]], QUEST_BELLS[v.rings[2]].name];
  const tints = [RINGS[0].tint, RINGS[1].tint, QUEST_BELLS[v.rings[2]].color];

  return (
    <Stage over="Final · The Aurora Vault" title="Crack the Aurora Vault" tint="#5EEAD4" shake={shake}
      guide={<Guide line={guide.line} mood={guide.mood} side="left" />}
      footer={
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'repeat(3, minmax(0,1fr)) auto' }, gap: 1.25, alignItems: 'stretch' }}>
          {v.clues.map((c, k) => (
            <Box key={k} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.25, borderRadius: '16px', background: 'rgba(5,8,22,.7)', border: `1px solid ${tints[k]}66` }}>
              <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                <ButtonBase onClick={() => spin(k, 1)} aria-label={`Ring ${k + 1} up`} sx={{ borderRadius: '8px', p: 0.5, '&:hover': { background: 'rgba(255,255,255,.08)' } }}><ChevronUp size={22} /></ButtonBase>
                <ButtonBase onClick={() => spin(k, -1)} aria-label={`Ring ${k + 1} down`} sx={{ borderRadius: '8px', p: 0.5, '&:hover': { background: 'rgba(255,255,255,.08)' } }}><ChevronDown size={22} /></ButtonBase>
              </Box>
              <Box sx={{ minWidth: 62, textAlign: 'center', fontFamily: fonts.mono, fontWeight: 900, fontSize: k === 2 ? 17 : 28, color: tints[k] }}>{values[k]}</Box>
              <Box>
                <Typography sx={{ ...HUD, fontSize: 10, color: tints[k] }}>Ring {k + 1}</Typography>
                <Typography sx={{ fontSize: 13.5, color: 'rgba(245,235,214,.9)' }}>{c}</Typography>
              </Box>
            </Box>
          ))}
          <Button variant="gold" size="large" disabled={locked > 0 || solved} startIcon={<Sparkles size={18} />} onClick={pull} sx={{ minHeight: 64, px: 3, fontSize: 16 }}>
            {locked > 0 ? `Locked… ${Math.ceil(locked / 1000)} s` : 'Pull the handle!'}
          </Button>
        </Box>
      }>
      <SharedDefs />
      <defs>
        <radialGradient id="vSteel" cx=".4" cy=".35"><stop offset="0" stopColor="#E6EEF8" /><stop offset=".5" stopColor="#8A9AB5" /><stop offset="1" stopColor="#3A4660" /></radialGradient>
        <radialGradient id="vRing" cx=".5" cy=".5"><stop offset=".8" stopColor="#5A6A88" /><stop offset="1" stopColor="#2A3248" /></radialGradient>
        <radialGradient id="vTreasure"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".3" stopColor="#FFE9A8" /><stop offset=".7" stopColor="#5EEAD4" /><stop offset="1" stopColor="#3B1A7A" /></radialGradient>
        <linearGradient id="vWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0A1430" /><stop offset="1" stopColor="#1A1040" /></linearGradient>
      </defs>
      <rect width={1000} height={680} fill="url(#vWall)" />
      <Stars n={40} h={680} />
      {/* aurora behind */}
      <motion.path d="M-20 600 C 200 420, 400 640, 620 460 S 960 520, 1020 380" stroke="#5EEAD4" strokeOpacity=".25" strokeWidth={70} fill="none" filter="url(#bigGlow)" animate={{ strokeOpacity: [0.15, 0.35, 0.15] }} transition={{ duration: 6, repeat: Infinity }} />
      {/* alarm lights */}
      {[90, 910].map((x) => (
        <g key={x}>
          <rect x={x - 22} y={40} width={44} height={18} rx={4} fill="#2A3248" />
          <motion.circle key={alarm} cx={x} cy={74} r={20} fill={alarm && locked > 0 ? '#FF3D4D' : '#3A1A22'} animate={alarm && locked > 0 ? { opacity: [1, 0.3, 1] } : {}} transition={{ duration: 0.5, repeat: Infinity }} />
          {alarm > 0 && locked > 0 && <circle cx={x} cy={74} r={60} fill="#FF3D4D" opacity={0.3} filter="url(#bigGlow)" />}
        </g>
      ))}

      {/* treasure glow behind the door */}
      <circle cx={CX} cy={CY} r={292} fill="#050816" />
      <motion.circle cx={CX} cy={CY} r={286} fill="url(#vTreasure)" animate={{ opacity: solved ? 1 : 0 }} transition={{ duration: 1 }} />
      {solved && <text x={CX} y={CY + 40} textAnchor="middle" fontSize={120}>⭐</text>}

      {/* the door */}
      <motion.g animate={solved ? { scaleX: 0.06, x: -240 } : { scaleX: 1, x: 0 }} transition={{ duration: 1.8, ease: 'easeInOut', delay: 0.8 }} style={{ originX: 0 }}>
        <circle cx={CX} cy={CY} r={290} fill="url(#vSteel)" stroke="#1A2034" strokeWidth={6} />
        {Array.from({ length: 24 }, (_, k) => { const a = (k / 24) * Math.PI * 2; return <circle key={k} cx={CX + Math.cos(a) * 272} cy={CY + Math.sin(a) * 272} r={7} fill="#3A4660" stroke="#E6EEF8" strokeOpacity={0.5} />; })}
        {RINGS.map((ring, k) => {
          const step = 360 / ring.n;
          return (
            <g key={k}>
              <circle cx={CX} cy={CY} r={ring.r} fill="url(#vRing)" stroke="#1A2034" strokeWidth={4} />
              <motion.g animate={{ rotate: -v.rings[k] * step }} transition={{ type: 'spring', stiffness: 120, damping: 14 }}>
                <circle cx={CX} cy={CY} r={ring.r - 4} fill="none" stroke={ring.tint} strokeOpacity={0.25} strokeWidth={2} />
                {Array.from({ length: ring.n }, (_, j) => {
                  const a = ((j * step - 90) * Math.PI) / 180;
                  const tr = ring.r - 26;
                  const x = CX + Math.cos(a) * tr, y = CY + Math.sin(a) * tr;
                  const isBell = k === 2;
                  return <g key={j} transform={`rotate(${j * step} ${x} ${y})`}>
                    {isBell ? <circle cx={x} cy={y} r={15} fill={QUEST_BELLS[j].color} stroke="#1A2034" strokeWidth={2} /> : null}
                    <text x={x} y={y + (k === 1 ? 6 : 8)} textAnchor="middle" fontSize={k === 1 ? 17 : 24} fontWeight={900} fill={isBell ? '#1A2034' : ring.tint} fontFamily="Inter, sans-serif">{ring.label(j)}</text>
                  </g>;
                })}
              </motion.g>
              {k < 2 && <circle cx={CX} cy={CY} r={RINGS[k + 1].r + 6} fill="none" stroke="#1A2034" strokeWidth={6} />}
            </g>
          );
        })}
        {/* top marker window */}
        <path d={`M${CX - 24} ${CY - 300} L${CX + 24} ${CY - 300} L${CX} ${CY - 270} Z`} fill="#FF5A6E" stroke="#fff" strokeWidth={2} />
        <rect x={CX - 26} y={CY - 254} width={52} height={150} rx={10} fill="none" stroke="#5EEAD4" strokeWidth={3} strokeDasharray="6 4" opacity={0.8} />
        {/* the handle */}
        <g style={{ cursor: locked > 0 ? 'not-allowed' : 'pointer' }} onClick={() => locked <= 0 && !solved && pull()}>
          <circle cx={CX} cy={CY} r={78} fill="url(#vSteel)" stroke="#1A2034" strokeWidth={4} />
          <motion.g key={handle} animate={{ rotate: handle ? [0, 120, 90] : 0 }} transition={{ duration: 0.8 }}>
            <circle cx={CX} cy={CY} r={80} fill="transparent" />
            {[0, 1, 2].map((k) => { const a = (k / 3) * Math.PI * 2; return <g key={k}><line x1={CX} y1={CY} x2={CX + Math.cos(a) * 66} y2={CY + Math.sin(a) * 66} stroke="#2A3248" strokeWidth={14} strokeLinecap="round" /><circle cx={CX + Math.cos(a) * 66} cy={CY + Math.sin(a) * 66} r={13} fill="#C8D2E4" stroke="#2A3248" strokeWidth={3} /></g>; })}
            <circle cx={CX} cy={CY} r={26} fill="#2A3248" stroke="#C8D2E4" strokeWidth={3} />
          </motion.g>
          <text x={CX} y={CY + 7} textAnchor="middle" fontSize={20}>{locked > 0 ? '⏳' : '🔒'}</text>
        </g>
      </motion.g>
      {/* steam while locked */}
      {locked > 0 && Array.from({ length: 6 }, (_, k) => <motion.circle key={k} cx={CX - 200 + k * 80} cy={CY + 280} r={20} fill="#fff" initial={{ opacity: 0.5, cy: CY + 280 }} animate={{ opacity: 0, cy: CY + 180, r: 50 }} transition={{ duration: 1.5, repeat: Infinity, delay: k * 0.25 }} />)}
      <Bursts items={bursts} />
      {solved && <motion.text x={500} y={640} textAnchor="middle" fontSize={56} fontWeight={900} fill="#fff" stroke="#3B1A7A" strokeWidth={6} paintOrder="stroke" fontFamily="Inter, sans-serif" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: 1.6 }}>THE VAULT IS OPEN!</motion.text>}
    </Stage>
  );
}
