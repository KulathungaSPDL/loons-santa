import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, Typography } from '@mui/material';
import { animate, motion, useMotionValue } from 'framer-motion';
import { Gift } from 'lucide-react';
import { WHEEL_PRIZES, type WheelResult, type WheelState } from '@loons-santa/shared';
import { FeaturePage, surface } from '@/components/common/FeaturePage';
import { Confetti } from '@/components/animations/Confetti';
import { api } from '@/services/api';
import { useAudio } from '@/context/AudioProvider';
import { useCelebrate, useErrorToast } from '@/hooks/useCelebrate';
import { colors, fonts } from '@/theme/tokens';

const SEG = 360 / WHEEL_PRIZES.length;
const FILLS = ['#B93643', '#F2E6CC', '#21524A', '#D8AE61', '#8E2532', '#173C37', '#E9EFF7', '#C46A2D'];
const INK = ['#fff', '#8E2532', '#fff', '#101B35', '#fff', '#D8AE61', '#173C37', '#fff'];

function slice(i: number, r = 190) {
  const a0 = ((i * SEG - 90) * Math.PI) / 180;
  const a1 = (((i + 1) * SEG - 90) * Math.PI) / 180;
  return `M0 0 L${r * Math.cos(a0)} ${r * Math.sin(a0)} A${r} ${r} 0 0 1 ${r * Math.cos(a1)} ${r * Math.sin(a1)} Z`;
}

export default function WheelGame() {
  const queryClient = useQueryClient();
  const celebrate = useCelebrate();
  const showError = useErrorToast();
  const { play } = useAudio();
  const { data } = useQuery({ queryKey: ['wheel'], queryFn: async () => (await api.get<WheelState>('/games/wheel')).data });
  const rotation = useMotionValue(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<WheelResult | null>(null);

  async function spin() {
    setSpinning(true);
    play('click');
    try {
      const { data: r } = await api.post<WheelResult>('/games/wheel/spin');
      // Land the middle of the winning segment under the pointer at the top.
      const target = 360 * 7 - (r.segment * SEG + SEG / 2) + (Math.random() - 0.5) * SEG * 0.6;
      await animate(rotation, target, { duration: 5.2, ease: [0.12, 0.75, 0.15, 1] });
      setResult(r);
      celebrate(r.points, "Santa's Wheel");
      queryClient.invalidateQueries({ queryKey: ['wheel'] });
    } catch (err) {
      showError(err);
    } finally {
      setSpinning(false);
    }
  }

  const done = !!result || data?.spunToday;

  return (
    <FeaturePage overline="Game Arcade" title="Santa's Wheel" description="One free spin a day. Santa’s elves choose the prize; you just pull the lever." tint="#B93643" back={{ to: '/village/games', label: 'Arcade' }} maxWidth={960}>
      {result && <Confetti key="win" origin={{ x: 50, y: 50 }} />}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1.1fr) minmax(0,.9fr)' }, gap: 4, alignItems: 'center' }}>
        <Box sx={{ position: 'relative', maxWidth: 440, width: '100%', mx: 'auto' }}>
          {/* pointer */}
          <Box aria-hidden sx={{ position: 'absolute', zIndex: 2, top: -6, left: '50%', transform: 'translateX(-50%)', width: 0, height: 0, borderLeft: '16px solid transparent', borderRight: '16px solid transparent', borderTop: `30px solid ${colors.goldSoft}`, filter: 'drop-shadow(0 4px 6px rgba(0,0,0,.5))' }} />
          <svg viewBox="-210 -210 420 420" width="100%" role="img" aria-label="Prize wheel">
            <defs>
              <radialGradient id="wh-rim" cx=".5" cy=".5" r=".5"><stop offset=".9" stopColor="#B88E44" /><stop offset="1" stopColor="#F3DDAA" /></radialGradient>
              <radialGradient id="wh-hub" cx=".4" cy=".35" r=".7"><stop offset="0" stopColor="#FFF3D6" /><stop offset="1" stopColor="#B88E44" /></radialGradient>
            </defs>
            <circle r="206" fill="url(#wh-rim)" />
            {Array.from({ length: 24 }, (_, i) => {
              const a = (i * 15 * Math.PI) / 180;
              return <circle key={i} cx={198 * Math.cos(a)} cy={198 * Math.sin(a)} r="4" fill="#FFF8E1" className="ls-twinkle" style={{ animationDelay: `${(i % 4) * 0.4}s` }} />;
            })}
            <motion.g style={{ rotate: rotation }}>
              {WHEEL_PRIZES.map((p, i) => (
                <g key={i}>
                  <path d={slice(i)} fill={FILLS[i]} stroke="#101B35" strokeOpacity=".25" strokeWidth="2" />
                  <g transform={`rotate(${i * SEG + SEG / 2}) translate(0 -128)`}>
                    <text textAnchor="middle" fontFamily={fonts.ui} fontWeight={800} fontSize="34" fill={INK[i]}>{p}</text>
                    <text y="22" textAnchor="middle" fontFamily={fonts.ui} fontWeight={700} fontSize="11" letterSpacing="2" fill={INK[i]} opacity=".75">POINTS</text>
                  </g>
                </g>
              ))}
            </motion.g>
            <circle r="42" fill="url(#wh-hub)" stroke="#FFF3D6" strokeWidth="3" />
            <path d="M0-22l6.5 13.2 14.5 2.1-10.5 10.2 2.5 14.5L0 11.2l-13 6.8 2.5-14.5L-21-6.7l14.5-2.1z" fill="#B93643" />
          </svg>
        </Box>

        <Box sx={{ ...surface, p: { xs: 3, md: 4 }, textAlign: 'center' }}>
          {result ? (
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 14 }}>
              <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.24em', color: colors.gold }}>YOU WON</Typography>
              <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 72, lineHeight: 1, color: colors.white }}>+{result.points}</Typography>
              <Typography sx={{ color: 'text.secondary', mt: 1 }}>Santa points are in your stocking. Come back tomorrow for another spin!</Typography>
            </motion.div>
          ) : done ? (
            <>
              <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 30, color: colors.white }}>You’ve spun today</Typography>
              <Typography sx={{ color: 'text.secondary', mt: 1 }}>{data?.lastPrize ? `Today’s prize: ${data.lastPrize} points.` : ''} The wheel resets at midnight.</Typography>
            </>
          ) : (
            <>
              <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 30, color: colors.white }}>Feeling lucky?</Typography>
              <Typography sx={{ color: 'text.secondary', mt: 1, mb: 3 }}>Prizes from 10 to 100 Santa points. The big one is rare!</Typography>
              <Button variant="gold" size="large" disabled={spinning || !data} onClick={spin} startIcon={<Gift size={20} />} sx={{ minHeight: 56, px: 5, fontSize: 17 }}>
                {spinning ? 'Spinning…' : 'Spin the wheel'}
              </Button>
            </>
          )}
        </Box>
      </Box>
    </FeaturePage>
  );
}
