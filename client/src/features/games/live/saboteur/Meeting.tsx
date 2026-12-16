import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, ButtonBase, TextField, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, RotateCcw, Send, X } from 'lucide-react';
import type { LivePlayer, SabMe, SabState } from '@loons-santa/shared';
import { Confetti } from '@/components/animations/Confetti';
import { useToast } from '@/context/ToastProvider';
import { fonts } from '@/theme/tokens';
import { useTimeLeft } from '../useLiveRoom';
import { sfx } from '../quest/fx';
import { ElfSprite, StatueSprite } from './WorldMap';

type Act = (event: string, extra?: object) => Promise<unknown>;
const HUD = { fontFamily: fonts.mono, letterSpacing: '.16em', textTransform: 'uppercase' as const };
const RED = '#FF4D5E', GREEN = '#3FD48A';
const first = (p?: LivePlayer) => p?.name.split(' ')[0] ?? 'Someone';

function ElfFace({ p, size = 54, out, ghost }: { p: LivePlayer; size?: number; out?: boolean; ghost?: boolean }) {
  return (
    <svg viewBox="-1.6 -5 3.2 5.4" width={size} height={size * 1.15} style={{ display: 'block', opacity: out ? 0.45 : 1, filter: out ? 'grayscale(.7)' : 'none' }}>
      <ElfSprite color={p.avatarColor || '#3FAE7A'} ghost={ghost} />
    </svg>
  );
}

// ——— Role reveal ———
export function RoleReveal({ me, meId, state }: { me: SabMe; meId: string; state: SabState }) {
  const sab = me.role === 'saboteur';
  useEffect(() => { if (sab) sfx.sting(false); else sfx.jingle(); }, [sab]);
  const partners = me.partners.map((id) => first(state.players.find((p) => p.id === id)));
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', inset: 0, zIndex: 40, display: 'grid', placeItems: 'center', background: sab ? 'radial-gradient(circle, rgba(90,10,24,.95), rgba(5,2,10,.98))' : 'radial-gradient(circle, rgba(10,60,40,.95), rgba(2,10,8,.98))' }}>
      <Box sx={{ textAlign: 'center', px: 2 }}>
        <Typography sx={{ ...HUD, fontSize: 13, color: sab ? '#FF9AA5' : '#9AF0C8' }}>Shhh… your secret role</Typography>
        <motion.div initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 12, delay: 0.3 }}>
          <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 44, md: 76 }, color: sab ? RED : GREEN, lineHeight: 1.05, textShadow: `0 0 40px ${sab ? RED : GREEN}` }}>{sab ? 'SABOTEUR' : 'ELF'}</Typography>
        </motion.div>
        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1, my: 2 }}>
          {state.players.filter((p) => state.slots[p.id] != null).slice(0, 12).map((p, k) => {
            const show = sab ? p.id === meId || me.partners.includes(p.id) : true;
            return (
              <motion.div key={p.id} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6 + k * 0.06 }}>
                <ElfFace p={p} size={42} out={sab && !show} />
              </motion.div>
            );
          })}
        </Box>
        <Typography sx={{ maxWidth: 520, mx: 'auto', fontSize: { xs: 15, md: 18 }, color: 'rgba(255,255,255,.85)' }}>
          {sab
            ? <>Freeze the elves, sabotage the workshop and don’t get caught.{partners.length ? <> Your partner{partners.length > 1 ? 's' : ''} in crime: <b style={{ color: RED }}>{partners.join(', ')}</b>.</> : ''}</>
            : <>Finish your workshop jobs before Christmas Eve. There {state.settings.saboteurs > 1 ? 'are saboteurs' : 'is a saboteur'} among us… stay sharp!</>}
        </Typography>
      </Box>
    </motion.div>
  );
}

