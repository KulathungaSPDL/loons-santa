import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, TextField, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, RotateCcw, Send, Vote } from 'lucide-react';
import type { ImposterSecret, ImposterState, LivePlayer } from '@loons-santa/shared';
import { Confetti } from '@/components/animations/Confetti';
import { useToast } from '@/context/ToastProvider';
import { colors, fonts } from '@/theme/tokens';
import { useTimeLeft } from './useLiveRoom';
import { Flame, Guide, HUD, SceneSnow, SharedDefs, useGuide } from './quest/kit';
import { sfx } from './quest/fx';

type Act = (event: string, extra?: object) => Promise<unknown>;
interface Props { state: ImposterState; secret: ImposterSecret | null; meId: string; isHost: boolean; act: Act; onAgain: () => void }

const RED = '#FF4D5E';
const GREEN = '#3FD48A';

export function ImposterView({ state, secret, meId, isHost, act, onAgain }: Props) {
  const toast = useToast();
  const send = (event: string, extra: object) => act(event, extra).catch((e: Error) => { toast({ tone: 'error', title: e.message }); throw e; });
  const mine = secret && secret.round === state.round ? secret : null;
  const table = useMemo(() => {
    const ids = state.roundPlayers.length ? state.roundPlayers : state.players.map((p) => p.id);
    return ids.map((id) => state.players.find((p) => p.id === id)).filter(Boolean) as LivePlayer[];
  }, [state.roundPlayers, state.players]);

  if (state.phase === 'final') return <ImposterFinal state={state} meId={meId} isHost={isHost} onAgain={onAgain} />;

  return (
    <Box>
      <TopBar state={state} />
      <Lodge state={state} table={table} secret={mine} meId={meId} onVote={(target) => { sfx.pop(); send('imposter:vote', { target }).catch(() => {}); }} />
      <Box sx={{ mt: 2, display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: '300px minmax(0,1fr) 280px' }, gap: 2, alignItems: 'start' }}>
        <SecretCard secret={mine} />
        <ActionPanel state={state} secret={mine} meId={meId} table={table} send={send} />
        <Scores state={state} meId={meId} />
      </Box>
    </Box>
  );
}

// ——— Top bar ———

const PHASE_LABEL: Record<string, string> = { role: 'Secret roles', clues: 'Clue time', discuss: 'Discuss!', vote: 'Vote!', result: 'The reveal', guess: 'Last chance', roundEnd: 'Round over' };

function TopBar({ state }: { state: ImposterState }) {
  const left = useTimeLeft(state.endsAt ?? undefined);
  const s = Math.ceil(left / 1000);
  const urgent = s <= 10 && (state.phase === 'clues' || state.phase === 'vote' || state.phase === 'guess');
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', mb: 1.5 }}>
      <Box>
        <Typography sx={{ ...HUD, fontSize: 11, color: RED }}>Imposter Elf · Round {state.round} of {state.totalRounds}</Typography>
        <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 26, md: 34 }, color: '#fff', lineHeight: 1.05 }}>{PHASE_LABEL[state.phase] ?? ''}</Typography>
      </Box>
      {state.category && (
        <Box sx={{ px: 1.75, py: 0.75, borderRadius: 99, background: 'rgba(216,174,97,.15)', border: '1px solid rgba(216,174,97,.45)', fontFamily: fonts.ui, fontWeight: 700, fontSize: 14, color: colors.goldSoft }}>
          Category: {state.category}
        </Box>
      )}
      <Box sx={{ ml: 'auto' }}>
        {state.endsAt && (
          <motion.div key={urgent ? s : 'calm'} animate={urgent ? { scale: [1.25, 1] } : {}}>
            <Box sx={{ minWidth: 86, textAlign: 'center', px: 2, py: 0.75, borderRadius: '14px', fontFamily: fonts.mono, fontWeight: 800, fontSize: 26, color: urgent ? '#fff' : colors.goldSoft, background: urgent ? RED : 'rgba(6,12,30,.7)', border: `1px solid ${urgent ? RED : 'rgba(216,174,97,.4)'}`, boxShadow: urgent ? `0 0 30px ${RED}` : 'none' }}>
              {s}s
            </Box>
          </motion.div>
        )}
      </Box>
    </Box>
  );
}

// ——— The lodge scene ———

interface Seat { p: LivePlayer; x: number; y: number; s: number }

function seatsFor(players: LivePlayer[]): Seat[] {
  const n = players.length;
  const outer = Math.min(n, 14);
  const out: Seat[] = [];
  players.forEach((p, k) => {
    const inner = k >= outer;
    const count = inner ? n - outer : outer;
    const idx = inner ? k - outer : k;
    const a = Math.PI / 2 + (Math.PI * 2 * (idx + (inner ? 0 : 0.5))) / count; // nobody sits right in front of the table
    const rx = inner ? 250 : n > 10 ? 420 : 380, ry = inner ? 70 : n > 10 ? 150 : 140;
    const x = 500 + Math.cos(a) * rx, y = 430 + Math.sin(a) * ry;
    const s = (0.62 + ((y - 280) / 300) * 0.45) * (n > 14 ? 0.82 : n > 10 ? 0.9 : 1);
    out.push({ p, x, y, s });
  });
  return out;
}

