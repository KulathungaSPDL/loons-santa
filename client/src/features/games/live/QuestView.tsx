import { useEffect, useRef, useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Flag, KeyRound, Lightbulb, Lock, RotateCcw, Timer } from 'lucide-react';
import { LIVE_TEAMS, QUEST_BELLS, type QuestBoard, type QuestKeys, type QuestNode, type QuestState, type QuestTeamPublic } from '@loons-santa/shared';
import { Confetti } from '@/components/animations/Confetti';
import { PersonAvatar } from '@/components/common/PersonPicker';
import { useToast } from '@/context/ToastProvider';
import { colors, fonts } from '@/theme/tokens';
import { useTimeLeft } from './useLiveRoom';
import { GateScene } from './quest/GateScene';
import { ForkScene } from './quest/ForkScene';
import { CipherScene } from './quest/CipherScene';
import { PipesScene } from './quest/PipesScene';
import { LanternScene } from './quest/LanternScene';
import { BellScene } from './quest/BellScene';
import { SleighScene } from './quest/SleighScene';
import { VaultScene } from './quest/VaultScene';
import { DoneScene } from './quest/DoneScene';

const NEON = { cyan: '#5EEAD4', violet: '#A78BFA', pink: '#F472B6', ice: '#BFE9FF' };
const HUD = { fontFamily: fonts.mono, letterSpacing: '.18em', textTransform: 'uppercase' as const };
const PUZZLES_TO_WIN = 5;

type Act = (event: string, extra?: object) => Promise<unknown>;
interface Props { state: QuestState; board: QuestBoard | null; meId: string; isHost: boolean; act: Act; onAgain: () => void }