// ——— Meeting ———
export function MeetingScreen({ state, me, meId, act }: { state: SabState; me: SabMe | null; meId: string; act: Act }) {
  const toast = useToast();
  const m = state.meeting!;
  const now = Date.now();
  const splashUntil = m.discussEndsAt - state.settings.discussSec * 1000;
  const [splash, setSplash] = useState(now < splashUntil);
  const discussLeft = useTimeLeft(m.discussEndsAt);
  const voteLeft = useTimeLeft(m.endsAt);
  const voting = discussLeft <= 0;
  const [confirm, setConfirm] = useState<string | null>(null);
  const [text, setText] = useState('');
  const chatEnd = useRef<HTMLDivElement>(null);
  const alive = !me?.ghost;
  const caller = state.players.find((p) => p.id === m.caller);
  const body = state.players.find((p) => p.id === m.body);
  const seated = state.players.filter((p) => state.slots[p.id] != null);

  useEffect(() => {
    sfx.alarm(); setTimeout(() => sfx.bell(0), 300);
    const t = setTimeout(() => setSplash(false), Math.max(0, splashUntil - Date.now()));
    return () => clearTimeout(t);
  }, [splashUntil]);
  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [m.messages.length]);
  const prevVoting = useRef(voting);
  useEffect(() => { if (voting && !prevVoting.current) sfx.bell(2); prevVoting.current = voting; }, [voting]);

  const vote = (target: string) => { setConfirm(null); sfx.pop(); act('sab:vote', { target }).catch((e: Error) => toast({ tone: 'error', title: e.message })); };
  const send = (e: React.FormEvent) => { e.preventDefault(); if (!text.trim()) return; act('sab:chat', { text }).then(() => setText('')).catch((er: Error) => toast({ tone: 'error', title: er.message })); };

  return (
    <Box sx={{ position: 'relative', borderRadius: { xs: '16px', md: '24px' }, overflow: 'hidden', border: '2px solid rgba(216,174,97,.45)', background: 'linear-gradient(180deg, #3A1414, #160A12 60%, #0A0A18)', minHeight: { md: 560 } }}>
      <AnimatePresence>
        {splash && (
          <motion.div initial={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', inset: 0, zIndex: 5, display: 'grid', placeItems: 'center', background: m.reason === 'body' ? 'radial-gradient(circle, #10305A, #030814)' : 'radial-gradient(circle, #6A1420, #14040A)' }}>
            <Box sx={{ textAlign: 'center' }}>
              <motion.div initial={{ scale: 0.2, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 10 }}>
                {m.reason === 'body' && body
                  ? <svg viewBox="-2 -6 4 7.5" width={150} height={240}><StatueSprite color={body.avatarColor} /></svg>
                  : <motion.div animate={{ rotate: [-18, 18, -18] }} transition={{ duration: 0.3, repeat: Infinity }}><Typography sx={{ fontSize: 130 }}>🔔</Typography></motion.div>}
              </motion.div>
              <motion.div initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.3 }}>
                <Typography sx={{ fontFamily: fonts.display, fontWeight: 900, fontSize: { xs: 38, md: 68 }, color: '#fff', textShadow: `0 0 30px ${m.reason === 'body' ? '#5EC8FF' : RED}` }}>{m.reason === 'body' ? 'FROZEN ELF FOUND!' : 'EMERGENCY MEETING!'}</Typography>
              </motion.div>
              <Typography sx={{ mt: 1, fontSize: 18, color: 'rgba(255,255,255,.8)' }}>{m.reason === 'body' ? `${first(caller)} found ${first(body)} frozen solid.` : `${first(caller)} rang the bell.`}</Typography>
            </Box>
          </motion.div>
        )}
      </AnimatePresence>

      <Box sx={{ p: { xs: 1.5, md: 2.5 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mb: 2 }}>
          <Box>
            <Typography sx={{ ...HUD, fontSize: 11, color: '#FFD27A' }}>{m.reason === 'body' ? `Called by ${first(caller)} · frozen elf found` : `${first(caller)} rang the emergency bell`}</Typography>
            <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 26, md: 36 }, color: '#fff', lineHeight: 1.05 }}>{voting ? 'Who is the saboteur?' : 'Talk it over!'}</Typography>
          </Box>
          <Box sx={{ ml: 'auto', px: 2, py: 0.75, borderRadius: '14px', fontFamily: fonts.mono, fontWeight: 800, fontSize: 22, color: '#fff', background: voting ? RED : 'rgba(255,255,255,.08)', border: `1px solid ${voting ? RED : 'rgba(255,255,255,.2)'}` }}>
            {voting ? `Voting ${Math.ceil(voteLeft / 1000)}s` : `Discuss ${Math.ceil(discussLeft / 1000)}s`}
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1.5fr) minmax(0,1fr)' }, gap: 2 }}>
          {/* the voting table */}
          <Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', sm: 'repeat(3, minmax(0,1fr))' }, gap: 1 }}>
              {seated.map((p) => {
                const out = state.out.includes(p.id);
                const isMe = p.id === meId;
                const hasVoted = m.voted.includes(p.id);
                const canPick = voting && alive && !me?.myVote && !out && !isMe;
                return (
                  <Box key={p.id} sx={{ position: 'relative' }}>
                    <ButtonBase disabled={!canPick} onClick={() => setConfirm(p.id)} sx={{ width: '100%', justifyContent: 'flex-start', gap: 1, p: 1, borderRadius: '14px', textAlign: 'left',
                      background: me?.myVote === p.id ? 'rgba(255,210,122,.2)' : out ? 'rgba(255,255,255,.02)' : 'rgba(255,255,255,.06)', border: `2px solid ${me?.myVote === p.id ? '#FFD27A' : confirm === p.id ? '#fff' : 'rgba(255,255,255,.1)'}`, '&:hover': canPick ? { borderColor: '#fff' } : {} }}>
                      <ElfFace p={p} size={50} out={out} ghost={out} />
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography noWrap sx={{ fontWeight: 800, fontSize: 14.5, color: out ? 'rgba(255,255,255,.4)' : '#fff', textDecoration: out ? 'line-through' : 'none' }}>{isMe ? 'You' : first(p)}{p.bot ? ' 🤖' : ''}</Typography>
                        <Typography sx={{ fontSize: 11.5, color: out ? '#9FD9FF' : 'rgba(255,255,255,.55)' }}>{out ? '❄️ frozen / out' : p.id === m.caller ? '📣 called it' : ''}</Typography>
                      </Box>
                      {hasVoted && <Box sx={{ px: 0.75, py: 0.25, borderRadius: 99, background: GREEN, color: '#062A16', fontSize: 10.5, fontWeight: 900 }}>VOTED</Box>}
                    </ButtonBase>
                    <AnimatePresence>
                      {confirm === p.id && (
                        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} style={{ position: 'absolute', right: 6, top: '50%', marginTop: -20, display: 'flex', gap: 6 }}>
                          <ButtonBase onClick={() => vote(p.id)} aria-label="Confirm vote" sx={{ width: 40, height: 40, borderRadius: '50%', background: GREEN }}><Check size={20} color="#062A16" /></ButtonBase>
                          <ButtonBase onClick={() => setConfirm(null)} aria-label="Cancel" sx={{ width: 40, height: 40, borderRadius: '50%', background: RED }}><X size={20} color="#fff" /></ButtonBase>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Box>
                );
              })}
            </Box>
            <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
              <Button variant="ghost" disabled={!voting || !alive || !!me?.myVote} onClick={() => vote('skip')}>Skip vote ⏭️</Button>
              <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.6)' }}>
                {!alive ? '👻 Ghosts can’t vote or chat, but you can watch.' : me?.myVote ? `You voted ${me.myVote === 'skip' ? 'to skip' : `for ${first(state.players.find((x) => x.id === me.myVote))}`}.` : voting ? 'Tap an elf to vote, or skip.' : 'Voting opens when the discussion ends.'}
              </Typography>
            </Box>
          </Box>

          {/* chat */}
          <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: { xs: 260, md: 420 }, maxHeight: { xs: 340, md: 460 }, borderRadius: '16px', background: 'rgba(0,0,0,.35)', border: '1px solid rgba(255,255,255,.1)' }}>
            <Typography sx={{ ...HUD, fontSize: 10.5, color: '#FFD27A', px: 1.5, pt: 1.25 }}>Meeting chat</Typography>
            <Box sx={{ flex: 1, overflowY: 'auto', px: 1.5, py: 1, display: 'grid', gap: 0.75, alignContent: 'start' }}>
              {m.messages.length === 0 && <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.4)' }}>Where was everyone? Who did you see? Start talking!</Typography>}
              {m.messages.map((c) => {
                const p = state.players.find((x) => x.id === c.from);
                const mine = c.from === meId;
                return (
                  <motion.div key={c.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} style={{ justifySelf: mine ? 'end' : 'start', maxWidth: '88%' }}>
                    <Box sx={{ px: 1.25, py: 0.75, borderRadius: mine ? '14px 14px 4px 14px' : '14px 14px 14px 4px', background: mine ? 'rgba(255,210,122,.2)' : 'rgba(255,255,255,.08)' }}>
                      <Typography sx={{ fontSize: 11, fontWeight: 800, color: p?.avatarColor ?? '#fff' }}>{mine ? 'You' : first(p)}</Typography>
                      <Typography sx={{ fontSize: 14, color: '#fff', wordBreak: 'break-word' }}>{c.text}</Typography>
                    </Box>
                  </motion.div>
                );
              })}
              <div ref={chatEnd} />
            </Box>
            <Box component="form" onSubmit={send} sx={{ display: 'flex', gap: 1, p: 1, borderTop: '1px solid rgba(255,255,255,.1)' }}>
              <TextField size="small" value={text} onChange={(e) => setText(e.target.value)} disabled={!alive} placeholder={alive ? 'Say something…' : 'Ghosts are silent 👻'} inputProps={{ maxLength: 140, 'aria-label': 'Chat message' }} sx={{ flex: 1 }} />
              <Button type="submit" variant="gold" disabled={!alive || !text.trim()} sx={{ minWidth: 48 }} aria-label="Send"><Send size={18} /></Button>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

