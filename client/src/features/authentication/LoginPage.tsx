import { useState, type FormEvent, type PointerEvent } from 'react';
import { Navigate, useNavigate, useSearchParams, Link as RouterLink } from 'react-router-dom';
import { Alert, Avatar, Box, Button, ButtonBase, CircularProgress, IconButton, InputAdornment, TextField, Typography } from '@mui/material';
import { AnimatePresence, motion, useAnimationControls, useMotionValue, useSpring } from 'framer-motion';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { LoginSchema } from '@loons-santa/shared';
import { Logo } from '@/components/common/Logo';
import { Countdown } from '@/components/common/Countdown';
import { Snowfall } from '@/components/animations/Snowfall';
import { Elf } from '@/components/characters/Characters';
import { WelcomeScene } from '@/features/welcome/WelcomeScene';
import { errorMessage } from '@/services/api';
import { initials } from '@/hooks/useMe';
import { colors, fonts } from '@/theme/tokens';
import { useAuth } from './AuthProvider';

const EASE = [0.22, 1, 0.36, 1] as const;
const DEMO_PASSWORD = 'LoonsSanta2026!';
const DEMO_ACCOUNTS = [
  { email: 'explorer@loons.test', name: 'Loons Explorer', role: 'Employee', color: '#3B5BA5' },
  { email: 'elf@loons.test', name: 'Jingle Perera', role: 'Moderator', color: '#21524A' },
  { email: 'admin@loons.test', name: 'Holly Berry', role: 'Admin', color: '#D8AE61' },
  { email: 'santa@loons.test', name: 'Nick Claus', role: 'Super Admin', color: '#B93643' },
];

/** Only allow in-app redirects (blocks `?next=https://evil.example`). */
function safeNext(raw: string | null) {
  return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/village';
}