function Lodge({ state, table, secret, meId, onVote }: { state: ImposterState; table: LivePlayer[]; secret: ImposterSecret | null; meId: string; onVote: (id: string) => void }) {
  const seats = useMemo(() => seatsFor(table), [table]);
  const byId = useMemo(() => new Map(seats.map((s) => [s.p.id, s])), [seats]);
  const [guide, say] = useGuide('Welcome to the Elf Lodge! One of us is not who they seem…');
  const r = state.result;
  const [stage, setStage] = useState<'votes' | 'drum' | 'reveal'>('reveal');
  const canVote = state.phase === 'vote' && !!secret && secret.role !== 'spectator';

  // Phase commentary + sounds
  const prevPhase = useRef(state.phase);
  useEffect(() => {
    if (prevPhase.current === state.phase) return;
    prevPhase.current = state.phase;
    if (state.phase === 'role') { sfx.whoosh(); say('Shh… check your secret card. Don’t show anyone!', 'idle', 5000); }
    if (state.phase === 'clues') say('Give ONE clue. Elves: prove you know the word. Imposter: blend in!', 'idle', 6000);
    if (state.phase === 'discuss') { sfx.jingle(); say('Hmm… whose clue smells fishy? 🐟', 'wow', 6000); }
    if (state.phase === 'vote') { sfx.bell(1); say('Vote time! Tap the elf you suspect.', 'idle', 5000); }
    if (state.phase === 'guess' && r?.winner === null) say('Caught! But they can still guess the word…', 'wow', 6000);
  }, [state.phase, r?.winner, say]);

  // Result sequence: snowballs fly → drumroll spotlight → reveal
  useEffect(() => {
    if (state.phase !== 'result' || !r) return;
    setStage('votes');
    const t1 = setTimeout(() => { setStage('drum'); sfx.drumroll(2); }, 2000);
    const t2 = setTimeout(() => {
      setStage('reveal');
      const good = r.caught;
      sfx.sting(good);
      say(r.accused == null ? 'A tie! Nobody is voted out… the imposter slips away!' : good ? 'GOTCHA! We caught the imposter!' : 'Oh no… an innocent elf! 😱', good ? 'happy' : 'oops', 6000);
    }, 4200);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [state.phase, r, say]);

  // When the guess is decided
  const prevWinner = useRef(r?.winner);
  useEffect(() => {
    if (state.phase === 'guess' && r?.winner && prevWinner.current !== r.winner) { sfx.sting(r.winner === 'elves'); say(r.winner === 'elves' ? 'Wrong guess! The elves win the round! 🎉' : 'They guessed it! The imposter steals the round! 😈', r.winner === 'elves' ? 'happy' : 'oops', 6000); }
    prevWinner.current = r?.winner;
  }, [state.phase, r?.winner, say]);

  const showClues = ['discuss', 'vote', 'result', 'guess', 'roundEnd'].includes(state.phase);
  const clueOf = new Map(state.clues.map((c) => [c.playerId, c.clue]));
  const revealed = (state.phase === 'result' && stage === 'reveal') || state.phase === 'guess' || state.phase === 'roundEnd';
  const spotlight = state.phase === 'result' && stage !== 'votes' && r?.accused ? byId.get(r.accused) : null;
  const voteCounts = new Map<string, number>();
  if (r && (state.phase !== 'result' || stage !== 'votes')) for (const t of Object.values(r.votes)) voteCounts.set(t, (voteCounts.get(t) ?? 0) + 1);

  return (
    <Box sx={{ position: 'relative', borderRadius: { xs: '18px', md: '26px' }, overflow: 'hidden', border: '2px solid rgba(255,140,90,.4)', boxShadow: '0 0 0 6px rgba(5,8,22,.6), 0 30px 90px -30px #FF6A3D', userSelect: 'none' }}>
      <svg viewBox="0 0 1000 640" style={{ display: 'block', width: '100%', height: 'auto' }}>
        <SharedDefs />
        <defs>
          <linearGradient id="iWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3A1F14" /><stop offset="1" stopColor="#5A3220" /></linearGradient>
          <radialGradient id="iFire" cx=".5" cy=".7"><stop offset="0" stopColor="#FFB347" stopOpacity=".55" /><stop offset="1" stopColor="#FFB347" stopOpacity="0" /></radialGradient>
          <radialGradient id="iRug"><stop offset="0" stopColor="#B93643" /><stop offset=".7" stopColor="#8E2532" /><stop offset="1" stopColor="#5A1420" /></radialGradient>
          <linearGradient id="iTable" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9A6A3E" /><stop offset="1" stopColor="#5A3A22" /></linearGradient>
          <radialGradient id="iSpot" cx=".5" cy=".5"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset=".18" stopColor="#000" stopOpacity="0" /><stop offset=".32" stopColor="#000" stopOpacity=".78" /></radialGradient>
        </defs>
        {/* walls: planks */}
        <rect width={1000} height={640} fill="url(#iWall)" />
        {Array.from({ length: 21 }, (_, k) => <line key={k} x1={k * 50} y1={0} x2={k * 50} y2={300} stroke="#2A140C" strokeWidth={3} opacity={0.5} />)}
        <rect y={290} width={1000} height={350} fill="#4A2A18" />
        {Array.from({ length: 8 }, (_, k) => <line key={`f${k}`} x1={0} y1={300 + k * 46} x2={1000} y2={300 + k * 46} stroke="#2A140C" strokeOpacity={0.35} />)}
        {/* windows with snow */}
        {[130, 870].map((x) => (
          <g key={x}>
            <rect x={x - 70} y={50} width={140} height={150} rx={8} fill="#0E1A44" stroke="#7A4A2A" strokeWidth={10} />
            <circle cx={x + 30} cy={90} r={14} fill="#FFF6DA" opacity={0.9} />
            <line x1={x} y1={50} x2={x} y2={200} stroke="#7A4A2A" strokeWidth={6} />
            <line x1={x - 70} y1={125} x2={x + 70} y2={125} stroke="#7A4A2A" strokeWidth={6} />
            <path d={`M${x - 66} 196 Q ${x} 180 ${x + 66} 196 Z`} fill="#fff" />
          </g>
        ))}
        {/* fireplace */}
        <rect x={380} y={110} width={240} height={190} fill="#6B6B78" stroke="#2A2A33" strokeWidth={4} />
        {Array.from({ length: 5 }, (_, r) => Array.from({ length: 5 }, (_, c) => <rect key={`${r}${c}`} x={380 + c * 48 + (r % 2) * 24 - 24} y={110 + r * 38} width={46} height={36} fill="none" stroke="#2A2A33" strokeOpacity={0.4} />))}
        <rect x={360} y={96} width={280} height={22} rx={4} fill="#5A3A22" />
        <path d="M430 300 L430 200 Q430 160 500 160 Q570 160 570 200 L570 300 Z" fill="#1A0C06" />
        <ellipse cx={500} cy={260} rx={160} ry={120} fill="url(#iFire)" />
        <Flame x={480} y={292} s={0.9} /><Flame x={515} y={292} s={1.15} />
        <rect x={455} y={286} width={90} height={12} rx={6} fill="#4A2A18" />
        {/* stockings on the mantel */}
        {[400, 470, 530, 600].map((x, k) => <path key={x} d={`M${x} 118 l0 34 q0 10 10 10 l14 0 l0 -12 l-10 0 l0 -32 Z`} fill={['#B93643', '#3FAE7A', '#E3B24F', '#4F8FE3'][k]} stroke="#fff" strokeWidth={2} />)}
        {/* garland */}
        <path d="M0 18 Q 250 60 500 18 T 1000 18" stroke="#1E5A3A" strokeWidth={14} fill="none" />
        {Array.from({ length: 14 }, (_, k) => <motion.circle key={k} cx={35 + k * 70} cy={18 + Math.sin((k / 14) * Math.PI * 2) * 0 + (k % 2 ? 26 : 30) - (Math.abs(((35 + k * 70) % 500) - 250) / 250) * 22} r={6} fill={['#FF4D5E', '#FFD27A', '#5EEAD4'][k % 3]} animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.6, repeat: Infinity, delay: k * 0.2 }} />)}
        {/* rug + table */}
        <ellipse cx={500} cy={440} rx={470} ry={185} fill="url(#iRug)" opacity={0.9} />
        <ellipse cx={500} cy={448} rx={230} ry={78} fill="#2A140C" opacity={0.5} />
        <ellipse cx={500} cy={430} rx={230} ry={78} fill="url(#iTable)" stroke="#2A140C" strokeWidth={4} />
        <TableCenter state={state} stage={stage} />

        {/* elves */}
        {[...seats].sort((a, b) => a.y - b.y).map((seat) => {
          const id = seat.p.id;
          const isImp = !!r && r.imposters.includes(id);
          const phaseBubble =
            state.phase === 'clues' ? (state.submitted.includes(id) ? '✓' : '…') :
            showClues ? (clueOf.get(id) ?? '🤐') : null;
          const clueIndex = state.clues.findIndex((c) => c.playerId === id);
          return (
            <ElfSeat key={id} seat={seat} me={id === meId}
              bubble={phaseBubble} bubbleDelay={state.phase === 'discuss' ? Math.max(0, clueIndex) * 0.45 : 0} bubbleFresh={state.phase === 'discuss'}
              votable={canVote && id !== meId} chosen={secret?.myVote === id} onVote={() => onVote(id)}
              voted={state.phase === 'vote' && state.voted.includes(id)}
              votes={voteCounts.get(id) ?? 0}
              reveal={revealed && r ? (isImp ? 'imposter' : r.accused === id ? 'innocent' : null) : null}
              dim={!!spotlight && spotlight.p.id !== id}
              fellow={!!secret?.fellowImposters.includes(id)} />
          );
        })}

        {/* snowball votes flying */}
        {state.phase === 'result' && r && stage === 'votes' && Object.entries(r.votes).map(([from, to], k) => {
          const a = byId.get(from), b = byId.get(to);
          if (!a || !b) return null;
          return <motion.circle key={`${from}-${to}`} r={9} fill="#F4F8FF" stroke="#9FB0D6" strokeWidth={2} initial={{ cx: a.x, cy: a.y - 80 * a.s, opacity: 1 }} animate={{ cx: b.x, cy: [a.y - 80 * a.s, Math.min(a.y, b.y) - 200, b.y - 70 * b.s], opacity: [1, 1, 0.9] }} transition={{ duration: 0.9, delay: k * 0.12, ease: 'easeIn' }} />;
        })}

        {/* spotlight */}
        <AnimatePresence>
          {spotlight && (
            <g key="spot" transform={`translate(${spotlight.x - 500} ${spotlight.y - 100 * spotlight.s - 320})`} pointerEvents="none">
              <motion.rect x={-1000} y={-1000} width={3000} height={2640} fill="url(#iSpot)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }} />
            </g>
          )}
        </AnimatePresence>

        <SceneSnow n={10} />
        <RevealBanner state={state} stage={stage} table={table} />
      </svg>
      <Guide line={guide.line} mood={guide.mood} side="left" />
      <AnimatePresence>{state.phase === 'role' && secret && <RoleOverlay secret={secret} />}</AnimatePresence>
    </Box>
  );
}