// ——— Ejection ———
export function EjectScreen({ state }: { state: SabState }) {
  const e = state.eject!;
  const p = state.players.find((x) => x.id === e.ejected);
  const line = e.ejected ? `${first(p)} ${e.wasSaboteur ? 'WAS' : 'was NOT'} a saboteur.` : e.tie ? 'It’s a tie. Nobody was thrown out.' : 'Nobody was thrown out. (Skipped)';
  const [typed, setTyped] = useState('');
  useEffect(() => {
    setTyped('');
    let i = 0;
    const t0 = setTimeout(() => {
      const iv = setInterval(() => { i++; setTyped(line.slice(0, i)); if (i % 2) sfx.tick(); if (i >= line.length) { clearInterval(iv); if (e.ejected) sfx.sting(!!e.wasSaboteur); } }, 55);
    }, 1600);
    return () => clearTimeout(t0);
  }, [line, e.ejected, e.wasSaboteur]);
  const counts = useMemo(() => { const c = new Map<string, number>(); for (const t of Object.values(e.votes)) c.set(t, (c.get(t) ?? 0) + 1); return c; }, [e.votes]);
  const flakes = useMemo(() => Array.from({ length: 70 }, () => ({ y: Math.random() * 100, d: 0.6 + Math.random() * 1.2, delay: -Math.random() * 2, s: 2 + Math.random() * 5 })), []);
  return (
    <Box sx={{ position: 'relative', height: { xs: 460, md: 560 }, borderRadius: { xs: '16px', md: '24px' }, overflow: 'hidden', background: 'linear-gradient(180deg, #0A1030, #1A2A5A)', border: '2px solid rgba(255,255,255,.2)' }}>
      {/* blizzard */}
      {flakes.map((f, k) => <motion.div key={k} initial={{ x: '110vw' }} animate={{ x: '-10vw' }} transition={{ duration: f.d, repeat: Infinity, delay: f.delay, ease: 'linear' }} style={{ position: 'absolute', top: `${f.y}%`, width: f.s, height: f.s, borderRadius: '50%', background: '#fff', opacity: 0.8 }} />)}
      {p && (
        <motion.div initial={{ x: '-20%', rotate: 0 }} animate={{ x: '120%', rotate: 720 }} transition={{ duration: 5, ease: 'linear' }} style={{ position: 'absolute', top: '30%', left: 0, width: '100%' }}>
          <Box sx={{ width: 120 }}><svg viewBox="-2 -5.2 4 6" width={120} height={180}><ElfSprite color={p.avatarColor} /></svg></Box>
        </motion.div>
      )}
      <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: { xs: 40, md: 70 }, textAlign: 'center', px: 2 }}>
        <Typography sx={{ fontFamily: fonts.mono, fontWeight: 800, fontSize: { xs: 22, md: 36 }, color: '#fff', minHeight: 50, textShadow: '0 2px 10px #000' }}>{typed}<motion.span animate={{ opacity: [1, 0] }} transition={{ duration: 0.5, repeat: Infinity }}>▌</motion.span></Typography>
        {typed.length >= line.length && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Typography sx={{ mt: 1, color: 'rgba(255,255,255,.8)', fontSize: 16 }}>{e.saboteursLeft} saboteur{e.saboteursLeft === 1 ? '' : 's'} remain{e.saboteursLeft === 1 ? 's' : ''}.</Typography>
            <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'center', gap: 1, flexWrap: 'wrap' }}>
              {[...counts].sort((a, b) => b[1] - a[1]).map(([t, n]) => (
                <Box key={t} sx={{ px: 1.25, py: 0.5, borderRadius: 99, background: 'rgba(0,0,0,.4)', fontSize: 13, color: '#fff' }}>{t === 'skip' ? '⏭️ Skip' : first(state.players.find((x) => x.id === t))}: <b>{n}</b></Box>
              ))}
            </Box>
          </motion.div>
        )}
      </Box>
    </Box>
  );
}

