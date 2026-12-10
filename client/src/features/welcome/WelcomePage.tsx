import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Box, Button, ButtonBase, Typography } from '@mui/material';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { ArrowRight, Award, Gamepad2, Gift, LogIn, Mail, MessageSquareHeart, Sparkles, TreePine, type LucideIcon } from 'lucide-react';
import { useWebGLSupport } from '@/hooks/useWebGL';
import { useCountdown } from '@/hooks/useCountdown';
import { useMe } from '@/hooks/useMe';
import { WelcomeScene } from './WelcomeScene';
import { useVideoWallpaper, VideoWallpaper } from './VideoWallpaper';
import { GiantTree } from './GiantTree';
import { Snowfall } from '@/components/animations/Snowfall';
import { Logo } from '@/components/common/Logo';
import { SoundControls } from '@/components/common/SoundControls';
import { LoadingVeil } from '@/components/common/LoadingVeil';
import { PersonAvatar } from '@/components/common/PersonPicker';
import { Elf, Penguin, Snowman } from '@/components/characters/Characters';
import { useAudio } from '@/context/AudioProvider';
import { colors, fonts } from '@/theme/tokens';

const WelcomeCanvas = lazy(() => import('./three/WelcomeCanvas'));

let hasLoadedOnce = false;
const ease = [0.22, 1, 0.36, 1] as const;

const FEATURES: { label: string; to: string; icon: LucideIcon }[] = [
  { label: 'Secret Santa', to: '/village/santa-room', icon: Mail },
  { label: 'Christmas Games', to: '/village/games', icon: Gamepad2 },
  { label: 'Wish Wall', to: '/village/wish-wall', icon: MessageSquareHeart },
  { label: 'Magic Tree', to: '/village/christmas-tree', icon: TreePine },
  { label: 'Awards', to: '/village/awards', icon: Award },
  { label: 'Gift Shop', to: '/village/gift-shop', icon: Gift },
];

/** Glass recipe used for every floating element on this page. */
const glass = { background: 'rgba(10,18,40,.46)', border: '1px solid rgba(245,235,214,.12)', backdropFilter: 'blur(14px) saturate(140%)', WebkitBackdropFilter: 'blur(14px) saturate(140%)' } as const;