function TableCenter({ state, stage }: { state: ImposterState; stage: string }) {
  const left = useTimeLeft(state.endsAt ?? undefined);
  const total = state.phase === 'clues' ? 45_000 : state.phase === 'vote' ? 30_000 : 30_000;
  const frac = Math.max(0, Math.min(1, left / total));
  return (
    <g pointerEvents="none">
      {(state.phase === 'clues' || state.phase === 'vote') && (
        <g>
          {/* a candle that burns down with the timer */}
          <rect x={486} y={340 + (1 - frac) * 70} width={28} height={70 * frac + 8} rx={4} fill={state.phase === 'vote' ? '#FFD27A' : '#F3E6CC'} />
          <Flame x={500} y={340 + (1 - frac) * 70} s={0.7} />
          <ellipse cx={500} cy={420} rx={36} ry={10} fill="#C8A270" />
        </g>
      )}
      {state.phase === 'discuss' && <motion.text x={500} y={448} textAnchor="middle" fontSize={64} animate={{ rotate: [-8, 8, -8] }} transition={{ duration: 1.5, repeat: Infinity }}>🕵️</motion.text>}
      {state.phase === 'role' && <motion.text x={500} y={450} textAnchor="middle" fontSize={64} animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 1, repeat: Infinity }}>✉️</motion.text>}
      {state.phase === 'result' && stage !== 'reveal' && <text x={500} y={450} textAnchor="middle" fontSize={60}>🥁</text>}
      {(state.phase === 'guess' || state.phase === 'roundEnd' || (state.phase === 'result' && stage === 'reveal')) && state.result && (
        <g>
          <rect x={360} y={372} width={280} height={62} rx={14} fill="#FFFDF6" stroke="#2A140C" strokeWidth={3} />
          <text x={500} y={394} textAnchor="middle" fontSize={13} fontWeight={800} fill="#8A5A32" fontFamily="Inter, sans-serif" letterSpacing="2">THE SECRET WORD WAS</text>
          <text x={500} y={424} textAnchor="middle" fontSize={26} fontWeight={900} fill="#2A140C" fontFamily="Georgia, serif">{state.result.word.toUpperCase()}</text>
        </g>
      )}
    </g>
  );
}

