import { useState } from 'react';
import { Box, Button, ButtonBase, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Crown, Flame, RotateCcw, X } from 'lucide-react';
import { LIVE_TEAMS, type LivePlayer, type LiveTeamStanding, type TriviaResult, type TriviaState } from '@loons-santa/shared';
import { PersonAvatar } from '@/components/common/PersonPicker';
import { Confetti } from '@/components/animations/Confetti';
import { useAudio } from '@/context/AudioProvider';
import { colors, fonts } from '@/theme/tokens';
import { useTimeLeft } from './useLiveRoom';

// Bold, colour + shape coded answers: readable from the back of the room and colour-blind friendly.
const ANSWERS = [
  { color: '#E2384D', shape: '▲' },
  { color: '#2F7FE0', shape: '◆' },
  { color: '#E0A12F', shape: '●' },
  { color: '#2FA36B', shape: '■' },
];

interface Props { state: TriviaState; result: TriviaResult | null; meId: string; isHost: boolean; act: (e: string, extra?: object) => Promise<unknown>; onAgain: () => void }

export function TriviaView({ state, result, meId, isHost, act, onAgain }: Props) {
  const me = state.players.find((p) => p.id === meId);
  const myTeam = me?.team ?? null;

  if (state.phase === 'question') return <QuestionPhase key={state.question.index} state={state} myTeam={myTeam} act={act} />;
  if (state.phase === 'reveal') return <RevealPhase state={state} result={result} />;
  if (state.phase === 'leaderboard') return <Standings title={`After question ${state.question.index + 1} of ${state.question.total}`} leaderboard={state.leaderboard} teams={state.teams} state={state} meId={meId} endsAt={state.endsAt} />;
  if (state.phase === 'final') return <Final state={state} meId={meId} isHost={isHost} onAgain={onAgain} />;
  return null;
}

function Timer({ endsAt, durationMs }: { endsAt: number; durationMs: number }) {
  const left = useTimeLeft(endsAt);
  const pct = Math.max(0, Math.min(1, left / durationMs));
  const urgent = left < 5000;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
      <Box sx={{ flex: 1, height: 10, borderRadius: 999, background: 'rgba(255,255,255,.08)', overflow: 'hidden' }}>
        <Box sx={{ height: '100%', width: `${pct * 100}%`, borderRadius: 999, background: urgent ? '#E2384D' : `linear-gradient(90deg, #B88E44, ${colors.gold})`, transition: 'width .2s linear, background .3s' }} />
      </Box>
      <motion.div animate={urgent ? { scale: [1, 1.2, 1] } : {}} transition={{ duration: 0.5, repeat: urgent ? Infinity : 0 }}>
        <Typography sx={{ width: 44, textAlign: 'right', fontFamily: fonts.ui, fontWeight: 800, fontSize: 24, color: urgent ? '#FF6B7A' : colors.white, fontVariantNumeric: 'tabular-nums' }}>{Math.ceil(left / 1000)}</Typography>
      </motion.div>
    </Box>
  );
}