export default function WelcomePage() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { play } = useAudio();
  const me = useMe();
  const [loading, setLoading] = useState(!hasLoadedOnce);
  const [entering, setEntering] = useState(false);
  const webgl = useWebGLSupport();
  const use3D = webgl && !reduced;
  const video = useVideoWallpaper(); // a video file in /public/media takes over the background

  useEffect(() => {
    if (!loading) return;
    const min = new Promise((r) => setTimeout(r, 1300));
    Promise.all([document.fonts?.ready, min]).then(() => {
      hasLoadedOnce = true;
      setLoading(false);
    });
  }, [loading]);

  // Pointer parallax shared by the 3D camera and the illustrated fallback.
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const mx = useSpring(rawX, { stiffness: 50, damping: 18 });
  const my = useSpring(rawY, { stiffness: 50, damping: 18 });
  const treeX = useTransform(mx, (v) => v * -44);
  const fgX = useTransform(mx, (v) => v * -70);
  const onPointerMove = (e: React.PointerEvent) => {
    if (reduced || e.pointerType !== 'mouse') return;
    rawX.set((e.clientX / window.innerWidth) * 2 - 1);
    rawY.set((e.clientY / window.innerHeight) * 2 - 1);
  };

  const go = (to: string) => {
    if (entering) return;
    play('enter');
    setEntering(true);
    window.setTimeout(() => navigate(to, { state: { fromWelcome: true } }), reduced ? 250 : 1150);
  };

  const show = !loading;

  return (
    <Box component="main" onPointerMove={onPointerMove} sx={{ position: 'relative', height: '100svh', minHeight: 520, overflow: 'hidden', background: colors.nightDeep }}>
      <AnimatePresence>{loading && <LoadingVeil key="veil" />}</AnimatePresence>

      {/* ——— World ——— */}
      <motion.div
        style={{ position: 'absolute', inset: 0, transformOrigin: '65% 60%' }}
        animate={entering && !reduced ? { scale: 1.6, filter: 'blur(4px)' } : { scale: show ? 1 : 1.06, filter: 'blur(0px)' }}
        transition={{ duration: entering ? 1.2 : 2.4, ease }}
      >
        {video ? (
          <VideoWallpaper src={video} />
        ) : video === undefined ? null : use3D ? (
          <Suspense fallback={<WelcomeScene mx={mx} my={my} />}>
            <WelcomeCanvas mx={mx} my={my} />
          </Suspense>
        ) : (
          <>
            <WelcomeScene mx={mx} my={my} />
            <motion.div style={{ x: treeX }} initial={{ opacity: 0, y: 40 }} animate={show ? { opacity: 1, y: 0 } : {}} transition={{ duration: 1.4, delay: 0.3, ease }}>
              <Box sx={{ position: 'absolute', bottom: '5svh', right: { xs: '50%', md: '9vw' }, transform: { xs: 'translateX(50%)', md: 'none' }, height: { xs: '34svh', sm: '50svh', md: '74svh' }, aspectRatio: '600 / 860' }}>
                <GiantTree />
              </Box>
            </motion.div>
            <motion.div style={{ x: fgX, position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              <Box sx={{ position: 'absolute', bottom: '2svh', right: '4vw', width: { xs: 64, md: 100 } }}><Snowman size={999} width="100%" /></Box>
              <Box sx={{ position: 'absolute', bottom: '2.5svh', right: '35vw', display: { xs: 'none', md: 'block' }, width: 88 }}><Elf size={999} width="100%" /></Box>
              <Box sx={{ position: 'absolute', bottom: '2svh', left: '2vw', width: { xs: 54, md: 78 } }}><Penguin size={999} width="100%" /></Box>
            </motion.div>
          </>
        )}
      </motion.div>

      <Snowfall density={use3D ? 0.3 : 1} zIndex={4} burst={entering} />

      {/* Scrims: a soft column of shade for the copy + a floor for the bottom bar. Scene stays visible. */}
      <Box aria-hidden sx={{ position: 'absolute', inset: 0, zIndex: 5, pointerEvents: 'none', background: { xs: 'linear-gradient(180deg, rgba(4,9,24,.7) 0%, rgba(4,9,24,.25) 50%, rgba(4,9,24,.55) 100%)', md: 'radial-gradient(70% 90% at 0% 50%, rgba(4,9,24,.78) 0%, rgba(4,9,24,.35) 45%, rgba(4,9,24,0) 70%)' } }} />
      <Box aria-hidden sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '28%', zIndex: 5, pointerEvents: 'none', background: 'linear-gradient(0deg, rgba(4,9,24,.75), rgba(4,9,24,0))' }} />

      {/* ——— Layout: header / hero / bottom bar (flex, so nothing overlaps at any height) ——— */}
      <Box sx={{ position: 'relative', zIndex: 10, height: '100%', display: 'flex', flexDirection: 'column', px: { xs: 2.5, md: 6 }, py: 'clamp(14px, 3svh, 32px)' }}>
        <Box component="header" sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Reveal show={show} delay={0.15} y={-10}><Logo size="sm" showTagline /></Reveal>
          <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 1 }}>
            <Reveal show={show} delay={0.25} y={-10}><Box sx={{ display: { xs: 'none', sm: 'block' } }}><SoundControls /></Box></Reveal>
            <Reveal show={show} delay={0.3} y={-10}>
              {me ? (
                <ButtonBase onClick={() => go('/village/profile')} sx={{ ...glass, display: 'flex', alignItems: 'center', gap: 1, pl: 0.5, pr: 1.75, height: 42, borderRadius: 999, '&:hover': { borderColor: 'rgba(216,174,97,.45)' } }}>
                  <PersonAvatar person={me} size={30} />
                  <Typography sx={{ fontFamily: fonts.ui, fontWeight: 600, fontSize: 13.5, color: colors.white }}>Hi, {me.name.split(' ')[0]}</Typography>
                </ButtonBase>
              ) : (
                <Button component={RouterLink} to="/login" variant="ghost" size="small" startIcon={<LogIn size={16} />} sx={{ minHeight: 42, ...glass }}>Sign in</Button>
              )}
            </Reveal>
          </Box>
        </Box>

        {/* Hero copy, vertically centred in the remaining space */}
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: { xs: 'center', md: 'flex-start' }, textAlign: { xs: 'center', md: 'left' }, maxWidth: { md: 600 } }}>
          <Reveal show={show} delay={0.45}>
            <Box sx={{ ...glass, display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.6, borderRadius: 999, borderColor: 'rgba(216,174,97,.35)' }}>
              <Box className="ls-glow" sx={{ width: 6, height: 6, borderRadius: '50%', background: colors.gold, boxShadow: `0 0 10px ${colors.gold}` }} />
              <Typography sx={{ fontFamily: fonts.ui, fontSize: 'clamp(10px, 1.4svh, 11.5px)', fontWeight: 600, letterSpacing: '.22em', color: colors.goldSoft }}>LOONS LAB · CHRISTMAS {new Date().getFullYear()}</Typography>
            </Box>
          </Reveal>

          <Reveal show={show} delay={0.6}>
            <Typography component="h1" sx={{ mt: 'clamp(10px, 2.2svh, 22px)', fontFamily: fonts.display, fontWeight: 700, lineHeight: 0.98, letterSpacing: '-0.015em', color: colors.white, fontSize: { xs: 'clamp(2.5rem, 11vw, 3.4rem)', md: 'clamp(2.8rem, min(5vw, 9svh), 5.4rem)' }, textShadow: '0 6px 50px rgba(0,0,0,.55)' }}>
              Loons Christmas
              <Box component="span" sx={{ display: 'block', fontStyle: 'italic', background: `linear-gradient(100deg, ${colors.goldSoft} 0%, ${colors.gold} 40%, #FFF1CC 55%, ${colors.gold} 70%)`, backgroundSize: '200% 100%', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', animation: 'ls-shimmer 10s linear infinite', pb: '0.06em' }}>
                Wonderland
              </Box>
            </Typography>
          </Reveal>

          <Reveal show={show} delay={0.75}>
            <Typography sx={{ mt: 'clamp(8px, 1.8svh, 18px)', maxWidth: 470, fontSize: 'clamp(15px, 2.2svh, 18px)', lineHeight: 1.6, color: 'rgba(245,235,214,.84)' }}>
              The village is lit, Santa is in the sky and the elves have hidden surprises everywhere. Step inside and make some Christmas magic with the team.
            </Typography>
          </Reveal>

          <Reveal show={show} delay={0.9}>
            <Box sx={{ mt: 'clamp(14px, 3.4svh, 34px)', display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', justifyContent: { xs: 'center', md: 'flex-start' } }}>
              <Button
                variant="gold" size="large" disabled={!show} onClick={() => go('/village')} onMouseEnter={() => play('hover')}
                startIcon={<Sparkles size={18} />} endIcon={<ArrowRight size={18} />}
                sx={{
                  minHeight: 'clamp(48px, 7svh, 56px)', px: 3.5, fontSize: 15.5, position: 'relative', overflow: 'hidden',
                  '&::after': { content: '""', position: 'absolute', inset: 0, background: 'linear-gradient(110deg, transparent 30%, rgba(255,255,255,.5) 50%, transparent 70%)', backgroundSize: '200% 100%', backgroundPosition: '200% 0', transition: 'background-position .9s cubic-bezier(.22,1,.36,1)' },
                  '&:hover::after': { backgroundPosition: '-50% 0' },
                  '& .MuiButton-endIcon': { transition: 'transform .3s' }, '&:hover .MuiButton-endIcon': { transform: 'translateX(4px)' },
                  '&.Mui-disabled': { color: colors.night, opacity: 0.6 },
                }}
              >
                Enter the village
              </Button>
              <ButtonBase onClick={() => go('/village/games')} sx={{ gap: 0.75, px: 1, height: 44, borderRadius: 2, fontFamily: fonts.ui, fontWeight: 600, fontSize: 14.5, color: 'rgba(245,235,214,.86)', '&:hover': { color: colors.white }, '&:hover svg': { transform: 'translateX(3px)' }, '& svg': { transition: 'transform .3s' } }}>
                Play today’s games <ArrowRight size={16} />
              </ButtonBase>
            </Box>
          </Reveal>

          <Reveal show={show} delay={1.05}>
            <CountdownStrip />
          </Reveal>
        </Box>

        {/* Bottom bar: what's inside the village */}
        <Reveal show={show} delay={1.2}>
          <Box component="nav" aria-label="Village highlights" sx={{ display: 'flex', gap: 1, overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' }, justifyContent: { md: 'flex-start' }, mx: { xs: -2.5, md: 0 }, px: { xs: 2.5, md: 0 } }}>
            {FEATURES.map((f) => (
              <ButtonBase key={f.to} onClick={() => go(f.to)} onMouseEnter={() => play('hover')}
                sx={{ ...glass, flexShrink: 0, gap: 1, px: 1.75, height: 40, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 600, fontSize: 13, color: 'rgba(245,235,214,.88)', transition: 'all .25s cubic-bezier(.22,1,.36,1)', '&:hover': { color: colors.white, borderColor: 'rgba(216,174,97,.5)', transform: 'translateY(-2px)', background: 'rgba(216,174,97,.12)' } }}>
                <f.icon size={16} color={colors.gold} strokeWidth={1.9} />
                {f.label}
              </ButtonBase>
            ))}
          </Box>
        </Reveal>
      </Box>

      {/* Enter transition: warm bloom then cut to the village */}
      <AnimatePresence>
        {entering && (
          <motion.div key="bloom" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0.2 : 1, ease: 'easeIn', delay: reduced ? 0 : 0.15 }}
            style={{ position: 'absolute', inset: 0, zIndex: 50, background: 'radial-gradient(circle at 65% 60%, #FFF8E6 0%, #F5EBD6 35%, #E9D7B0 70%, #D8AE61 100%)' }} />
        )}
      </AnimatePresence>
    </Box>
  );
}

/** Compact, single-line countdown: reads as a detail, not a second hero. */
function CountdownStrip() {
  const { days, hours, minutes, seconds, isChristmas } = useCountdown();
  const pad = (n: number) => String(n).padStart(2, '0');
  if (isChristmas) return <Typography sx={{ mt: 3, fontFamily: fonts.display, fontStyle: 'italic', fontSize: 24, color: colors.goldSoft }}>Merry Christmas, Loons! 🎄</Typography>;
  return (
    <Box role="timer" aria-label={`${days} days, ${hours} hours, ${minutes} minutes until Christmas`}
      sx={{ ...glass, mt: 'clamp(14px, 3.4svh, 34px)', display: 'inline-flex', alignItems: 'center', gap: { xs: 1.25, sm: 2 }, pl: 2, pr: 2.25, py: 'clamp(6px, 1.2svh, 10px)', borderRadius: '16px' }}>
      <Typography sx={{ fontFamily: fonts.display, fontStyle: 'italic', fontSize: 15, color: 'rgba(245,235,214,.75)', display: { xs: 'none', sm: 'block' } }}>Christmas in</Typography>
      <Box aria-hidden sx={{ width: '1px', alignSelf: 'stretch', background: 'rgba(245,235,214,.14)', display: { xs: 'none', sm: 'block' } }} />
      {[[days, 'days'], [pad(hours), 'hrs'], [pad(minutes), 'min'], [pad(seconds), 'sec']].map(([v, l]) => (
        <Box key={l as string} sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5 }}>
          <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 'clamp(17px, 2.8svh, 22px)', color: colors.white, fontVariantNumeric: 'tabular-nums' }}>{v}</Typography>
          <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, fontWeight: 600, letterSpacing: '.08em', color: colors.gold }}>{l}</Typography>
        </Box>
      ))}
    </Box>
  );
}

function Reveal({ show, delay, y = 22, children }: { show: boolean; delay: number; y?: number; children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y }} animate={show ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.9, delay, ease }}>
      {children}
    </motion.div>
  );
}