// ——— Final ———
export function SabFinal({ state, meId, isHost, onAgain }: { state: SabState; meId: string; isHost: boolean; onAgain: () => void }) {
  const elvesWon = state.winner === 'elves';
  const roles = state.roles ?? {};
  const myRole = roles[meId];
  const noWinner = !state.winner;
  const iWon = myRole && !noWinner ? (myRole === 'saboteur') === !elvesWon : false;
  useEffect(() => { if (noWinner) return; sfx.sting(iWon); if (iWon) setTimeout(() => sfx.solved(), 600); }, [iWon, noWinner]);
  const seated = state.players.filter((p) => roles[p.id]);
  const sabs = seated.filter((p) => roles[p.id] === 'saboteur');
  const elves = seated.filter((p) => roles[p.id] === 'elf');
  return (
    <Box sx={{ textAlign: 'center', py: 2 }}>
      {iWon && <Confetti count={140} />}
      <Typography sx={{ ...HUD, fontSize: 12, color: noWinner ? '#FFD27A' : elvesWon ? GREEN : RED }}>Workshop Saboteur · {noWinner ? 'Game over' : iWon ? 'Victory' : 'Defeat'}</Typography>
      <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 150, damping: 12 }}>
        <Typography sx={{ fontFamily: fonts.display, fontWeight: 900, fontSize: { xs: 44, md: 80 }, color: noWinner ? '#FFD27A' : elvesWon ? GREEN : RED, lineHeight: 1, textShadow: `0 0 50px ${noWinner ? '#FFD27A' : elvesWon ? GREEN : RED}` }}>{noWinner ? 'GAME OVER' : elvesWon ? 'ELVES WIN!' : 'SABOTEURS WIN!'}</Typography>
      </motion.div>
      <Typography sx={{ mt: 1.5, fontSize: { xs: 15, md: 19 }, color: 'rgba(255,255,255,.85)' }}>{state.winReason}</Typography>
      <Box sx={{ mt: 3, display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: '1fr 1fr' }, gap: 2, maxWidth: 900, mx: 'auto' }}>
        {[['😈 The saboteurs', sabs, RED], ['🧝 The elves', elves, GREEN]].map(([title, list, color]) => (
          <Box key={title as string} sx={{ p: 2, borderRadius: '20px', background: `linear-gradient(160deg, ${color}22, rgba(10,8,20,.85))`, border: `2px solid ${color}66` }}>
            <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 24, color: color as string, mb: 1 }}>{title as string}</Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1.5 }}>
              {(list as LivePlayer[]).map((p, k) => (
                <motion.div key={p.id} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 + k * 0.08 }}>
                  <Box sx={{ textAlign: 'center' }}>
                    <ElfFace p={p} size={52} out={state.out.includes(p.id)} />
                    <Typography sx={{ fontSize: 13, fontWeight: 700, color: p.id === meId ? '#FFD27A' : '#fff' }}>{p.id === meId ? 'You' : first(p)}</Typography>
                  </Box>
                </motion.div>
              ))}
            </Box>
          </Box>
        ))}
      </Box>
      <Typography sx={{ mt: 3, color: 'rgba(245,235,214,.7)' }}>{noWinner ? 'Ended early, so no Santa points this time.' : state.pointsAwarded ? 'Santa points awarded: 50 for the winning side, 15 for everyone else who played.' : 'Adding up Santa points…'}</Typography>
      {isHost && <Button variant="gold" size="large" startIcon={<RotateCcw size={18} />} onClick={onAgain} sx={{ mt: 2.5 }}>Play again</Button>}
    </Box>
  );
}