function ElfSeat({ seat, me, bubble, bubbleDelay, bubbleFresh, votable, chosen, onVote, voted, votes, reveal, dim, fellow }: {
  seat: Seat; me: boolean; bubble: string | null; bubbleDelay: number; bubbleFresh: boolean; votable: boolean; chosen: boolean; onVote: () => void; voted: boolean; votes: number; reveal: 'imposter' | 'innocent' | null; dim: boolean; fellow: boolean;
}) {
  const { p, x, y, s } = seat;
  const [hover, setHover] = useState(false);
  const color = p.avatarColor || '#3FAE7A';
  const glow = reveal === 'imposter' ? RED : reveal === 'innocent' ? GREEN : chosen ? '#FFD27A' : hover && votable ? '#FFFFFF' : null;
  const name = me ? 'You' : p.name.split(' ')[0];
  const bw = bubble ? Math.max(40, bubble.length * 11 + 24) : 0;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={dim ? 0.35 : p.connected ? 1 : 0.4}
      style={{ cursor: votable ? 'pointer' : 'default', transition: 'opacity .4s' }}
      onClick={votable ? onVote : undefined} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      {glow && <ellipse cx={0} cy={-70} rx={62} ry={92} fill={glow} opacity={0.35} filter="url(#bigGlow)" />}
      <ellipse cx={0} cy={2} rx={36} ry={9} fill="#000" opacity={0.3} />
      <motion.g animate={reveal === 'imposter' ? { y: [0, -16, 0], rotate: [0, -6, 6, 0] } : votable && hover ? { y: -6 } : { y: [0, -2, 0] }} transition={reveal ? { duration: 0.6 } : { duration: 2.4 + (p.name.length % 5) * 0.3, repeat: votable && hover ? 0 : Infinity }}>
        {/* legs + boots */}
        <rect x={-15} y={-26} width={11} height={22} fill="#2A3A2A" /><rect x={4} y={-26} width={11} height={22} fill="#2A3A2A" />
        <path d="M-20 -6 h18 v6 h-24 q0 -6 6 -6 Z M2 -6 h18 q6 0 6 6 h-24 Z" fill="#3A2214" />
        {/* tunic */}
        <path d="M-30 -24 L-22 -72 L22 -72 L30 -24 Z" fill={color} stroke="#1A1022" strokeWidth={2.5} />
        <path d="M-30 -24 l7 -8 l7 8 l7 -8 l7 8 l7 -8 l7 8 l7 -8 l7 8 Z" fill={color} stroke="#1A1022" strokeWidth={2} />
        <rect x={-24} y={-48} width={48} height={7} fill="#2A1A10" /><rect x={-5} y={-50} width={10} height={11} rx={2} fill="#F5B841" />
        {/* arms */}
        <path d="M-22 -68 q-18 14 -14 34" stroke={color} strokeWidth={10} fill="none" strokeLinecap="round" />
        <path d="M22 -68 q18 14 14 34" stroke={color} strokeWidth={10} fill="none" strokeLinecap="round" />
        {/* collar */}
        <path d="M-22 -72 q22 14 44 0 q-22 -6 -44 0 Z" fill="#fff" />
        {/* head */}
        <path d="M-27 -98 l-14 -10 l8 18 Z M27 -98 l14 -10 l-8 18 Z" fill="#F2C9A0" stroke="#1A1022" strokeWidth={2} />
        <circle cx={0} cy={-96} r={26} fill="#F7D6B4" stroke="#1A1022" strokeWidth={2.5} />
        <circle cx={-14} cy={-88} r={5} fill="#FF9A9A" opacity={0.6} /><circle cx={14} cy={-88} r={5} fill="#FF9A9A" opacity={0.6} />
        {reveal === 'imposter' ? (
          <g>
            <path d="M-16 -104 l10 5 M16 -104 l-10 5" stroke="#1A1022" strokeWidth={3} strokeLinecap="round" />
            <circle cx={-9} cy={-97} r={3.5} fill={RED} /><circle cx={9} cy={-97} r={3.5} fill={RED} />
            <path d="M-10 -84 q10 8 20 0" stroke="#1A1022" strokeWidth={3} fill="none" strokeLinecap="round" />
          </g>
        ) : (
          <g>
            <motion.g animate={{ scaleY: [1, 1, 0.1, 1] }} transition={{ duration: 4 + (p.name.length % 3), repeat: Infinity, times: [0, 0.9, 0.95, 1] }}>
              <circle cx={-9} cy={-98} r={3.5} fill="#1A1022" /><circle cx={9} cy={-98} r={3.5} fill="#1A1022" />
            </motion.g>
            <path d={reveal === 'innocent' ? 'M-8 -82 q8 -6 16 0' : 'M-8 -85 q8 7 16 0'} stroke="#1A1022" strokeWidth={2.5} fill="none" strokeLinecap="round" />
          </g>
        )}
        {/* hat */}
        <path d="M-27 -110 Q -10 -170 34 -160 Q 8 -150 24 -112 Z" fill={color} stroke="#1A1022" strokeWidth={2.5} />
        <rect x={-30} y={-118} width={60} height={12} rx={6} fill="#fff" stroke="#1A1022" strokeWidth={2} />
        <circle cx={35} cy={-160} r={8} fill="#F5B841" stroke="#1A1022" strokeWidth={2} />
        {reveal === 'imposter' && <text x={0} y={-180} textAnchor="middle" fontSize={34}>😈</text>}
        {reveal === 'innocent' && <text x={0} y={-180} textAnchor="middle" fontSize={34}>😇</text>}
        {fellow && !reveal && <text x={-36} y={-130} fontSize={20}>🤫</text>}
      </motion.g>

      {/* name tag */}
      <rect x={-50} y={10} width={100} height={26} rx={13} fill={me ? '#D8AE61' : 'rgba(10,6,20,.82)'} stroke={me ? '#fff' : 'rgba(255,255,255,.25)'} />
      <text x={0} y={29} textAnchor="middle" fontSize={16} fontWeight={800} fill={me ? '#1A1022' : '#fff'} fontFamily="Inter, sans-serif">{name.length > 10 ? `${name.slice(0, 9)}…` : name}{p.bot ? ' 🤖' : ''}</text>

      {/* speech bubble */}
      <AnimatePresence>
        {bubble && !reveal && (
          <motion.g key={bubble} initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 18, delay: bubbleFresh ? bubbleDelay : 0 }} style={{ originX: 0.5, originY: 1 }}>
            <rect x={-bw / 2} y={-232} width={bw} height={42} rx={14} fill={bubble === '✓' ? GREEN : bubble === '…' ? '#E8E4F2' : '#FFFDF6'} stroke="#1A1022" strokeWidth={2.5} />
            <path d="M-8 -191 l8 14 l8 -14" fill={bubble === '✓' ? GREEN : bubble === '…' ? '#E8E4F2' : '#FFFDF6'} stroke="#1A1022" strokeWidth={2.5} strokeLinejoin="round" />
            <rect x={-7} y={-193} width={14} height={4} fill={bubble === '✓' ? GREEN : bubble === '…' ? '#E8E4F2' : '#FFFDF6'} />
            <text x={0} y={-204} textAnchor="middle" fontSize={bubble.length > 12 ? 16 : 20} fontWeight={900} fill="#1A1022" fontFamily="Inter, sans-serif">{bubble}</text>
          </motion.g>
        )}
      </AnimatePresence>

      {/* voting badges */}
      {voted && <g><circle cx={34} cy={-40} r={13} fill={GREEN} stroke="#fff" strokeWidth={2} /><text x={34} y={-34} textAnchor="middle" fontSize={15} fontWeight={900} fill="#fff">✓</text></g>}
      {votes > 0 && (
        <motion.g initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring' }}>
          <circle cx={-38} cy={-58} r={20} fill="#F4F8FF" stroke="#9FB0D6" strokeWidth={3} />
          <text x={-38} y={-51} textAnchor="middle" fontSize={20} fontWeight={900} fill="#1A1022" fontFamily="Inter, sans-serif">{votes}</text>
        </motion.g>
      )}
      {chosen && <text x={0} y={60} textAnchor="middle" fontSize={14} fontWeight={800} fill="#FFD27A" fontFamily="Inter, sans-serif">YOUR VOTE</text>}
    </g>
  );
}

