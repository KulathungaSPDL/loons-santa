import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, ButtonBase, CircularProgress, TextField, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { ArrowRight, Brain, Car, Drama, Siren, KeyRound, Radio, Snowflake, Swords, Users, UsersRound } from 'lucide-react';
import { LIVE_GAME_NAMES, LIVE_TEAMS, type LiveGame, type LiveRoomSummary } from '@loons-santa/shared';
import { FeaturePage, rise, surface } from '@/components/common/FeaturePage';
import { LIVE_GAMES_ENABLED, request } from '@/services/realtime';
import { LiveOffline, LiveWaking } from './LiveOffline';
import { useLiveConnected } from './useLiveRoom';
import { useErrorToast } from '@/hooks/useCelebrate';
import { colors, fonts } from '@/theme/tokens';

const GAME_TITLES = LIVE_GAME_NAMES;

export default function LiveHubPage() {
  return LIVE_GAMES_ENABLED ? <LiveHub /> : <LiveOffline />;
}

/** Live multiplayer lobby: host a game, join with a code, or hop into an open room. */
function LiveHub() {
  const navigate = useNavigate();
  const showError = useErrorToast();
  const connected = useLiveConnected();
  const [code, setCode] = useState('');
  const [rooms, setRooms] = useState<LiveRoomSummary[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [triviaMode, setTriviaMode] = useState<'solo' | 'teams'>('teams');
  const [teamCount, setTeamCount] = useState(2);
  const [questionCount, setQuestionCount] = useState(10);
  const [durationSec, setDurationSec] = useState(120);
  const [questTeams, setQuestTeams] = useState(2);
  const [questMinutes, setQuestMinutes] = useState(20);
  const [impRounds, setImpRounds] = useState(5);
  const [impCount, setImpCount] = useState(1);
  const [sabCount, setSabCount] = useState(1);
  const [sabTasks, setSabTasks] = useState(5);
  const [sabTalk, setSabTalk] = useState(45);
  const [kartLaps, setKartLaps] = useState(3);

  useEffect(() => {
    if (!connected) return; // requests made while the server wakes would only time out
    let alive = true;
    const load = () => request<{ rooms: LiveRoomSummary[] }>('live:rooms').then((r) => alive && setRooms(r.rooms)).catch(() => {});
    load();
    const t = setInterval(load, 4000);
    return () => { alive = false; clearInterval(t); };
  }, [connected]);

  const host = async (game: LiveGame) => {
    setBusy(game);
    try {
      const r = await request<{ code: string }>('live:create', game === 'trivia' ? { game, mode: triviaMode, teamCount, questionCount } : game === 'snow' ? { game, durationSec } : game === 'quest' ? { game, teamCount: questTeams, minutes: questMinutes } : game === 'imposter' ? { game, rounds: impRounds, imposters: impCount } : game === 'saboteur' ? { game, saboteurs: sabCount, tasks: sabTasks, discussSec: sabTalk } : game === 'kart' ? { game, laps: kartLaps } : { game });
      navigate(r.code);
    } catch (e) { showError(e); setBusy(null); }
  };

  return (
    <FeaturePage overline="Game Arcade · Live" title="Play together, live" description="Real-time games for the whole team, 15, 30, even 60 Loons at once. Host on the big screen, everyone plays from their own laptop or phone." tint="#B93643" back={{ to: '/village/games', label: 'Arcade' }} maxWidth={1180}>
      {!connected && <LiveWaking />}

      {/* Join with a code */}
      <motion.div {...rise(0.05)}>
        <Box component="form" onSubmit={(e) => { e.preventDefault(); if (code.length === 4) navigate(code.toUpperCase()); }}
          sx={{ ...surface, p: { xs: 2, md: 2.5 }, mb: 3, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
          <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 24, color: colors.white, mr: 'auto' }}>Got a room code?</Typography>
          <TextField value={code} onChange={(e) => setCode(e.target.value.replace(/[^a-z]/gi, '').slice(0, 4).toUpperCase())} placeholder="ABCD" inputProps={{ 'aria-label': 'Room code', style: { textAlign: 'center', letterSpacing: '.4em', fontFamily: fonts.ui, fontWeight: 800, fontSize: 22 } }} sx={{ width: 170 }} />
          <Button type="submit" variant="gold" disabled={code.length !== 4} endIcon={<ArrowRight size={18} />} sx={{ minHeight: 52 }}>Join</Button>
        </Box>
      </motion.div>

      {/* Elf Kart Rally: the 3D racing game */}
      <motion.div {...rise(0.052)}>
        <Box sx={{ mb: 2.5 }}>
          <GameCard tint="#E0782F" tint2="#3A1708" icon={<Car size={30} color="#fff" />} title="Elf Kart Rally" tag="3D kart race · everyone for themselves · up to 60"
            blurb="Race elf go-karts round a snowy valley: slippery snow, sticky mud, heavy sand, a bumpy rock garden and fast roads. Dodge snowmen, logs and boulders, pass every checkpoint, grab gifts and hit the boost pads. Get close to a rival and the HIT button lights up: bump them into a spin! First across the line wins.">
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
              <Seg label="Laps" value={String(kartLaps)} options={[['1', '1 · quick'], ['2', '2'], ['3', '3 · full race']]} onChange={(v) => setKartLaps(Number(v))} />
              <Button variant="gold" size="large" onClick={() => host('kart')} disabled={!!busy || !connected} startIcon={busy === 'kart' ? <CircularProgress size={16} sx={{ color: colors.night }} /> : <Radio size={18} />} sx={{ ml: { md: 'auto' } }}>Host a kart race</Button>
            </Box>
          </GameCard>
        </Box>
      </motion.div>

      {/* Workshop Saboteur: the real-time social deduction game */}
      <motion.div {...rise(0.055)}>
        <Box sx={{ mb: 2.5 }}>
          <GameCard tint="#8E2532" tint2="#120614" icon={<Siren size={30} color="#fff" />} title="Workshop Saboteur" tag="Real-time social deduction · 4 to 15 players"
            blurb="It’s Christmas Eve in Santa’s Workshop. Walk the workshop and finish your jobs (bake cookies, sort letters, polish the sleigh) before the sleigh launches. But secret saboteurs are among you, freezing elves, sneaking through chimneys and sabotaging the lights. Report frozen elves, ring the emergency bell, and vote the saboteurs out into the blizzard!">
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
              <Seg label="Saboteurs" value={String(sabCount)} options={[['1', '1'], ['2', '2 (7+ players)']]} onChange={(v) => setSabCount(Number(v))} />
              <Seg label="Jobs each" value={String(sabTasks)} options={[['4', '4 · quick'], ['5', '5'], ['6', '6']]} onChange={(v) => setSabTasks(Number(v))} />
              <Seg label="Meetings" value={String(sabTalk)} options={[['30', '30s talk'], ['45', '45s'], ['60', '60s']]} onChange={(v) => setSabTalk(Number(v))} />
              <Button variant="gold" size="large" onClick={() => host('saboteur')} disabled={!!busy || !connected} startIcon={busy === 'saboteur' ? <CircularProgress size={16} sx={{ color: colors.night }} /> : <Radio size={18} />} sx={{ ml: { md: 'auto' } }}>Host Workshop Saboteur</Button>
            </Box>
          </GameCard>
        </Box>
      </motion.div>

      {/* Imposter Elf: the word bluffing game */}
      <motion.div {...rise(0.06)}>
        <Box sx={{ mb: 2.5 }}>
          <GameCard tint="#B93643" tint2="#2A0A18" icon={<Drama size={30} color="#fff" />} title="Imposter Elf" tag="Social deduction · 3 to 60 players"
            blurb="Everyone at the Elf Lodge gets the same secret Christmas word… except the imposter, who only knows the category. Give one clue each, read the room, then throw your snowball vote at the faker. A caught imposter can still steal the round by guessing the word!">
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
              <Seg label="Rounds" value={String(impRounds)} options={[['3', '3 · quick'], ['5', '5'], ['7', '7 · long']]} onChange={(v) => setImpRounds(Number(v))} />
              <Seg label="Imposters" value={String(impCount)} options={[['1', '1'], ['2', '2 (6+ players)']]} onChange={(v) => setImpCount(Number(v))} />
              <Button variant="gold" size="large" onClick={() => host('imposter')} disabled={!!busy || !connected} startIcon={busy === 'imposter' ? <CircularProgress size={16} sx={{ color: colors.night }} /> : <Radio size={18} />} sx={{ ml: { md: 'auto' } }}>Host Imposter Elf</Button>
            </Box>
          </GameCard>
        </Box>
      </motion.div>

      {/* Aurora Vault Quest: the team puzzle race */}
      <motion.div {...rise(0.065)}>
        <Box sx={{ mb: 2.5 }}>
          <GameCard tint="#6D28D9" tint2="#0B1240" icon={<KeyRound size={30} color="#fff" />} title="Aurora Vault Quest" tag="Team puzzle race · 1–4 teams · up to 60"
            blurb="A treasure hunt for teams. Thaw a memory gate, crack a cipher or unfreeze the pipes, light the lanterns, ring the bells, then open the Aurora Vault. Every answer is a key to the next puzzle. Pick your path at each crossroads, and find the hidden Easter egg if you can. First team into the vault wins!">
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
              <Seg label="Teams" value={String(questTeams)} options={[['1', 'Co-op vs clock'], ...[2, 3, 4].map((n) => [String(n), LIVE_TEAMS.slice(0, n).map((t) => t.emoji).join(' ')])]} onChange={(v) => setQuestTeams(Number(v))} />
              <Seg label="Time" value={String(questMinutes)} options={[['15', '15 min'], ['20', '20 min'], ['30', '30 min']]} onChange={(v) => setQuestMinutes(Number(v))} />
              <Button variant="gold" size="large" onClick={() => host('quest')} disabled={!!busy || !connected} startIcon={busy === 'quest' ? <CircularProgress size={16} sx={{ color: colors.night }} /> : <Radio size={18} />} sx={{ ml: { md: 'auto' } }}>Host a quest</Button>
            </Box>
          </GameCard>
        </Box>
      </motion.div>

      {/* Snowball Showdown: the headline 3D team game */}
      <motion.div {...rise(0.08)}>
        <Box sx={{ mb: 2.5 }}>
          <GameCard tint="#2F6FB8" tint2="#0E2347" icon={<Snowflake size={30} color="#fff" />} title="Snowball Showdown" tag="3D arena · team vs team · up to 60"
            blurb="Run around a snowy 3D arena with your team. Grab presents and carry them to your sleigh. Snowballs freeze rivals (and make them drop their present), and touching a frozen teammate thaws them. Carriers can’t throw, so escort them!">
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
              <Box sx={{ display: 'flex', gap: 1 }}>
                {LIVE_TEAMS.slice(0, 2).map((t) => (
                  <Box key={t.name} sx={{ px: 1.5, py: 0.75, borderRadius: '12px', background: `${t.color}33`, border: `1px solid ${t.color}88`, fontFamily: fonts.ui, fontWeight: 700, fontSize: 13, color: '#fff' }}>{t.emoji} {t.name}</Box>
                ))}
              </Box>
              <Seg label="Match" value={String(durationSec)} options={[['90', '1½ min'], ['120', '2 min'], ['180', '3 min']]} onChange={(v) => setDurationSec(Number(v))} />
              <Button variant="gold" size="large" onClick={() => host('snow')} disabled={!!busy || !connected} startIcon={busy === 'snow' ? <CircularProgress size={16} sx={{ color: colors.night }} /> : <Radio size={18} />} sx={{ ml: { md: 'auto' } }}>Host a snowball fight</Button>
            </Box>
          </GameCard>
        </Box>
      </motion.div>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'repeat(2, minmax(0,1fr))' }, gap: 2.5 }}>
        {/* Trivia */}
        <motion.div {...rise(0.1)}>
          <GameCard tint="#5B3FA0" tint2="#24164A" icon={<Brain size={30} color="#fff" />} title="Christmas Trivia Live" tag="Solo or teams · up to 60"
            blurb="Everyone answers the same question at the same time. Fast and right wins big, and streaks add bonuses. In team mode, your team’s average decides who wins, so cheer your teammates on!">
            <Box sx={{ display: 'grid', gap: 1.5 }}>
              <Seg label="Play as" value={triviaMode} options={[['teams', 'Teams'], ['solo', 'Everyone for themselves']]} onChange={(v) => setTriviaMode(v as 'solo' | 'teams')} />
              {triviaMode === 'teams' && (
                <Seg label="Teams" value={String(teamCount)} options={[2, 3, 4].map((n) => [String(n), LIVE_TEAMS.slice(0, n).map((t) => t.emoji).join(' ')])} onChange={(v) => setTeamCount(Number(v))} />
              )}
              <Seg label="Questions" value={String(questionCount)} options={[['5', '5 · quick'], ['10', '10'], ['15', '15 · epic']]} onChange={(v) => setQuestionCount(Number(v))} />
              <Button variant="gold" size="large" onClick={() => host('trivia')} disabled={!!busy || !connected} startIcon={busy === 'trivia' ? <CircularProgress size={16} sx={{ color: colors.night }} /> : <Radio size={18} />} sx={{ mt: 0.5 }}>Host a trivia room</Button>
            </Box>
          </GameCard>
        </motion.div>

        {/* Tug of war */}
        <motion.div {...rise(0.16)}>
          <GameCard tint="#C46A2F" tint2="#4A220C" icon={<Swords size={30} color="#fff" />} title="Reindeer Tug of War" tag="Team vs team · best of 3"
            blurb="Two teams, one rope. Tap (or smash the space bar) to pull! When almost your whole team pulls together you get a TEAMWORK boost. First to drag the flag across the line wins the round.">
            <Box sx={{ display: 'flex', gap: 1, my: 1 }}>
              {LIVE_TEAMS.slice(0, 2).map((t) => (
                <Box key={t.name} sx={{ flex: 1, p: 1.25, borderRadius: '12px', textAlign: 'center', background: `${t.color}22`, border: `1px solid ${t.color}66` }}>
                  <Typography sx={{ fontSize: 24 }}>{t.emoji}</Typography>
                  <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 13, color: '#fff' }}>{t.name}</Typography>
                </Box>
              ))}
            </Box>
            <Button variant="gold" size="large" fullWidth onClick={() => host('tug')} disabled={!!busy || !connected} startIcon={busy === 'tug' ? <CircularProgress size={16} sx={{ color: colors.night }} /> : <Radio size={18} />} sx={{ mt: 1 }}>Host a tug of war</Button>
          </GameCard>
        </motion.div>
      </Box>

      {/* Open rooms */}
      <motion.div {...rise(0.22)}>
        <Box sx={{ ...surface, mt: 3, p: { xs: 2, md: 2.5 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
            <Box className="ls-glow" sx={{ width: 8, height: 8, borderRadius: '50%', background: '#FF4D5E', boxShadow: '0 0 10px #FF4D5E' }} />
            <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.white }}>Live now</Typography>
          </Box>
          {rooms.length === 0 && <Typography sx={{ fontSize: 14, color: 'rgba(245,235,214,.55)' }}>No rooms open right now. Host one and invite the team!</Typography>}
          <Box sx={{ display: 'grid', gap: 1 }}>
            {rooms.map((r) => (
              <ButtonBase key={r.code} onClick={() => navigate(r.code)} sx={{ justifyContent: 'flex-start', gap: 1.5, p: 1.5, borderRadius: '14px', textAlign: 'left', background: 'rgba(245,235,214,.03)', border: '1px solid rgba(245,235,214,.07)', '&:hover': { borderColor: 'rgba(216,174,97,.45)' } }}>
                <Box sx={{ px: 1.25, py: 0.5, borderRadius: '8px', fontFamily: fonts.ui, fontWeight: 800, letterSpacing: '.2em', color: colors.night, background: colors.gold }}>{r.code}</Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontWeight: 700, fontSize: 14 }}>{GAME_TITLES[r.game]} {r.mode === 'teams' ? '· Teams' : ''}</Typography>
                  <Typography sx={{ fontSize: 12.5, color: 'rgba(245,235,214,.55)' }}>Hosted by {r.hostName} · {r.phase === 'lobby' ? 'waiting in lobby' : 'in progress'}</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: 13, color: colors.goldSoft }}><Users size={15} /> {r.players}</Box>
                <ArrowRight size={16} />
              </ButtonBase>
            ))}
          </Box>
        </Box>
      </motion.div>
    </FeaturePage>
  );
}