export default function LoginPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const shake = useAnimationControls();

  // Gentle mouse parallax for the scene, same feel as the welcome screen.
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const mx = useSpring(rawX, { stiffness: 50, damping: 18 });
  const my = useSpring(rawY, { stiffness: 50, damping: 18 });
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    rawX.set((e.clientX - r.left) / r.width - 0.5);
    rawY.set((e.clientY - r.top) / r.height - 0.5);
  };

  if (status === 'authenticated' && !submitting) return <Navigate to={next} replace />;

  async function signIn(input: { email: string; password: string }) {
    setError(null);
    const parsed = LoginSchema.safeParse(input);
    if (!parsed.success) {
      const errs: typeof fieldErrors = {};
      for (const issue of parsed.error.issues) errs[issue.path[0] as 'email' | 'password'] ??= issue.message;
      setFieldErrors(errs);
      shake.start({ x: [0, -10, 10, -6, 6, 0], transition: { duration: 0.45 } });
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      await login(parsed.data);
      navigate(next, { replace: true, state: next === '/village' ? { fromWelcome: true } : undefined });
    } catch (err) {
      setError(errorMessage(err, 'Sign-in failed. Please try again.'));
      setSubmitting(false);
      shake.start({ x: [0, -10, 10, -6, 6, 0], transition: { duration: 0.45 } });
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    signIn({ email, password });
  };

  return (
    <Box
      component="main"
      sx={{ minHeight: '100svh', display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.35fr) minmax(480px, .65fr)' }, background: colors.nightDeep }}
    >
      {/* ——— Scene ——— */}
      <Box
        onPointerMove={onPointerMove}
        sx={{ position: 'relative', overflow: 'hidden', height: { xs: 320, sm: 380, lg: '100svh' } }}
      >
        <WelcomeScene mx={mx} my={my} align="xMax" />
        <Snowfall density={0.5} zIndex={1} />
        {/* Vignettes: readable text on the left, seamless blend into the form panel */}
        <Box aria-hidden sx={{ position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none', background: { xs: `linear-gradient(180deg, rgba(10,18,38,.55) 0%, transparent 35%, transparent 60%, ${colors.nightDeep} 100%)`, lg: `linear-gradient(90deg, rgba(6,12,30,.8) 0%, rgba(6,12,30,.4) 36%, transparent 58%, transparent 86%, rgba(10,18,38,.7) 97%, ${colors.nightDeep} 100%)` } }} />

        <Button component={RouterLink} to="/welcome" variant="ghost" size="small" startIcon={<ArrowLeft size={16} />} sx={{ position: 'absolute', top: { xs: 16, lg: 28 }, left: { xs: 16, lg: 32 }, zIndex: 4, minHeight: 38 }}>
          Welcome
        </Button>

        {/* Hero copy (desktop) */}
        <Box sx={{ display: { xs: 'none', lg: 'block' }, position: 'absolute', zIndex: 3, left: 64, top: '15%', maxWidth: 560 }}>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 0.1 }}>
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.6, borderRadius: 999, border: '1px solid rgba(216,174,97,.35)', background: 'rgba(16,27,53,.45)', backdropFilter: 'blur(10px)' }}>
              <Box sx={{ width: 6, height: 6, borderRadius: '50%', background: colors.gold, boxShadow: `0 0 10px ${colors.gold}` }} className="ls-glow" />
              <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, fontWeight: 600, letterSpacing: '.24em', color: colors.goldSoft }}>LOONS LAB · CHRISTMAS {new Date().getFullYear()}</Typography>
            </Box>
            <Typography component="h1" sx={{ mt: 3, fontFamily: fonts.display, fontWeight: 700, fontSize: 'clamp(3rem, 4.6vw, 4.6rem)', lineHeight: 1, color: colors.white, letterSpacing: '-0.01em', textShadow: '0 4px 40px rgba(0,0,0,.45)' }}>
              Where Loons meets
              <Box component="span" sx={{ display: 'block', fontStyle: 'italic', background: `linear-gradient(100deg, ${colors.goldSoft} 0%, ${colors.gold} 45%, #F7E3B5 60%, ${colors.gold} 75%)`, backgroundSize: '200% 100%', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', animation: 'ls-shimmer 9s linear infinite' }}>
                Christmas magic
              </Box>
            </Typography>
            <Typography sx={{ mt: 2.5, fontSize: 18, lineHeight: 1.6, color: 'rgba(245,235,214,.82)', maxWidth: 440 }}>
              Secret letters, games, wishes and a tree we decorate together. Your village is waiting.
            </Typography>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 0.35 }}>
            <Box sx={{ mt: 4.5, display: 'inline-flex', flexDirection: 'column', gap: 1, px: 3, py: 2, borderRadius: '20px', background: 'rgba(10,18,38,.5)', border: '1px solid rgba(216,174,97,.18)', backdropFilter: 'blur(14px)' }}>
              <Typography sx={{ fontFamily: fonts.ui, fontSize: 10.5, letterSpacing: '.24em', color: 'rgba(245,235,214,.6)' }}>CHRISTMAS IN</Typography>
              <Countdown />
            </Box>
          </motion.div>
        </Box>

        {/* Mobile brand */}
        <Box sx={{ display: { xs: 'flex', lg: 'none' }, position: 'absolute', zIndex: 3, inset: 0, alignItems: 'center', justifyContent: 'center', pb: 6 }}>
          <Box sx={{ px: 3, py: 2, borderRadius: '20px', background: 'radial-gradient(closest-side, rgba(6,12,30,.7), rgba(6,12,30,0))' }}>
            <Logo size="md" showTagline />
          </Box>
        </Box>

        <Box aria-hidden sx={{ display: { xs: 'none', lg: 'block' }, position: 'absolute', zIndex: 3, bottom: '6%', left: '46%', width: 92, filter: 'drop-shadow(0 16px 24px rgba(0,0,0,.45))' }}>
          <Elf size={999} width="100%" />
        </Box>
      </Box>

      {/* ——— Form panel ——— */}
      <Box
        sx={{
          position: 'relative', zIndex: 5, display: 'flex', flexDirection: 'column', justifyContent: 'center',
          px: { xs: 3, sm: 6, lg: 7 }, py: { xs: 5, lg: 6 }, mt: { xs: -4, lg: 0 },
          borderRadius: { xs: '28px 28px 0 0', lg: 0 },
          background: `radial-gradient(120% 60% at 50% 0%, rgba(216,174,97,.10) 0%, transparent 60%), linear-gradient(180deg, ${colors.night} 0%, ${colors.nightDeep} 100%)`,
          borderLeft: { lg: '1px solid rgba(216,174,97,.12)' },
          boxShadow: { xs: '0 -20px 50px -10px rgba(0,0,0,.6)', lg: '-30px 0 80px -20px rgba(0,0,0,.7)' },
        }}
      >
        <motion.div animate={shake} style={{ width: '100%', maxWidth: 400, marginInline: 'auto' }}>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.15 }}>
            <Box sx={{ display: { xs: 'none', lg: 'block' }, mb: 6 }}><Logo size="md" showTagline /></Box>

            <Typography component="h2" sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 34, lg: 42 }, lineHeight: 1.05, color: colors.white }}>
              Welcome back
            </Typography>
            <Typography sx={{ mt: 1, mb: 4, color: 'text.secondary', fontSize: 15.5 }}>Sign in with your work email to enter the village.</Typography>

            <AnimatePresence>
              {error && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3, ease: EASE }}>
                  <Alert severity="error" sx={{ mb: 2.5 }}>{error}</Alert>
                </motion.div>
              )}
            </AnimatePresence>

            <form onSubmit={onSubmit} noValidate>
              <TextField
                label="Work email" type="email" autoComplete="username" autoFocus fullWidth
                value={email} onChange={(e) => setEmail(e.target.value)}
                error={!!fieldErrors.email} helperText={fieldErrors.email}
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><Mail size={17} color="rgba(245,235,214,.5)" /></InputAdornment> } }}
                sx={{ mb: 2 }}
              />
              <TextField
                label="Password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" fullWidth
                value={password} onChange={(e) => setPassword(e.target.value)}
                error={!!fieldErrors.password} helperText={fieldErrors.password}
                slotProps={{
                  input: {
                    startAdornment: <InputAdornment position="start"><Lock size={17} color="rgba(245,235,214,.5)" /></InputAdornment>,
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton onClick={() => setShowPassword((s) => !s)} edge="end" aria-label={showPassword ? 'Hide password' : 'Show password'} sx={{ color: 'rgba(245,235,214,.6)' }}>
                          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  },
                }}
              />

              <Button
                type="submit" variant="gold" fullWidth disabled={submitting}
                endIcon={submitting ? undefined : <ArrowRight size={18} />}
                sx={{
                  mt: 3.5, minHeight: 54, fontSize: 16, position: 'relative', overflow: 'hidden',
                  '&::after': { content: '""', position: 'absolute', inset: 0, background: 'linear-gradient(110deg, transparent 30%, rgba(255,255,255,.45) 50%, transparent 70%)', backgroundSize: '200% 100%', backgroundPosition: '200% 0', transition: 'background-position .9s cubic-bezier(.22,1,.36,1)' },
                  '&:hover::after': { backgroundPosition: '-50% 0' },
                  '& .MuiButton-endIcon': { transition: 'transform .3s cubic-bezier(.22,1,.36,1)' },
                  '&:hover .MuiButton-endIcon': { transform: 'translateX(4px)' },
                  '&.Mui-disabled': { color: colors.night, opacity: 0.85 },
                }}
              >
                {submitting ? <><CircularProgress size={18} sx={{ color: colors.night, mr: 1.25 }} />Opening the gates…</> : 'Enter the village'}
              </Button>
            </form>

            {import.meta.env.DEV && (
              <Box sx={{ mt: 5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
                  <Box sx={{ flex: 1, height: '1px', background: 'linear-gradient(90deg, transparent, rgba(216,174,97,.3))' }} />
                  <Typography sx={{ fontFamily: fonts.ui, fontSize: 10.5, fontWeight: 600, letterSpacing: '.22em', color: colors.gold }}>DEMO · ONE-CLICK SIGN-IN</Typography>
                  <Box sx={{ flex: 1, height: '1px', background: 'linear-gradient(90deg, rgba(216,174,97,.3), transparent)' }} />
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                  {DEMO_ACCOUNTS.map((a) => (
                    <ButtonBase
                      key={a.email}
                      disabled={submitting}
                      onClick={() => { setEmail(a.email); setPassword(DEMO_PASSWORD); signIn({ email: a.email, password: DEMO_PASSWORD }); }}
                      sx={{
                        display: 'flex', alignItems: 'center', gap: 1.25, justifyContent: 'flex-start', textAlign: 'left', p: 1.25, borderRadius: '14px',
                        border: '1px solid rgba(245,235,214,.08)', background: 'rgba(245,235,214,.03)', transition: 'background .25s, border-color .25s, transform .25s',
                        '&:hover': { background: 'rgba(216,174,97,.08)', borderColor: 'rgba(216,174,97,.35)', transform: 'translateY(-1px)' },
                        '&:focus-visible': { outline: `2px solid ${colors.goldSoft}`, outlineOffset: 2 },
                      }}
                    >
                      <Avatar sx={{ width: 32, height: 32, bgcolor: a.color, fontSize: 12, fontFamily: fonts.ui, fontWeight: 700, color: a.color === '#D8AE61' ? colors.night : colors.white }}>{initials(a.name)}</Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography noWrap sx={{ fontFamily: fonts.ui, fontWeight: 600, fontSize: 13, color: colors.snow }}>{a.role}</Typography>
                        <Typography noWrap sx={{ fontSize: 11.5, color: 'text.secondary' }}>{a.name}</Typography>
                      </Box>
                    </ButtonBase>
                  ))}
                </Box>
              </Box>
            )}

            <Box sx={{ mt: 5, display: 'flex', alignItems: 'center', gap: 1, color: 'rgba(245,235,214,.45)' }}>
              <Lock size={13} />
              <Typography sx={{ fontSize: 12 }}>Secure sign-in. Your session stays on this device.</Typography>
            </Box>
          </motion.div>
        </motion.div>
      </Box>
    </Box>
  );
}