function RevealBanner({ state, stage, table }: { state: ImposterState; stage: string; table: LivePlayer[] }) {
  const r = state.result;
  if (!r) return null;
  const nameOf = (id: string) => table.find((p) => p.id === id)?.name.split(' ')[0] ?? 'Someone';
  let text: string | null = null, color = '#fff';
  if (state.phase === 'result' && stage === 'reveal') {
    if (!r.accused) { text = `TIE! ${r.imposters.map(nameOf).join(' & ')} ESCAPED!`; color = RED; }
    else if (r.caught) { text = `${nameOf(r.accused).toUpperCase()} IS THE IMPOSTER!`; color = GREEN; }
    else { text = `${nameOf(r.accused).toUpperCase()} WAS INNOCENT! IT WAS ${r.imposters.map(nameOf).join(' & ').toUpperCase()}`; color = RED; }
  } else if (state.phase === 'guess') {
    if (r.winner === null) { text = `${nameOf(r.accused!).toUpperCase()} IS GUESSING THE WORD…`; color = '#FFD27A'; }
    else { text = r.winner === 'elves' ? `“${r.guess ?? '…'}”? WRONG! ELVES WIN!` : `“${r.guess}”! THE IMPOSTER STEALS IT!`; color = r.winner === 'elves' ? GREEN : RED; }
  } else if (state.phase === 'roundEnd') { text = r.winner === 'elves' ? 'ROUND TO THE ELVES! 🎉' : 'ROUND TO THE IMPOSTER! 😈'; color = r.winner === 'elves' ? GREEN : RED; }
  if (!text) return null;
  const size = text.length > 34 ? 30 : 42;
  return (
    <motion.g key={text} initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}>
      <text x={500} y={74} textAnchor="middle" fontSize={size} fontWeight={900} fill={color} stroke="#1A1022" strokeWidth={7} paintOrder="stroke" fontFamily="Inter, sans-serif">{text}</text>
    </motion.g>
  );
}

function RoleOverlay({ secret }: { secret: ImposterSecret }) {
  const imp = secret.role === 'imposter';
  const spectator = secret.role === 'spectator';
  useEffect(() => { if (!spectator) (imp ? sfx.sting(false) : sfx.jingle()); }, [imp, spectator]);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: 'rgba(5,4,14,.78)' }}>
      <motion.div initial={{ rotateY: 180, scale: 0.6 }} animate={{ rotateY: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 14, delay: 0.3 }}>
        <Box sx={{ width: { xs: 260, md: 380 }, p: { xs: 2.5, md: 4 }, borderRadius: '24px', textAlign: 'center', background: imp ? 'linear-gradient(160deg, #5A0A18, #1A0410)' : spectator ? 'linear-gradient(160deg, #2A2A44, #101020)' : 'linear-gradient(160deg, #0E4A34, #06201A)', border: `3px solid ${imp ? RED : spectator ? '#888' : GREEN}`, boxShadow: `0 0 80px ${imp ? RED : GREEN}66` }}>
          <Typography sx={{ fontSize: { xs: 54, md: 80 }, lineHeight: 1 }}>{imp ? '🤫' : spectator ? '👀' : '🧝'}</Typography>
          <Typography sx={{ ...HUD, mt: 1, fontSize: 12, color: imp ? '#FF9AA5' : '#9AF0C8' }}>{spectator ? 'You joined mid-round' : 'Your secret role'}</Typography>
          <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 30, md: 42 }, color: '#fff', lineHeight: 1.05 }}>{imp ? 'You are the IMPOSTER' : spectator ? 'You’re watching' : 'You are an ELF'}</Typography>
          {!spectator && (
            <Box sx={{ mt: 2, p: 1.5, borderRadius: '14px', background: 'rgba(0,0,0,.35)' }}>
              <Typography sx={{ ...HUD, fontSize: 10.5, color: 'rgba(255,255,255,.6)' }}>{imp ? `Category: ${secret.category}` : 'The secret word'}</Typography>
              <Typography sx={{ fontFamily: fonts.mono, fontWeight: 900, fontSize: { xs: 22, md: 30 }, color: imp ? '#FF9AA5' : '#FFD27A' }}>{imp ? '???' : secret.word?.toUpperCase()}</Typography>
            </Box>
          )}
          <Typography sx={{ mt: 1.5, fontSize: 13.5, color: 'rgba(255,255,255,.8)' }}>
            {imp ? 'You don’t know the word. Read the others’ clues and blend in!' + (secret.fellowImposters.length ? ' Your partner in crime is marked 🤫.' : '') : spectator ? 'You’ll get a role next round.' : 'Give a clue that proves you know it, without making it too easy for the imposter!'}
          </Typography>
        </Box>
      </motion.div>
    </motion.div>
  );
}

