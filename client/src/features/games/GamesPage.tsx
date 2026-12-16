import { Link as RouterLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Box, ButtonBase, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { ArrowRight, Brain, Code2, Dices, Flag, Gift, type LucideIcon } from 'lucide-react';
import type { RacingState } from '@loons-santa/shared';
import { FeaturePage, rise } from '@/components/common/FeaturePage';
import { Penguin } from '@/components/characters/Characters';
import { useVillageActivity } from '@/hooks/useVillage';
import { api } from '@/services/api';
import { colors, fonts } from '@/theme/tokens';

interface Game { to: string; title: string; blurb: string; reward: string; icon: LucideIcon; from: string; to2: string; status?: { ready: boolean; text: string } }

export default function GamesPage() {
  const { data: a } = useVillageActivity();
  const { data: racing } = useQuery({ queryKey: ['racing'], queryFn: async () => (await api.get<RacingState>('/games/racing')).data });

  const games: Game[] = [
    { to: 'wheel', title: "Santa's Wheel", blurb: 'One free spin every day. What will Santa drop in your stocking?', reward: '10–100 points daily', icon: Gift, from: '#B93643', to2: '#5B1720', status: a && { ready: a.spinReady, text: a.spinReady ? 'Spin ready' : 'Spun today' } },
    { to: 'quiz', title: 'Christmas Quiz', blurb: 'Five festive questions a day. How well do you know Christmas?', reward: '20 points per right answer', icon: Brain, from: '#5B3FA0', to2: '#2A1B52', status: a && { ready: a.quizReady, text: a.quizReady ? 'New round' : 'Played today' } },
    { to: 'code', title: "Santa's Coding Challenge", blurb: 'Five daily code riddles in JavaScript, Node.js, CSS and more, for the engineers among the elves.', reward: '30 points per right answer', icon: Code2, from: '#21524A', to2: '#0E2A26', status: a && { ready: a.codeReady, text: a.codeReady ? 'New riddles' : 'Solved today' } },
    { to: 'memory', title: 'Memory Match', blurb: 'Flip the cards and find all eight festive pairs in as few moves as you can.', reward: 'Up to 60 points · 3 runs a day', icon: Dices, from: '#2B4C7E', to2: '#132544' },
    { to: 'racing', title: 'Reindeer Racing', blurb: 'Leap over presents and snowmen, grab the stars, and run as far as you can.', reward: 'Up to 50 points · 3 runs a day', icon: Flag, from: '#C46A2F', to2: '#5A2C10', status: racing && { ready: racing.rewardedRunsLeft > 0, text: racing.best ? `Best ${racing.best.toLocaleString()} m` : 'Not raced yet' } },
  ];

  return (
    <FeaturePage
      overline="Game Arcade"
      title="Christmas Games"
      description="Play, win Santa points and climb the leaderboard. Every result is checked by Santa’s servers, so it’s fair for everyone."
      tint="#5B3FA0"
      aside={<Box sx={{ width: 90, display: { xs: 'none', md: 'block' } }}><Penguin size={999} width="100%" /></Box>}
    >
      {/* Live multiplayer banner */}
      <motion.div {...rise(0.02)}>
        <ButtonBase component={RouterLink} to="live"
          sx={{ position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, gap: { xs: 2, md: 4 }, width: '100%', textAlign: 'left', mb: 3, p: { xs: 3, md: 4 }, borderRadius: '28px', background: 'linear-gradient(120deg, #B93643 0%, #5B3FA0 55%, #2B4C7E 100%)', border: '1px solid rgba(255,255,255,.18)', boxShadow: '0 30px 70px -30px rgba(185,54,67,.9)', transition: 'transform .35s cubic-bezier(.22,1,.36,1)', '&:hover': { transform: 'translateY(-4px)' }, '&:hover .go': { transform: 'translateX(6px)' } }}>
          <Box aria-hidden sx={{ position: 'absolute', inset: 0, background: 'radial-gradient(40% 80% at 90% 20%, rgba(255,255,255,.25), transparent 70%)' }} />
          <Box sx={{ position: 'relative', flex: 1 }}>
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.25, py: 0.4, borderRadius: 999, background: 'rgba(0,0,0,.25)' }}>
              <Box className="ls-glow" sx={{ width: 8, height: 8, borderRadius: '50%', background: '#FF4D5E', boxShadow: '0 0 10px #FF4D5E' }} />
              <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, fontWeight: 800, letterSpacing: '.2em', color: '#fff' }}>LIVE · MULTIPLAYER</Typography>
            </Box>
            <Typography sx={{ mt: 1.5, fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 32, md: 44 }, lineHeight: 1.02, color: '#fff' }}>Play together, live</Typography>
            <Typography sx={{ mt: 1, fontSize: 15.5, color: 'rgba(255,255,255,.85)', maxWidth: 560 }}>Snowball Showdown in 3D, Christmas Trivia Live and Reindeer Tug of War: the whole team at once, team vs team, with live reactions.</Typography>
          </Box>
          <Box sx={{ position: 'relative', display: 'flex', gap: 1, fontSize: 44 }}>🧠🦌🧝</Box>
          <Box className="go" sx={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 1, px: 3, height: 52, borderRadius: 999, background: colors.goldSoft, color: colors.night, fontFamily: fonts.ui, fontWeight: 800, transition: 'transform .3s' }}>Play live <ArrowRight size={18} /></Box>
        </ButtonBase>
      </motion.div>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2, minmax(0,1fr))', lg: 'repeat(3, minmax(0,1fr))' }, gap: 2.5 }}>
        {games.map((g, i) => (
          <motion.div key={g.to} {...rise(0.05 + i * 0.06)}>
            <ButtonBase
              component={RouterLink}
              to={g.to}
              sx={{
                position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'stretch', textAlign: 'left', width: '100%', height: '100%', overflow: 'hidden', borderRadius: '24px',
                background: `linear-gradient(160deg, ${g.from} 0%, ${g.to2} 70%)`, border: '1px solid rgba(255,255,255,.1)', boxShadow: '0 24px 50px -28px rgba(0,0,0,.9)',
                transition: 'transform .35s cubic-bezier(.22,1,.36,1), box-shadow .35s', '&:hover': { transform: 'translateY(-6px)', boxShadow: `0 30px 60px -24px ${g.from}AA` },
                '&:hover .go': { transform: 'translateX(4px)' }, '&:hover .icon': { transform: 'rotate(-8deg) scale(1.08)' },
              }}
            >
              <Box aria-hidden sx={{ position: 'absolute', right: -30, top: -30, width: 180, height: 180, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,.16), transparent 70%)' }} />
              <Box sx={{ p: 3, flex: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box className="icon" sx={{ width: 56, height: 56, borderRadius: '18px', display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,.14)', border: '1px solid rgba(255,255,255,.2)', transition: 'transform .35s cubic-bezier(.22,1,.36,1)' }}>
                    <g.icon size={28} color="#fff" strokeWidth={1.75} />
                  </Box>
                  {g.status && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, px: 1.25, py: 0.5, borderRadius: 999, fontFamily: fonts.ui, fontSize: 11.5, fontWeight: 700, color: g.status.ready ? colors.night : 'rgba(255,255,255,.85)', background: g.status.ready ? colors.goldSoft : 'rgba(0,0,0,.25)' }}>
                      {g.status.ready && <Box sx={{ width: 6, height: 6, borderRadius: '50%', background: colors.ruby }} className="ls-glow" />}
                      {g.status.text}
                    </Box>
                  )}
                </Box>
                <Typography sx={{ mt: 2.5, fontFamily: fonts.display, fontWeight: 700, fontSize: 28, lineHeight: 1.1, color: '#fff' }}>{g.title}</Typography>
                <Typography sx={{ mt: 1, fontSize: 14.5, color: 'rgba(255,255,255,.8)' }}>{g.blurb}</Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 3, py: 1.75, background: 'rgba(0,0,0,.2)', borderTop: '1px solid rgba(255,255,255,.08)' }}>
                <Typography sx={{ fontFamily: fonts.ui, fontSize: 12.5, fontWeight: 600, color: colors.goldSoft }}>{g.reward}</Typography>
                <Box className="go" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontFamily: fonts.ui, fontWeight: 700, fontSize: 13.5, color: '#fff', transition: 'transform .3s' }}>Play <ArrowRight size={16} /></Box>
              </Box>
            </ButtonBase>
          </motion.div>
        ))}
      </Box>
    </FeaturePage>
  );
}