function QuestionPhase({ state, myTeam, act }: { state: Extract<TriviaState, { phase: 'question' }>; myTeam: number | null; act: Props['act'] }) {
  const { play } = useAudio();
  const [picked, setPicked] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const q = state.question;
  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    play('click');
    act('trivia:answer', { index: i }).catch((e) => setError(e.message));
  };
  const connected = state.players.filter((p) => p.connected).length;
  const teamTotal = myTeam != null ? state.players.filter((p) => p.team === myTeam && p.connected).length : 0;
  const teamDone = myTeam != null ? state.teamAnswered?.[myTeam] ?? 0 : 0;

  return (
    <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 140, damping: 18 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5, fontFamily: fonts.ui, fontSize: 13, color: 'rgba(245,235,214,.7)' }}>
        <span>Question {q.index + 1} of {q.total}</span>
        <span>{state.answered} / {connected} answered</span>
      </Box>
      <Timer endsAt={q.endsAt} durationMs={q.durationMs} />
      <Box sx={{ my: { xs: 3, md: 4 }, p: { xs: 2.5, md: 4 }, borderRadius: '24px', textAlign: 'center', background: 'rgba(255,255,255,.96)', boxShadow: '0 30px 60px -30px rgba(0,0,0,.9)' }}>
        <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 26, md: 40 }, lineHeight: 1.15, color: '#1A1F33' }}>{q.question}</Typography>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: { xs: 1.25, md: 2 } }}>
        {q.options.map((o, i) => {
          const chosen = picked === i;
          const dim = picked !== null && !chosen;
          return (
            <motion.div key={i} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: dim ? 0.35 : 1, scale: chosen ? 1.03 : 1 }} transition={{ delay: picked === null ? 0.1 + i * 0.07 : 0 }}>
              <ButtonBase onClick={() => choose(i)} disabled={picked !== null}
                sx={{ width: '100%', minHeight: { xs: 70, md: 110 }, justifyContent: 'flex-start', gap: 2, px: { xs: 2, md: 3 }, borderRadius: '18px', textAlign: 'left', background: ANSWERS[i].color, boxShadow: chosen ? `0 0 0 4px #fff, 0 0 40px ${ANSWERS[i].color}` : `inset 0 -6px 0 rgba(0,0,0,.22)`, transition: 'transform .15s', '&:hover': { transform: picked === null ? 'translateY(-3px)' : 'none' }, '&:active': { transform: 'translateY(2px)' } }}>
                <Typography sx={{ fontSize: { xs: 26, md: 34 }, color: 'rgba(255,255,255,.95)', lineHeight: 1 }}>{ANSWERS[i].shape}</Typography>
                <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800, fontSize: { xs: 17, md: 22 }, color: '#fff', textShadow: '0 2px 4px rgba(0,0,0,.25)' }}>{o}</Typography>
              </ButtonBase>
            </motion.div>
          );
        })}
      </Box>
      <AnimatePresence>
        {picked !== null && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ textAlign: 'center', marginTop: 20 }}>
            <Typography sx={{ fontFamily: fonts.display, fontStyle: 'italic', fontSize: 22, color: error ? '#FF8A96' : colors.goldSoft }}>{error ?? 'Answer locked in! Fingers crossed… 🤞'}</Typography>
          </motion.div>
        )}
      </AnimatePresence>
      {myTeam != null && (
        <Box sx={{ mt: 2.5, mx: 'auto', maxWidth: 420, p: 1.5, borderRadius: '14px', textAlign: 'center', background: `${LIVE_TEAMS[myTeam].color}22`, border: `1px solid ${LIVE_TEAMS[myTeam].color}66` }}>
          <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 14, color: '#fff' }}>{LIVE_TEAMS[myTeam].emoji} {LIVE_TEAMS[myTeam].name}: {teamDone} / {teamTotal} answered</Typography>
          <Box sx={{ mt: 1, height: 6, borderRadius: 999, background: 'rgba(255,255,255,.1)' }}>
            <Box sx={{ height: '100%', width: `${teamTotal ? (teamDone / teamTotal) * 100 : 0}%`, borderRadius: 999, background: LIVE_TEAMS[myTeam].color, transition: 'width .3s' }} />
          </Box>
        </Box>
      )}
    </motion.div>
  );
}