// ——— Panels below the scene ———

function SecretCard({ secret }: { secret: ImposterSecret | null }) {
  const [hidden, setHidden] = useState(false);
  if (!secret) return <Box />;
  const imp = secret.role === 'imposter';
  return (
    <Box sx={{ position: 'relative', p: 2, borderRadius: '18px', background: imp ? 'linear-gradient(160deg, rgba(255,77,94,.18), rgba(10,6,20,.85))' : 'linear-gradient(160deg, rgba(63,212,138,.16), rgba(10,6,20,.85))', border: `1px solid ${imp ? `${RED}66` : `${GREEN}55`}` }}>
      <Box sx={{ display: 'flex', alignItems: 'center' }}>
        <Typography sx={{ ...HUD, fontSize: 10.5, color: imp ? '#FF9AA5' : '#9AF0C8', flex: 1 }}>Your secret card</Typography>
        <Button size="small" onClick={() => setHidden((h) => !h)} startIcon={hidden ? <Eye size={14} /> : <EyeOff size={14} />} sx={{ minHeight: 28, color: 'rgba(255,255,255,.75)' }}>{hidden ? 'Peek' : 'Hide'}</Button>
      </Box>
      {hidden ? (
        <Typography sx={{ mt: 1, fontSize: 30, textAlign: 'center', filter: 'blur(0px)' }}>🂠 🂠 🂠</Typography>
      ) : secret.role === 'spectator' ? (
        <Typography sx={{ mt: 1, color: 'rgba(255,255,255,.75)' }}>👀 Watching this round. You’ll play the next one.</Typography>
      ) : (
        <Box sx={{ mt: 0.5 }}>
          <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 22, color: '#fff' }}>{imp ? '🤫 Imposter' : '🧝 Elf'}</Typography>
          <Typography sx={{ fontFamily: fonts.mono, fontWeight: 900, fontSize: 26, color: imp ? '#FF9AA5' : '#FFD27A', lineHeight: 1.2 }}>{imp ? '???' : secret.word?.toUpperCase()}</Typography>
          <Typography sx={{ fontSize: 12.5, color: 'rgba(255,255,255,.6)' }}>Category: {secret.category}</Typography>
        </Box>
      )}
      <Typography sx={{ mt: 1, fontSize: 11.5, color: 'rgba(255,255,255,.45)' }}>Playing on the big screen? Hit Hide so nobody peeks.</Typography>
    </Box>
  );
}

function ActionPanel({ state, secret, meId, table, send }: { state: ImposterState; secret: ImposterSecret | null; meId: string; table: LivePlayer[]; send: (e: string, x: object) => Promise<unknown> }) {
  const [text, setText] = useState('');
  const [shake, setShake] = useState(0);
  const playing = !!secret && secret.role !== 'spectator';
  const r = state.result;
  const nameOf = (id: string | null) => (id ? table.find((p) => p.id === id)?.name.split(' ')[0] ?? 'Someone' : 'Nobody');
  useEffect(() => setText(''), [state.phase, state.round]);

  const box = (children: React.ReactNode) => (
    <motion.div key={shake} animate={shake ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.4 }}>
      <Box sx={{ p: 2, borderRadius: '18px', background: 'rgba(10,6,20,.75)', border: '1px solid rgba(216,174,97,.3)', minHeight: 132 }}>{children}</Box>
    </motion.div>
  );
  const input = (event: string, label: string, placeholder: string) => (
    <Box component="form" onSubmit={(e: React.FormEvent) => { e.preventDefault(); if (!text.trim()) return; send(event, { text }).then(() => { sfx.pop(); if (event === 'imposter:guess') setText(''); }).catch(() => setShake((s) => s + 1)); }} sx={{ display: 'flex', gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
      <TextField value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} autoFocus inputProps={{ maxLength: event === 'imposter:guess' ? 30 : 24, 'aria-label': label, style: { fontFamily: fonts.mono, fontWeight: 800, fontSize: 20, letterSpacing: '.08em' } }} sx={{ flex: 1, minWidth: 160 }} />
      <Button type="submit" variant="gold" size="large" startIcon={<Send size={18} />} disabled={!text.trim()}>{label}</Button>
    </Box>
  );

  switch (state.phase) {
    case 'role': return box(<Typography sx={{ fontSize: 16, color: '#fff' }}>🤫 Look at your secret card… and keep a straight face!</Typography>);
    case 'clues':
      if (!playing) return box(<Typography sx={{ color: 'rgba(255,255,255,.8)' }}>👀 The elves are writing their clues…</Typography>);
      return box(<>
        <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 22, color: '#fff' }}>{secret!.myClue ? <>Your clue: <span style={{ color: '#FFD27A' }}>“{secret!.myClue}”</span></> : 'Give one clue'}</Typography>
        <Typography sx={{ fontSize: 13.5, color: 'rgba(255,255,255,.7)' }}>
          {secret!.role === 'imposter' ? 'One or two words that fit the category. Not too vague, not too specific!' : 'One or two words. You can’t use the secret word itself.'} {secret!.myClue && 'You can change it until time runs out.'}
        </Typography>
        {input('imposter:clue', secret!.myClue ? 'Change' : 'Lock it in', 'e.g. sparkly')}
        <Typography sx={{ mt: 1, fontSize: 12.5, color: 'rgba(255,255,255,.5)' }}>{state.submitted.length}/{state.roundPlayers.length} clues in</Typography>
      </>);
    case 'discuss': return box(<>
      <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 22, color: '#fff' }}>🕵️ Who’s bluffing?</Typography>
      <Typography sx={{ fontSize: 14, color: 'rgba(255,255,255,.75)' }}>Read every clue. Talk it over out loud and send reactions! Voting opens soon.</Typography>
      <ClueList state={state} table={table} meId={meId} />
    </>);
    case 'vote': return box(<>
      <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 22, color: '#fff' }}><Vote size={20} style={{ verticalAlign: -3 }} /> {playing ? (secret!.myVote ? `You voted for ${nameOf(secret!.myVote)}` : 'Tap the elf you suspect') : 'The table is voting…'}</Typography>
      <Typography sx={{ fontSize: 14, color: 'rgba(255,255,255,.75)' }}>{playing ? 'Tap an elf in the lodge or a name below. You can change your vote until the candle burns out.' : ''}</Typography>
      <ClueList state={state} table={table} meId={meId} myVote={secret?.myVote ?? null} onVote={playing ? (id) => { sfx.pop(); send('imposter:vote', { target: id }).catch(() => {}); } : undefined} />
      <Typography sx={{ mt: 1, fontSize: 12.5, color: 'rgba(255,255,255,.5)' }}>{state.voted.length}/{state.roundPlayers.length} votes in</Typography>
    </>);
    case 'result': return box(<Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 24, color: '#FFD27A' }}>🥁 Counting the snowballs…</Typography>);
    case 'guess':
      if (r && r.winner === null && r.accused === meId) return box(<>
        <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 22, color: '#FF9AA5' }}>😈 You were caught! Last chance:</Typography>
        <Typography sx={{ fontSize: 14, color: 'rgba(255,255,255,.75)' }}>Guess the secret word from the clues. Get it right and you steal the round!</Typography>
        {input('imposter:guess', 'Guess', 'The secret word…')}
      </>);
      return box(<Typography sx={{ fontSize: 16, color: '#fff' }}>{r?.winner === null ? `😬 ${nameOf(r.accused)} is guessing the secret word…` : r?.winner === 'elves' ? `🎉 ${nameOf(r?.accused ?? null)} guessed “${r?.guess ?? '—'}”: wrong! The elves win this round.` : `😈 ${nameOf(r?.accused ?? null)} guessed it! The imposter steals the round.`}</Typography>);
    case 'roundEnd': return box(<>
      <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 22, color: '#fff' }}>{r?.winner === 'elves' ? '🎉 Elves win the round!' : '😈 The imposter wins the round!'}</Typography>
      <Typography sx={{ fontSize: 14, color: 'rgba(255,255,255,.75)' }}>The word was <b style={{ color: '#FFD27A' }}>{r?.word}</b>. Imposter: <b style={{ color: '#FF9AA5' }}>{r?.imposters.map(nameOf).join(' & ')}</b>. {state.round < state.totalRounds ? 'Next round coming up…' : 'Final scores coming up…'}</Typography>
      {r && playing && <Typography sx={{ mt: 1, fontFamily: fonts.mono, fontWeight: 800, fontSize: 20, color: (r.gained[meId] ?? 0) > 0 ? GREEN : 'rgba(255,255,255,.5)' }}>+{r.gained[meId] ?? 0} for you</Typography>}
    </>);
    default: return box(null);
  }
}