export function QuestView({ state, board, meId, isHost, act, onAgain }: Props) {
  const toast = useToast();
  const quest = (type: string, extra?: object) => act('quest:act', { type, ...extra }).catch((e: Error) => { toast({ tone: 'error', title: e.message }); throw e; });
  const myTeam = state.players.find((p) => p.id === meId)?.team ?? null;

  if (state.phase === 'final') return <QuestFinal state={state} meId={meId} isHost={isHost} onAgain={onAgain} />;

  return (
    <Box sx={{ position: 'relative' }}>
      <AnimatePresence>{state.phase === 'countdown' && <Countdown startsAt={state.startsAt} />}</AnimatePresence>
      <Hud state={state} board={board} myTeam={myTeam} onHint={() => quest('hint').catch(() => {})} />
      {state.phase === 'playing' && board && (
        <Box sx={{ mt: 2.5, display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,1fr) 320px' }, gap: 2.5, alignItems: 'start' }}>
          <Box>
            <Puzzle board={board} quest={quest} />
            {board.hint && (
              <Box sx={{ mt: 2.5, p: 1.75, borderRadius: '14px', background: 'rgba(167,139,250,.12)', border: `1px solid ${NEON.violet}55`, display: 'flex', gap: 1.25 }}>
                <Lightbulb size={18} color={NEON.violet} style={{ flexShrink: 0, marginTop: 2 }} />
                <Typography sx={{ fontSize: 14, color: 'rgba(245,235,214,.9)' }}><b>The Oracle says:</b> {board.hint}</Typography>
              </Box>
            )}
            <Box sx={{ mt: 2.5 }}><QuestMap teams={state.teams} myTeam={myTeam} onEgg={() => quest('egg').catch(() => {})} eggFound={!!state.teams.find((t) => t.team === myTeam)?.egg} /></Box>
          </Box>
          <Box sx={{ display: 'grid', gap: 2.5 }}>
            <Keyring keys={board.keys} />
            <RaceBoard state={state} myTeam={myTeam} />
            <TeamLog lines={board.log} />
          </Box>
        </Box>
      )}
      {state.phase !== 'playing' && <QuestMap teams={state.teams} myTeam={myTeam} onEgg={() => {}} eggFound={false} />}
      {state.phase === 'playing' && !board && <Typography sx={{ mt: 3, textAlign: 'center', color: 'rgba(245,235,214,.7)' }}>Joining your team’s quest…</Typography>}
    </Box>
  );
}

// ——— HUD ———

function Hud({ state, board, myTeam, onHint }: { state: QuestState; board: QuestBoard | null; myTeam: number | null; onHint: () => void }) {
  const left = useTimeLeft(state.phase === 'playing' ? state.endsAt : undefined);
  const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
  const team = myTeam != null ? LIVE_TEAMS[myTeam] : null;
  const canHint = board && board.node !== 'done' && !board.hint;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', mb: 2 }}>
      <Box>
        <Typography sx={{ ...HUD, fontSize: 11, color: NEON.cyan }}>Aurora Vault Quest</Typography>
        <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 26, md: 34 }, color: '#fff', lineHeight: 1.05 }}>
          {team ? <>{team.emoji} <span style={{ color: team.color }}>{team.name}</span></> : 'Spectating'}
        </Typography>
      </Box>
      <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 1.5 }}>
        {canHint && (
          <Button size="small" variant="ghost" startIcon={<Lightbulb size={16} />} onClick={onHint} sx={{ minHeight: 40 }}>Ask the Oracle (+1 min)</Button>
        )}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, height: 44, borderRadius: '12px', background: 'rgba(6,12,30,.7)', border: `1px solid ${left < 60_000 && state.phase === 'playing' ? colors.ruby : `${NEON.cyan}55`}`, boxShadow: `0 0 24px -8px ${NEON.cyan}` }}>
          <Timer size={18} color={NEON.cyan} />
          <Typography sx={{ fontFamily: fonts.mono, fontWeight: 700, fontSize: 22, color: left < 60_000 && state.phase === 'playing' ? '#FF8A95' : '#fff' }}>
            {state.phase === 'playing' ? `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : '--:--'}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <Box sx={{ position: 'relative', overflow: 'hidden', p: { xs: 2, md: 3 }, borderRadius: '24px', background: 'linear-gradient(160deg, rgba(30,22,70,.85), rgba(8,16,38,.92))', border: `1px solid ${NEON.violet}44`, boxShadow: `0 30px 80px -40px ${NEON.violet}, inset 0 1px 0 rgba(255,255,255,.06)` }}>
      {/* faint scanlines for the arcade feel */}
      <Box aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.25, backgroundImage: 'repeating-linear-gradient(180deg, rgba(255,255,255,.04) 0 1px, transparent 1px 4px)' }} />
      <Box sx={{ position: 'relative' }}>{children}</Box>
    </Box>
  );
}

// ——— Quest map ———

const NODES: Record<QuestNode, { x: number; y: number; label: string; icon: string }> = {
  gate: { x: 70, y: 150, label: 'Frozen Gate', icon: '❄️' },
  fork1: { x: 195, y: 150, label: 'Crossroads', icon: '✦' },
  ember: { x: 320, y: 70, label: 'Ember Archive', icon: '📜' },
  glacier: { x: 320, y: 230, label: 'Glacier Pipes', icon: '🧊' },
  lantern: { x: 460, y: 150, label: 'Lantern Hall', icon: '🏮' },
  fork2: { x: 590, y: 150, label: 'Crossroads', icon: '✦' },
  bells: { x: 720, y: 70, label: 'Bell Tower', icon: '🔔' },
  riddles: { x: 720, y: 230, label: 'Riddle Sleigh', icon: '🛷' },
  vault: { x: 880, y: 150, label: 'Aurora Vault', icon: '🔒' },
};
const EDGES: [QuestNode, QuestNode][] = [['gate', 'fork1'], ['fork1', 'ember'], ['fork1', 'glacier'], ['ember', 'lantern'], ['glacier', 'lantern'], ['lantern', 'fork2'], ['fork2', 'bells'], ['fork2', 'riddles'], ['bells', 'vault'], ['riddles', 'vault']];

function QuestMap({ teams, myTeam, onEgg, eggFound }: { teams: QuestTeamPublic[]; myTeam: number | null; onEgg: () => void; eggFound: boolean }) {
  const mine = teams.find((t) => t.team === myTeam);
  const visited = new Set<QuestNode>([...(mine?.solved ?? []), ...(mine && mine.at !== 'done' ? [mine.at] : []), ...(mine?.solved.includes('gate') ? ['fork1' as QuestNode] : []), ...(mine?.solved.includes('lantern') ? ['fork2' as QuestNode] : [])]);
  if (mine?.at === 'done') visited.add('vault');
  const [eggClicks, setEggClicks] = useState(0);
  return (
    <Box sx={{ position: 'relative', borderRadius: '24px', overflow: 'hidden', border: `1px solid ${NEON.cyan}33`, background: 'radial-gradient(90% 120% at 50% 0%, #1B1450 0%, #0A1230 55%, #050A1C 100%)' }}>
      <svg viewBox="0 0 950 300" style={{ display: 'block', width: '100%', height: 'auto' }}>
        <defs>
          <linearGradient id="aurora" x1="0" x2="1">
            <stop offset="0" stopColor={NEON.cyan} stopOpacity="0" />
            <stop offset=".3" stopColor={NEON.cyan} stopOpacity=".35" />
            <stop offset=".6" stopColor={NEON.violet} stopOpacity=".35" />
            <stop offset="1" stopColor={NEON.pink} stopOpacity="0" />
          </linearGradient>
          <filter id="glow" filterUnits="userSpaceOnUse" x="-50" y="-50" width="1050" height="400"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {/* aurora ribbons + grid floor */}
        <motion.path d="M0 60 C 200 10, 400 90, 600 30 S 900 60, 950 20" stroke="url(#aurora)" strokeWidth="38" fill="none" animate={{ opacity: [0.5, 0.9, 0.5] }} transition={{ duration: 6, repeat: Infinity }} />
        <motion.path d="M0 95 C 250 50, 450 120, 700 60 S 900 90, 950 70" stroke="url(#aurora)" strokeWidth="22" fill="none" animate={{ opacity: [0.8, 0.4, 0.8] }} transition={{ duration: 8, repeat: Infinity }} />
        {Array.from({ length: 12 }, (_, i) => <line key={i} x1={i * 85} y1={300} x2={475 + (i * 85 - 475) * 0.35} y2={185} stroke={NEON.violet} strokeOpacity=".09" />)}
        {Array.from({ length: 40 }, (_, i) => <circle key={`s${i}`} cx={(i * 97) % 950} cy={(i * 53) % 120} r={i % 4 === 0 ? 1.6 : 0.9} fill="#fff" opacity={0.5} className="ls-twinkle" style={{ animationDelay: `${(i % 6) * 0.4}s` }} />)}

        {EDGES.map(([a, b]) => {
          const on = visited.has(a) && visited.has(b);
          return <line key={`${a}${b}`} x1={NODES[a].x} y1={NODES[a].y} x2={NODES[b].x} y2={NODES[b].y} stroke={on ? NEON.cyan : 'rgba(191,233,255,.18)'} strokeWidth={on ? 4 : 2.5} strokeDasharray={on ? undefined : '6 8'} filter={on ? 'url(#glow)' : undefined} />;
        })}
        {(Object.keys(NODES) as QuestNode[]).map((k) => {
          const n = NODES[k];
          const fork = k === 'fork1' || k === 'fork2';
          const here = mine?.at === k;
          const solved = mine?.solved.includes(k);
          return (
            <g key={k}>
              {here && <motion.circle cx={n.x} cy={n.y} r={fork ? 22 : 34} fill="none" stroke={NEON.pink} strokeWidth={2} animate={{ r: fork ? [18, 28, 18] : [30, 42, 30], opacity: [1, 0.2, 1] }} transition={{ duration: 1.8, repeat: Infinity }} />}
              <circle cx={n.x} cy={n.y} r={fork ? 12 : 27} fill={solved ? '#123B44' : '#0E1638'} stroke={solved ? NEON.cyan : here ? NEON.pink : 'rgba(191,233,255,.35)'} strokeWidth={2.5} filter={solved || here ? 'url(#glow)' : undefined} />
              <text x={n.x} y={n.y + (fork ? 5 : 8)} textAnchor="middle" fontSize={fork ? 13 : 22} fill={fork ? NEON.ice : undefined}>{k === 'vault' && mine?.at === 'done' ? '🔓' : n.icon}</text>
              {!fork && <text x={n.x} y={n.y + (k === 'ember' || k === 'bells' ? -38 : 48)} textAnchor="middle" fontSize="12.5" fontFamily="Inter, sans-serif" fontWeight={600} fill={solved ? NEON.cyan : 'rgba(245,235,214,.75)'}>{n.label}</text>}
            </g>
          );
        })}

        {/* team tokens */}
        {teams.map((t, i) => {
          const node = t.at === 'done' ? 'vault' : t.at;
          const n = NODES[node];
          const dx = (i - (teams.length - 1) / 2) * 22;
          const dy = node === 'ember' || node === 'bells' ? 40 : -44;
          const team = LIVE_TEAMS[t.team];
          return (
            <motion.g key={t.team} initial={false} animate={{ x: n.x + dx + (t.at === 'done' ? 48 : 0), y: n.y + dy }} transition={{ type: 'spring', stiffness: 70, damping: 14 }}>
              <circle r={t.team === myTeam ? 13 : 11} fill={team.color} stroke="#fff" strokeWidth={t.team === myTeam ? 2.5 : 1} filter="url(#glow)" />
              <text y={5} textAnchor="middle" fontSize="12">{t.at === 'done' ? '👑' : team.emoji}</text>
            </motion.g>
          );
        })}

        {/* The hidden Easter egg: a faint star that needs three clicks. */}
        {!eggFound && (
          <g style={{ cursor: 'pointer' }} onClick={() => { const n = eggClicks + 1; setEggClicks(n); if (n >= 3) onEgg(); }}>
            <circle cx={932} cy={286} r={9} fill="transparent" />
            <text x={932} y={290} textAnchor="middle" fontSize={10} fill={NEON.ice} opacity={0.18 + eggClicks * 0.25}>✦</text>
          </g>
        )}
        {eggFound && <text x={930} y={290} textAnchor="middle" fontSize={14}>🥚</text>}
      </svg>
    </Box>
  );
}

// ——— Keyring, race board, team log ———

function Keyring({ keys }: { keys: QuestKeys }) {
  const slot = (label: string, have: boolean, content: React.ReactNode) => (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, borderRadius: '12px', background: have ? 'rgba(94,234,212,.08)' : 'rgba(255,255,255,.03)', border: `1px solid ${have ? `${NEON.cyan}55` : 'rgba(255,255,255,.07)'}` }}>
      <Box sx={{ width: 30, height: 30, borderRadius: '9px', display: 'grid', placeItems: 'center', background: have ? `${NEON.cyan}22` : 'rgba(255,255,255,.05)' }}>
        {have ? <KeyRound size={16} color={NEON.cyan} /> : <Lock size={14} color="rgba(255,255,255,.35)" />}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ ...HUD, fontSize: 9.5, color: have ? NEON.cyan : 'rgba(245,235,214,.45)' }}>{label}</Typography>
        <Box sx={{ fontFamily: fonts.mono, fontWeight: 700, fontSize: 16, color: have ? '#fff' : 'rgba(255,255,255,.3)' }}>{have ? content : '? ? ?'}</Box>
      </Box>
    </Box>
  );
  return (
    <Panel>
      <Typography sx={{ ...HUD, fontSize: 11, color: colors.goldSoft, mb: 1.5 }}>Team keyring</Typography>
      <Box sx={{ display: 'grid', gap: 1 }}>
        {slot('Frost Number', keys.frost != null, keys.frost)}
        {slot('Lantern Word', !!keys.word, keys.word)}
        {slot('Bell Song', !!keys.song, <Box sx={{ display: 'flex', gap: 0.5, pt: 0.5 }}>{keys.song?.map((b, i) => <Box key={i} title={QUEST_BELLS[b].name} sx={{ width: 16, height: 16, borderRadius: '50%', background: QUEST_BELLS[b].color, boxShadow: `0 0 8px ${QUEST_BELLS[b].color}` }} />)}</Box>)}
        {slot('Star Shard', !!keys.shard, '★ collected')}
      </Box>
      <Typography sx={{ mt: 1.25, fontSize: 12, color: 'rgba(245,235,214,.5)' }}>Every key opens a later door. Your whole team sees the same keyring.</Typography>
    </Panel>
  );
}

function progressOf(t: QuestTeamPublic) { return t.at === 'done' ? PUZZLES_TO_WIN : t.solved.length; }

function RaceBoard({ state, myTeam }: { state: QuestState; myTeam: number | null }) {
  const teams = [...state.teams].sort((a, b) => progressOf(b) - progressOf(a));
  return (
    <Panel>
      <Typography sx={{ ...HUD, fontSize: 11, color: colors.goldSoft, mb: 1.5 }}>The race</Typography>
      <Box sx={{ display: 'grid', gap: 1.25 }}>
        {teams.map((t) => {
          const team = LIVE_TEAMS[t.team];
          return (
            <Box key={t.team}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                <Typography sx={{ fontSize: 14, fontWeight: t.team === myTeam ? 800 : 600, color: t.team === myTeam ? '#fff' : 'rgba(245,235,214,.8)', flex: 1 }}>{team.emoji} {team.name}</Typography>
                {t.egg && <span title="Found the Easter egg">🥚</span>}
                <Typography sx={{ fontFamily: fonts.mono, fontSize: 12.5, color: t.at === 'done' ? NEON.cyan : 'rgba(245,235,214,.6)' }}>{t.at === 'done' ? `VAULT ${fmt(t.finishMs ?? 0)}` : `${progressOf(t)}/${PUZZLES_TO_WIN}`}</Typography>
              </Box>
              <Box sx={{ height: 8, borderRadius: 99, background: 'rgba(255,255,255,.07)', overflow: 'hidden' }}>
                <motion.div initial={false} animate={{ width: `${(progressOf(t) / PUZZLES_TO_WIN) * 100}%` }} transition={{ type: 'spring', stiffness: 60, damping: 16 }} style={{ height: '100%', borderRadius: 99, background: `linear-gradient(90deg, ${team.color}, ${NEON.cyan})`, boxShadow: `0 0 12px ${team.color}` }} />
              </Box>
            </Box>
          );
        })}
      </Box>
    </Panel>
  );
}

function TeamLog({ lines }: { lines: string[] }) {
  if (!lines.length) return null;
  return (
    <Panel>
      <Typography sx={{ ...HUD, fontSize: 11, color: colors.goldSoft, mb: 1 }}>Team radio</Typography>
      <Box sx={{ display: 'grid', gap: 0.75 }}>
        <AnimatePresence initial={false}>
          {lines.slice().reverse().map((l, i) => (
            <motion.div key={l + i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1 - i * 0.15, x: 0 }}>
              <Typography sx={{ fontFamily: fonts.mono, fontSize: 12.5, color: i === 0 ? NEON.ice : 'rgba(245,235,214,.7)' }}>› {l}</Typography>
            </motion.div>
          ))}
        </AnimatePresence>
      </Box>
    </Panel>
  );
}

// ——— Puzzles: each one is an illustrated scene ———

/** Shows the current puzzle. When the team solves one, the old scene stays up for a victory moment first. */
function Puzzle({ board, quest }: { board: QuestBoard; quest: Q }) {
  const [shown, setShown] = useState<{ board: QuestBoard; solved: boolean }>({ board, solved: false });
  const latest = useRef(board);
  const outro = useRef<ReturnType<typeof setTimeout>>(undefined);
  latest.current = board;
  useEffect(() => {
    setShown((cur) => {
      if (cur.solved) return cur; // victory moment playing: swap in when it ends
      if (board.solvedCount > cur.board.solvedCount) {
        clearTimeout(outro.current);
        outro.current = setTimeout(() => setShown({ board: latest.current, solved: false }), 3400);
        return { board: cur.board, solved: true };
      }
      return { board, solved: false };
    });
  }, [board]);
  useEffect(() => () => clearTimeout(outro.current), []);

  const b = shown.board;
  const v = b.view;
  const solved = shown.solved;
  const k = `${b.node}-${b.solvedCount}`;
  return (
    <AnimatePresence mode="wait">
      <motion.div key={k} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.02 }} transition={{ duration: 0.3 }}>
        {solved && <Confetti count={90} />}
        {v.kind === 'memory' && <GateScene v={v} quest={quest} solved={solved} />}
        {v.kind === 'fork' && <ForkScene v={v} quest={quest} second={b.node === 'fork2'} keys={b.keys} />}
        {v.kind === 'cipher' && <CipherScene v={v} quest={quest} frost={b.keys.frost} solved={solved} />}
        {v.kind === 'pipes' && <PipesScene v={v} quest={quest} solved={solved} />}
        {v.kind === 'lights' && <LanternScene v={v} quest={quest} word={b.keys.word} solved={solved} />}
        {v.kind === 'bells' && <BellScene v={v} quest={quest} solved={solved} />}
        {v.kind === 'riddles' && <SleighScene v={v} quest={quest} solved={solved} />}
        {v.kind === 'vault' && <VaultScene v={v} quest={quest} solved={solved} />}
        {v.kind === 'done' && <DoneScene />}
      </motion.div>
    </AnimatePresence>
  );
}

type Q = (type: string, extra?: object) => Promise<unknown>;

// ——— Countdown + final ———

function Countdown({ startsAt }: { startsAt: number }) {
  const left = useTimeLeft(startsAt);
  const n = Math.ceil(left / 1000);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', inset: 0, zIndex: 30, display: 'grid', placeItems: 'center', background: 'rgba(5,10,28,.85)' }}>
      <Box sx={{ textAlign: 'center' }}>
        <Typography sx={{ ...HUD, fontSize: 14, color: NEON.cyan }}>The quest begins in</Typography>
        <motion.div key={n} initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
          <Typography sx={{ fontFamily: fonts.mono, fontWeight: 900, fontSize: 140, color: '#fff', lineHeight: 1, textShadow: `0 0 40px ${NEON.violet}` }}>{n > 0 ? n : 'GO'}</Typography>
        </motion.div>
        <Typography sx={{ mt: 1, color: 'rgba(245,235,214,.75)' }}>Solve puzzles, collect keys, be the first team to open the Aurora Vault.</Typography>
      </Box>
    </motion.div>
  );
}

function fmt(ms: number) {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function QuestFinal({ state, meId, isHost, onAgain }: { state: Extract<QuestState, { phase: 'final' }>; meId: string; isHost: boolean; onAgain: () => void }) {
  const byTeam = new Map(state.teams.map((t) => [t.team, t]));
  const winner = state.ranking.length ? byTeam.get(state.ranking[0]) : undefined;
  const won = winner?.at === 'done';
  const myTeam = state.players.find((p) => p.id === meId)?.team;
  return (
    <Box sx={{ textAlign: 'center', mt: 2 }}>
      {won && <Confetti count={140} />}
      <Typography sx={{ fontSize: 72, lineHeight: 1 }}>{won ? '🔓' : '⏰'}</Typography>
      <Typography sx={{ ...HUD, fontSize: 12, color: NEON.cyan, mt: 1 }}>Aurora Vault Quest · results</Typography>
      <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 34, md: 52 }, lineHeight: 1.05, color: won && winner ? LIVE_TEAMS[winner.team].color : '#fff' }}>
        {won && winner ? `${LIVE_TEAMS[winner.team].name} opened the vault first!` : 'Time’s up! The vault stays sealed… for now.'}
      </Typography>
      {won && winner && myTeam === winner.team && <Typography sx={{ mt: 1, fontSize: 17, color: 'rgba(245,235,214,.85)' }}>That was your team. Legendary questing! 🏆</Typography>}
      <Box sx={{ mt: 3.5, mx: 'auto', maxWidth: 620, display: 'grid', gap: 1.25 }}>
        {state.ranking.map((id, i) => {
          const t = byTeam.get(id)!;
          const team = LIVE_TEAMS[id];
          const members = state.players.filter((p) => p.team === id);
          return (
            <motion.div key={id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 * i }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.75, borderRadius: '16px', textAlign: 'left', background: `linear-gradient(90deg, ${team.color}33, rgba(10,16,40,.7))`, border: `1px solid ${myTeam === id ? team.color : `${team.color}55`}` }}>
                <Typography sx={{ width: 30, fontFamily: fonts.mono, fontWeight: 900, fontSize: 22, color: i === 0 ? colors.goldSoft : 'rgba(255,255,255,.6)' }}>{i + 1}</Typography>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 800, color: '#fff' }}>{team.emoji} {team.name} {t.egg && '🥚'}</Typography>
                  <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5, flexWrap: 'wrap' }}>{members.slice(0, 10).map((p) => <PersonAvatar key={p.id} person={p} size={22} />)}</Box>
                </Box>
                <Box sx={{ textAlign: 'right' }}>
                  <Typography sx={{ fontFamily: fonts.mono, fontWeight: 800, color: t.at === 'done' ? NEON.cyan : 'rgba(245,235,214,.7)' }}>{t.at === 'done' ? fmt(t.finishMs ?? 0) : `${progressOf(t)}/${PUZZLES_TO_WIN} puzzles`}</Typography>
                  <Typography sx={{ fontSize: 12, color: 'rgba(245,235,214,.55)' }}>{t.hints ? `${t.hints} hint${t.hints > 1 ? 's' : ''} (+${t.hints} min)` : 'no hints'}</Typography>
                </Box>
              </Box>
            </motion.div>
          );
        })}
      </Box>
      <Typography sx={{ mt: 3, color: 'rgba(245,235,214,.7)' }}>{state.pointsAwarded ? 'Santa points awarded: 60 for the first team into the vault, 35 for other teams that open it, 15 for taking part, +10 for finding the Easter egg.' : 'Adding up Santa points…'}</Typography>
      {isHost && <Button variant="gold" size="large" startIcon={<RotateCcw size={18} />} onClick={onAgain} sx={{ mt: 3 }}>New quest (new puzzles)</Button>}
      {!isHost && <Typography sx={{ mt: 2, fontSize: 13, color: 'rgba(245,235,214,.5)' }}><Flag size={13} style={{ verticalAlign: -2 }} /> The host can start a new quest with fresh puzzles.</Typography>}
    </Box>
  );
}

/** Rules shown in the lobby. */
export function QuestRules() {
  const steps = [
    ['❄️', 'Frozen Gate', 'Shared memory board → Frost Number'],
    ['📜🧊', 'Ember Archive or Glacier Pipes', 'Cipher wheel or frozen pipes → Lantern Word'],
    ['🏮', 'Lantern Hall', 'Light only your word → Bell Song'],
    ['🔔🛷', 'Bell Tower or Riddle Sleigh', 'Ring the song or crack 3 riddles → Star Shard'],
    ['🔒', 'Aurora Vault', 'Every key helps set the three rings'],
  ];
  return (
    <Box sx={{ mt: 4, mx: 'auto', maxWidth: 900, p: { xs: 2, md: 3 }, borderRadius: '22px', background: 'linear-gradient(160deg, rgba(30,22,70,.8), rgba(8,16,38,.9))', border: `1px solid ${NEON.violet}44` }}>
      <Typography sx={{ ...HUD, fontSize: 11, color: NEON.cyan, mb: 1.5, textAlign: 'center' }}>How the quest works</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'repeat(5, minmax(0,1fr))' }, gap: 1.5 }}>
        {steps.map(([icon, title, text], i) => (
          <Box key={title} sx={{ p: 1.5, borderRadius: '14px', background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.07)', textAlign: 'center' }}>
            <Typography sx={{ ...HUD, fontSize: 10, color: NEON.pink }}>Step {i + 1}</Typography>
            <Typography sx={{ fontSize: 26 }}>{icon}</Typography>
            <Typography sx={{ fontWeight: 700, fontSize: 14, color: '#fff' }}>{title}</Typography>
            <Typography sx={{ fontSize: 12.5, color: 'rgba(245,235,214,.7)' }}>{text}</Typography>
          </Box>
        ))}
      </Box>
      <Typography sx={{ mt: 2, fontSize: 13, color: 'rgba(245,235,214,.65)', textAlign: 'center' }}>Each team gets its own secret numbers and words, so listening in on another team won’t help. Hints cost 1 minute. There may be a hidden Easter egg somewhere on the map… 👀</Typography>
    </Box>
  );
}