function RevealPhase({ state, result }: { state: Extract<TriviaState, { phase: 'reveal' }>; result: TriviaResult | null }) {
  const max = Math.max(1, ...state.counts);
  return (
    <Box>
      {result && (
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}>
          {result.correct && <Confetti key={state.question.index} count={50} />}
          <Box sx={{ mx: 'auto', mb: 3, maxWidth: 520, p: 2.5, borderRadius: '22px', textAlign: 'center', background: result.correct ? 'linear-gradient(160deg, #2FA36B, #17603D)' : 'linear-gradient(160deg, #E2384D, #7E1724)', boxShadow: '0 24px 50px -20px rgba(0,0,0,.8)' }}>
            <Box sx={{ display: 'inline-grid', placeItems: 'center', width: 52, height: 52, borderRadius: '50%', background: 'rgba(255,255,255,.2)' }}>{result.correct ? <Check size={30} color="#fff" /> : <X size={30} color="#fff" />}</Box>
            <Typography sx={{ mt: 1, fontFamily: fonts.display, fontWeight: 700, fontSize: 34, color: '#fff', lineHeight: 1 }}>{result.correct ? `+${result.points}` : 'Not this time!'}</Typography>
            <Typography sx={{ mt: 0.5, color: 'rgba(255,255,255,.9)', fontWeight: 600 }}>
              {result.correct && result.streak > 1 && <><Flame size={15} style={{ verticalAlign: -2 }} /> {result.streak} in a row! · </>}You’re #{result.rank} of {result.total}
            </Typography>
          </Box>
        </motion.div>
      )}
      <Typography sx={{ textAlign: 'center', fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 22, md: 30 }, color: colors.white, mb: 2.5 }}>{state.question.question}</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
        {state.question.options.map((o, i) => {
          const correct = i === state.correct;
          return (
            <Box key={i} sx={{ position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 1.5, px: 2.5, minHeight: 64, borderRadius: '16px', background: correct ? ANSWERS[i].color : 'rgba(255,255,255,.06)', opacity: correct ? 1 : 0.6, border: correct ? '3px solid #fff' : '1px solid rgba(255,255,255,.1)' }}>
              <motion.div initial={{ width: 0 }} animate={{ width: `${(state.counts[i] / max) * 100}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, background: correct ? 'rgba(255,255,255,.18)' : `${ANSWERS[i].color}55` }} />
              <Typography sx={{ position: 'relative', fontSize: 22, color: '#fff' }}>{correct ? '✓' : ANSWERS[i].shape}</Typography>
              <Typography sx={{ position: 'relative', flex: 1, fontFamily: fonts.ui, fontWeight: 800, fontSize: 17, color: '#fff' }}>{o}</Typography>
              <Typography sx={{ position: 'relative', fontFamily: fonts.ui, fontWeight: 800, fontSize: 18, color: '#fff' }}>{state.counts[i]}</Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

function Standings({ title, leaderboard, teams, state, meId, endsAt }: { title: string; leaderboard: LivePlayer[]; teams: LiveTeamStanding[]; state: TriviaState; meId: string; endsAt?: number }) {
  const left = useTimeLeft(endsAt);
  const top = leaderboard.slice(0, 5);
  const meRank = leaderboard.findIndex((p) => p.id === meId);
  const max = Math.max(1, ...top.map((p) => p.score));
  const teamMax = Math.max(1, ...teams.map((t) => t.score));
  return (
    <Box>
      <Typography sx={{ textAlign: 'center', fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.28em', color: colors.gold }}>{title.toUpperCase()}</Typography>
      <Typography sx={{ textAlign: 'center', fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 32, md: 44 }, color: colors.white, mb: 3 }}>Leaderboard</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: state.mode === 'teams' ? 'minmax(0,1.3fr) minmax(0,1fr)' : 'minmax(0,1fr)' }, gap: 3, maxWidth: state.mode === 'teams' ? 1100 : 720, mx: 'auto' }}>
        <Box sx={{ display: 'grid', gap: 1 }}>
          {top.map((p, i) => (
            <motion.div key={p.id} layout initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.08, type: 'spring', stiffness: 200, damping: 20 }}>
              <Box sx={{ position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.25, borderRadius: '16px', background: p.id === meId ? 'rgba(216,174,97,.25)' : 'rgba(255,255,255,.06)', border: `1px solid ${p.id === meId ? colors.gold : 'rgba(255,255,255,.08)'}` }}>
                <motion.div initial={{ width: 0 }} animate={{ width: `${(p.score / max) * 100}%` }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.2 + i * 0.08 }} style={{ position: 'absolute', inset: '0 auto 0 0', background: p.team != null ? `${LIVE_TEAMS[p.team].color}33` : 'rgba(216,174,97,.12)' }} />
                <Typography sx={{ position: 'relative', width: 26, fontFamily: fonts.ui, fontWeight: 800, fontSize: 18, color: i === 0 ? colors.goldSoft : 'rgba(255,255,255,.7)' }}>{i + 1}</Typography>
                <Box sx={{ position: 'relative' }}><PersonAvatar person={p} size={36} /></Box>
                <Typography noWrap sx={{ position: 'relative', flex: 1, fontWeight: 700, fontSize: 16, color: '#fff' }}>{p.id === meId ? 'You' : p.name} {p.team != null && LIVE_TEAMS[p.team].emoji}</Typography>
                <Typography sx={{ position: 'relative', fontFamily: fonts.ui, fontWeight: 800, fontSize: 18, color: '#fff', fontVariantNumeric: 'tabular-nums' }}>{p.score.toLocaleString()}</Typography>
              </Box>
            </motion.div>
          ))}
          {meRank >= 5 && <Typography sx={{ textAlign: 'center', mt: 1, color: colors.goldSoft, fontWeight: 600 }}>You’re #{meRank + 1} with {leaderboard[meRank].score.toLocaleString()} points. Keep going!</Typography>}
        </Box>
        {state.mode === 'teams' && (
          <Box sx={{ display: 'grid', gap: 1.25, alignContent: 'start' }}>
            <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, color: colors.white }}>Team race <Box component="span" sx={{ fontWeight: 400, fontSize: 12.5, color: 'rgba(245,235,214,.55)' }}>(average per player)</Box></Typography>
            {teams.map((t, i) => (
              <Box key={t.team} sx={{ p: 1.5, borderRadius: '14px', background: `${LIVE_TEAMS[t.team].color}22`, border: `1px solid ${LIVE_TEAMS[t.team].color}66` }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {i === 0 && <Crown size={16} color={colors.gold} />}
                  <Typography sx={{ flex: 1, fontWeight: 700, color: '#fff' }}>{LIVE_TEAMS[t.team].emoji} {LIVE_TEAMS[t.team].name}</Typography>
                  <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800, color: '#fff' }}>{t.score.toLocaleString()}</Typography>
                </Box>
                <Box sx={{ mt: 1, height: 10, borderRadius: 999, background: 'rgba(255,255,255,.08)' }}>
                  <motion.div initial={{ width: 0 }} animate={{ width: `${(t.score / teamMax) * 100}%` }} transition={{ duration: 1, delay: 0.3 }} style={{ height: '100%', borderRadius: 999, background: LIVE_TEAMS[t.team].color }} />
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </Box>
      {endsAt && <Typography sx={{ mt: 3, textAlign: 'center', fontSize: 13, color: 'rgba(245,235,214,.5)' }}>Next question in {Math.ceil(left / 1000)}…</Typography>}
    </Box>
  );
}

function Final({ state, meId, isHost, onAgain }: { state: Extract<TriviaState, { phase: 'final' }>; meId: string; isHost: boolean; onAgain: () => void }) {
  const podium = state.leaderboard.slice(0, 3);
  const winningTeam = state.mode === 'teams' ? state.teams[0] : null;
  return (
    <Box>
      <Confetti count={120} />
      <Typography sx={{ textAlign: 'center', fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.28em', color: colors.gold }}>GAME OVER</Typography>
      {winningTeam ? (
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <Typography sx={{ fontSize: 64, lineHeight: 1 }}>{LIVE_TEAMS[winningTeam.team].emoji}</Typography>
          <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 34, md: 52 }, color: LIVE_TEAMS[winningTeam.team].color, lineHeight: 1.05 }}>{LIVE_TEAMS[winningTeam.team].name} win!</Typography>
        </Box>
      ) : (
        <Typography sx={{ textAlign: 'center', fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 34, md: 52 }, color: colors.white, mb: 3 }}>Champions of Christmas</Typography>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', alignItems: 'end', gap: { xs: 1, md: 2 }, maxWidth: 640, mx: 'auto' }}>
        {[1, 0, 2].map((pos) => {
          const p = podium[pos];
          if (!p) return <Box key={pos} />;
          return (
            <motion.div key={p.id} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: [0.6, 1.1, 0.3][pos], type: 'spring', stiffness: 140, damping: 14 }}>
              <Box sx={{ textAlign: 'center' }}>
                <PersonAvatar person={p} size={pos === 0 ? 70 : 54} />
                <Typography noWrap sx={{ mt: 0.5, fontWeight: 700, color: p.id === meId ? colors.goldSoft : '#fff' }}>{p.id === meId ? 'You' : p.name}</Typography>
                <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800, color: colors.goldSoft }}>{p.score.toLocaleString()}</Typography>
                <Box sx={{ mt: 1, height: [130, 95, 70][pos], borderRadius: '14px 14px 4px 4px', display: 'grid', placeItems: 'start center', pt: 1, background: ['linear-gradient(180deg,#D8AE61,#8A652E)', 'linear-gradient(180deg,#B8C3D4,#6B778B)', 'linear-gradient(180deg,#C9854F,#7A4524)'][pos] }}>
                  <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 34, color: '#fff' }}>{pos + 1}</Typography>
                </Box>
              </Box>
            </motion.div>
          );
        })}
      </Box>
      <Typography sx={{ mt: 3, textAlign: 'center', color: 'rgba(245,235,214,.75)' }}>
        {state.pointsAwarded ? 'Santa points are in everyone’s stockings: +10 for playing, bonuses for the top 3' + (state.mode === 'teams' ? ' and the winning team.' : '.') : 'Adding up Santa points…'}
      </Typography>
      {isHost && <Box sx={{ textAlign: 'center', mt: 3 }}><Button variant="gold" size="large" startIcon={<RotateCcw size={18} />} onClick={onAgain}>Play again with this group</Button></Box>}
      <Box sx={{ mt: 4 }}><Standings title="Final results" leaderboard={state.leaderboard} teams={state.teams} state={state} meId={meId} /></Box>
    </Box>
  );
}