/** Every clue as a list: easy to read on phones, and tap-to-vote during the vote. */
function ClueList({ state, table, meId, myVote, onVote }: { state: ImposterState; table: LivePlayer[]; meId: string; myVote?: string | null; onVote?: (id: string) => void }) {
  const clueOf = new Map(state.clues.map((c) => [c.playerId, c.clue]));
  return (
    <Box sx={{ mt: 1.5, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 0.75 }}>
      {table.map((p) => {
        const me = p.id === meId;
        const chosen = myVote === p.id;
        const can = !!onVote && !me;
        return (
          <Box key={p.id} component={can ? 'button' : 'div'} onClick={can ? () => onVote!(p.id) : undefined}
            sx={{ all: 'unset', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 1, px: 1.25, py: 0.75, borderRadius: '12px', cursor: can ? 'pointer' : 'default',
              background: chosen ? 'rgba(255,210,122,.22)' : 'rgba(255,255,255,.05)', border: `1px solid ${chosen ? '#FFD27A' : 'rgba(255,255,255,.1)'}`, transition: 'all .15s', '&:hover': can ? { borderColor: '#fff', background: 'rgba(255,255,255,.1)' } : {} }}>
            <Box sx={{ width: 12, height: 12, borderRadius: '50%', background: p.avatarColor, flexShrink: 0 }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: 12, color: 'rgba(255,255,255,.6)' }}>{me ? 'You' : p.name.split(' ')[0]}{chosen ? ' · your vote' : ''}</Typography>
              <Typography noWrap sx={{ fontFamily: fonts.mono, fontWeight: 800, fontSize: 15, color: '#fff' }}>“{clueOf.get(p.id) ?? '…'}”</Typography>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

function Scores({ state, meId }: { state: ImposterState; meId: string }) {
  const list = [...state.players].filter((p) => state.roundPlayers.includes(p.id) || p.score > 0).sort((a, b) => b.score - a.score);
  const gained = state.phase === 'roundEnd' || state.phase === 'guess' ? state.result?.gained ?? {} : {};
  return (
    <Box sx={{ p: 2, borderRadius: '18px', background: 'rgba(10,6,20,.75)', border: '1px solid rgba(216,174,97,.3)' }}>
      <Typography sx={{ ...HUD, fontSize: 10.5, color: colors.goldSoft, mb: 1 }}>Scoreboard</Typography>
      <Box sx={{ display: 'grid', gap: 0.5 }}>
        {list.slice(0, 10).map((p, i) => (
          <motion.div key={p.id} layout transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1, py: 0.5, borderRadius: '10px', background: p.id === meId ? 'rgba(216,174,97,.18)' : 'transparent' }}>
              <Typography sx={{ width: 18, fontFamily: fonts.mono, fontWeight: 800, fontSize: 13, color: i === 0 ? colors.goldSoft : 'rgba(255,255,255,.5)' }}>{i + 1}</Typography>
              <Box sx={{ width: 10, height: 10, borderRadius: '50%', background: p.avatarColor }} />
              <Typography noWrap sx={{ flex: 1, fontSize: 13.5, fontWeight: 600, color: '#fff' }}>{p.id === meId ? 'You' : p.name.split(' ')[0]}{p.bot ? ' 🤖' : ''}</Typography>
              <AnimatePresence>{(gained[p.id] ?? 0) > 0 && <motion.span initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} style={{ fontFamily: fonts.mono, fontWeight: 800, fontSize: 12, color: GREEN }}>+{gained[p.id]}</motion.span>}</AnimatePresence>
              <Typography sx={{ fontFamily: fonts.mono, fontWeight: 800, fontSize: 14, color: '#fff' }}>{p.score}</Typography>
            </Box>
          </motion.div>
        ))}
      </Box>
    </Box>
  );
}

// ——— Final: the podium ———

function ImposterFinal({ state, meId, isHost, onAgain }: { state: ImposterState; meId: string; isHost: boolean; onAgain: () => void }) {
  const ranked = [...state.players].sort((a, b) => b.score - a.score);
  const podium = [ranked[1], ranked[0], ranked[2]];
  const heights = [180, 240, 140];
  useEffect(() => { sfx.solved(); }, []);
  const elvesWon = state.history.filter((h) => h.winner === 'elves').length;
  return (
    <Box sx={{ textAlign: 'center' }}>
      <Confetti count={140} />
      <Typography sx={{ ...HUD, fontSize: 12, color: RED }}>Imposter Elf · final results</Typography>
      <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 34, md: 52 }, color: '#fff', lineHeight: 1.05 }}>{ranked[0]?.id === meId ? 'You’re the master of deception! 🏆' : `${ranked[0]?.name.split(' ')[0]} wins!`}</Typography>
      <Typography sx={{ mt: 0.5, color: 'rgba(255,255,255,.75)' }}>Elves won {elvesWon} of {state.history.length} rounds.</Typography>
      <Box sx={{ mt: 2, maxWidth: 760, mx: 'auto', borderRadius: '24px', overflow: 'hidden', border: '2px solid rgba(255,140,90,.4)' }}>
        <svg viewBox="0 0 900 480" style={{ display: 'block', width: '100%', height: 'auto' }}>
          <SharedDefs />
          <defs><linearGradient id="pdBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1A0B2E" /><stop offset="1" stopColor="#4A1A2A" /></linearGradient></defs>
          <rect width={900} height={480} fill="url(#pdBg)" />
          {Array.from({ length: 8 }, (_, k) => <motion.line key={k} x1={450} y1={-40} x2={100 + k * 100} y2={460} stroke="#FFD27A" strokeOpacity={0.08} strokeWidth={50} animate={{ strokeOpacity: [0.04, 0.12, 0.04] }} transition={{ duration: 3, repeat: Infinity, delay: k * 0.3 }} />)}
          {podium.map((p, k) => {
            if (!p) return null;
            const x = 210 + k * 240, h = heights[k], top = 460 - h;
            const place = k === 1 ? 1 : k === 0 ? 2 : 3;
            return (
              <motion.g key={p.id} initial={{ y: 300 }} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 80, damping: 14, delay: 0.3 + (3 - place) * 0.35 }}>
                <rect x={x - 100} y={top} width={200} height={h + 20} rx={10} fill={place === 1 ? '#D8AE61' : place === 2 ? '#B8C4D6' : '#C88A5A'} stroke="#1A1022" strokeWidth={4} />
                <text x={x} y={top + 100} textAnchor="middle" fontSize={56} fontWeight={900} fill="#1A1022" fontFamily="Inter, sans-serif">{place}</text>
                <text x={x} y={top + 128} textAnchor="middle" fontSize={20} fontWeight={800} fill="#1A1022" fontFamily="Inter, sans-serif">{p.score} pts</text>
                <ElfSeat seat={{ p, x, y: top, s: place === 1 ? 1 : 0.85 }} me={p.id === meId} bubble={null} bubbleDelay={0} bubbleFresh={false} votable={false} chosen={false} onVote={() => {}} voted={false} votes={0} reveal={null} dim={false} fellow={false} />
                {place === 1 && <text x={x} y={top - 190} textAnchor="middle" fontSize={48}>👑</text>}
              </motion.g>
            );
          })}
        </svg>
      </Box>
      <Typography sx={{ mt: 2.5, color: 'rgba(245,235,214,.7)' }}>{state.pointsAwarded ? 'Santa points awarded: 50 for the winner, 30 for 2nd and 3rd, 15 for everyone who gave a clue.' : 'Adding up Santa points…'}</Typography>
      {isHost && <Button variant="gold" size="large" startIcon={<RotateCcw size={18} />} onClick={onAgain} sx={{ mt: 2.5 }}>Play again</Button>}
    </Box>
  );
}