function GameCard({ tint, tint2, icon, title, tag, blurb, children }: { tint: string; tint2: string; icon: React.ReactNode; title: string; tag: string; blurb: string; children: React.ReactNode }) {
  return (
    <Box sx={{ position: 'relative', overflow: 'hidden', height: '100%', borderRadius: '24px', p: 3, background: `linear-gradient(160deg, ${tint} 0%, ${tint2} 75%)`, border: '1px solid rgba(255,255,255,.12)', boxShadow: `0 30px 60px -30px ${tint}` }}>
      <Box aria-hidden sx={{ position: 'absolute', right: -40, top: -40, width: 200, height: 200, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,.18), transparent 70%)' }} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Box sx={{ width: 56, height: 56, borderRadius: '18px', display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,.15)', border: '1px solid rgba(255,255,255,.2)' }}>{icon}</Box>
        <Box>
          <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 28, color: '#fff', lineHeight: 1.05 }}>{title}</Typography>
          <Typography sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontFamily: fonts.ui, fontSize: 12.5, fontWeight: 600, color: colors.goldSoft }}><UsersRound size={14} /> {tag}</Typography>
        </Box>
      </Box>
      <Typography sx={{ mt: 2, mb: 2, fontSize: 14.5, color: 'rgba(255,255,255,.82)' }}>{blurb}</Typography>
      {children}
    </Box>
  );
}

function Seg({ label, value, options, onChange }: { label: string; value: string; options: string[][]; onChange: (v: string) => void }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
      <Typography sx={{ width: 80, fontSize: 12.5, fontWeight: 600, color: 'rgba(255,255,255,.7)' }}>{label}</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, p: 0.5, borderRadius: 999, background: 'rgba(0,0,0,.25)' }}>
        {options.map(([v, l]) => (
          <ButtonBase key={v} onClick={() => onChange(v)} sx={{ px: 1.5, height: 30, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 600, fontSize: 12.5, color: value === v ? colors.night : 'rgba(255,255,255,.8)', background: value === v ? colors.goldSoft : 'transparent', transition: 'all .2s' }}>{l}</ButtonBase>
        ))}
      </Box>
    </Box>
  );
}