export function SabRules() {
  const steps = [
    ['🧝', 'Elves', 'Walk the workshop (WASD / arrows / joystick) and finish your jobs. Fill the job bar to win!'],
    ['😈', 'Saboteurs', 'Freeze elves when nobody’s looking, slip through chimneys, and sabotage the lights or the boiler.'],
    ['📣', 'Report & bell', 'Found a frozen elf? Report it. Suspicious? Ring the bell in the Great Hall.'],
    ['🗳️', 'Vote', 'Discuss in the meeting chat, then vote someone out into the blizzard.'],
    ['👻', 'Ghosts', 'Frozen elves become snow ghosts and can still finish their jobs.'],
  ];
  return (
    <Box sx={{ mt: 4, mx: 'auto', maxWidth: 960, p: { xs: 2, md: 3 }, borderRadius: '22px', background: 'linear-gradient(160deg, rgba(90,20,30,.55), rgba(10,6,20,.9))', border: '1px solid rgba(255,77,94,.35)' }}>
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
      <Typography sx={{ mt: 2, fontSize: 13, color: 'rgba(245,235,214,.65)', textAlign: 'center' }}>Keys: E use · R report · Q freeze · V chimney · M map. Needs 4+ players (practice bots count). Best with 6–12.</Typography>
    </Box>
  );
}