/** Rules for the lobby. */
export function ImposterRules() {
  const steps = [
    ['🤫', 'Secret roles', 'Everyone gets the secret word… except the imposter, who only sees the category.'],
    ['💬', 'One clue each', 'Elves prove they know the word. The imposter bluffs to blend in.'],
    ['🕵️', 'Discuss', 'All clues are revealed. Whose clue smells fishy?'],
    ['❄️', 'Vote', 'Throw your snowball at the suspect. Most snowballs is out!'],
    ['😈', 'Last chance', 'A caught imposter can still win by guessing the word.'],
  ];
  return (
    <Box sx={{ mt: 4, mx: 'auto', maxWidth: 940, p: { xs: 2, md: 3 }, borderRadius: '22px', background: 'linear-gradient(160deg, rgba(90,20,30,.6), rgba(10,6,20,.9))', border: '1px solid rgba(255,77,94,.35)' }}>
      <Typography sx={{ ...HUD, fontSize: 11, color: RED, mb: 1.5, textAlign: 'center' }}>How to play</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'repeat(5, minmax(0,1fr))' }, gap: 1.5 }}>
        {steps.map(([icon, title, text]) => (
          <Box key={title} sx={{ p: 1.5, borderRadius: '14px', background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)', textAlign: 'center' }}>
            <Typography sx={{ fontSize: 30 }}>{icon}</Typography>
            <Typography sx={{ fontWeight: 700, fontSize: 14.5, color: '#fff' }}>{title}</Typography>
            <Typography sx={{ fontSize: 12.5, color: 'rgba(245,235,214,.7)' }}>{text}</Typography>
          </Box>
        ))}
      </Box>
      <Typography sx={{ mt: 2, fontSize: 13, color: 'rgba(245,235,214,.65)', textAlign: 'center' }}>Points: catch the imposter +100, elves win +50, imposter escapes +200, imposter guesses the word +150. Needs 3+ players (practice bots count).</Typography>
    </Box>
  );
}
