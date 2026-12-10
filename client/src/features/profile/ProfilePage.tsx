import { useState, type FormEvent, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, ButtonBase, CircularProgress, Snackbar, TextField, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, CalendarHeart, LogOut, Save, Shield, Sparkles, Star, UsersRound } from 'lucide-react';
import { AVATAR_COLORS, ROLE_LABELS, UpdateProfileSchema, type Me, type UpdateProfileInput } from '@loons-santa/shared';
import { Bauble } from '@/components/common/Bauble';
import { Snowfall } from '@/components/animations/Snowfall';
import { initials, useMe, useUpdateProfile } from '@/hooks/useMe';
import { useAuth } from '@/features/authentication/AuthProvider';
import { errorMessage } from '@/services/api';
import { isLight } from '@/utils/color';
import { colors, fonts } from '@/theme/tokens';
import { ProfileCover } from './ProfileCover';

type Form = Pick<Me, 'name' | 'title' | 'team' | 'bio' | 'avatarColor'>;
type FieldErrors = Partial<Record<keyof Form, string>>;

const EASE = [0.22, 1, 0.36, 1] as const;
const COLOR_NAMES: Record<string, string> = {
  '#B93643': 'Holly red', '#D8AE61': 'Star gold', '#173C37': 'Deep pine', '#21524A': 'Fir green',
  '#3B5BA5': 'Midnight blue', '#7A4E9E': 'Sugar plum', '#C46A2D': 'Gingerbread', '#5FA88A': 'Mint frost',
};

const pick = (me: Me): Form => ({ name: me.name, title: me.title, team: me.team, bio: me.bio, avatarColor: me.avatarColor });
const card = { borderRadius: '24px', background: 'linear-gradient(180deg, rgba(23,35,62,.72), rgba(16,27,53,.6))', border: '1px solid rgba(216,174,97,.14)', backdropFilter: 'blur(14px)', boxShadow: '0 24px 60px -30px rgba(0,0,0,.7)' } as const;
const rise = (delay = 0) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.7, ease: EASE, delay } });

export default function ProfilePage() {
  const me = useMe()!; // RequireAuth guarantees a signed-in user
  const { logout } = useAuth();
  const update = useUpdateProfile();
  const [form, setForm] = useState<Form>(() => pick(me));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState(false);

  const dirty = (Object.keys(form) as (keyof Form)[]).some((k) => form[k] !== me[k]);
  const set = (key: keyof Form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const reset = () => { setForm(pick(me)); setErrors({}); update.reset(); };

  async function onSubmit(e?: FormEvent) {
    e?.preventDefault();
    const parsed = UpdateProfileSchema.safeParse(form);
    if (!parsed.success) {
      const errs: FieldErrors = {};
      for (const i of parsed.error.issues) errs[i.path[0] as keyof Form] ??= i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    const changes = Object.fromEntries(Object.entries(parsed.data).filter(([k, v]) => v !== me[k as keyof Form])) as UpdateProfileInput;
    const updated = await update.mutateAsync(changes).catch(() => null);
    if (updated) {
      setForm(pick(updated));
      setSaved(true);
    }
  }

  const memberSince = new Date(me.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const subtitle = [form.title, form.team].filter(Boolean).join(' · ');
  const onTint = isLight(form.avatarColor) ? colors.night : colors.white;

  return (
    <Box component="main" sx={{ position: 'relative', minHeight: '100svh', overflow: 'hidden', background: `radial-gradient(60% 40% at 50% 0%, ${form.avatarColor}22 0%, transparent 70%), linear-gradient(180deg, ${colors.nightDeep} 0%, ${colors.night} 45%, #0F1F33 100%)`, transition: 'background .6s' }}>
      <Snowfall density={0.3} zIndex={0} />
      <Box sx={{ position: 'relative', zIndex: 1, maxWidth: 1160, mx: 'auto', px: { xs: 2, md: 4 }, pt: { xs: 10, md: 13 }, pb: { xs: 22, md: 16 } }}>
        <motion.div {...rise()}>
          <Button component={RouterLink} to="/village" variant="ghost" size="small" startIcon={<ArrowLeft size={16} />} sx={{ mb: 2.5, minHeight: 38 }}>Village</Button>
          <ProfileCover tint={form.avatarColor} />
        </motion.div>

        {/* Identity row: bauble avatar overlapping the cover */}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { xs: 'center', md: 'flex-end' }, gap: { xs: 1.5, md: 3.5 }, mt: { xs: '-78px', md: '-96px' }, px: { md: 5 }, textAlign: { xs: 'center', md: 'left' } }}>
          <motion.div initial={{ opacity: 0, y: -30, rotate: -8 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 11, delay: 0.25 }} style={{ position: 'relative', zIndex: 2 }}>
            {/* Hangs on a gold thread from the top of the cover; thread + bauble swing together. */}
            <Box className="ls-sway" sx={{ position: 'relative', animationDuration: '6s' }}>
              <Box aria-hidden sx={{ position: 'absolute', left: '50%', bottom: '100%', width: '1.5px', height: { xs: 112, md: 160 }, transform: 'translateX(-50%)', background: 'linear-gradient(180deg, rgba(216,174,97,0), rgba(216,174,97,.85))' }} />
              <Box sx={{ display: { xs: 'none', md: 'block' } }}>
                <Bauble color={form.avatarColor} size={164} glow>
                  <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 58, color: onTint, textShadow: '0 2px 12px rgba(0,0,0,.25)', mt: 0.5 }}>{initials(form.name || me.name)}</Typography>
                </Bauble>
              </Box>
              <Box sx={{ display: { xs: 'block', md: 'none' } }}>
                <Bauble color={form.avatarColor} size={120} glow>
                  <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 42, color: onTint }}>{initials(form.name || me.name)}</Typography>
                </Bauble>
              </Box>
            </Box>
          </motion.div>

          <motion.div {...rise(0.3)} style={{ flex: 1, minWidth: 0, paddingBottom: 8 }}>
            <Typography component="h1" sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 34, md: 46 }, lineHeight: 1.05, color: colors.white }}>{form.name || me.name}</Typography>
            <Typography sx={{ mt: 0.75, color: 'text.secondary', fontSize: 15.5 }}>{subtitle || 'Add your title and team below'}</Typography>
          </motion.div>

          <motion.div {...rise(0.35)} style={{ paddingBottom: 12 }}>
            <Button onClick={() => logout()} variant="ghost" startIcon={<LogOut size={16} />}>Sign out</Button>
          </motion.div>
        </Box>

        {/* Stat tiles — real data only */}
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' }, gap: { xs: 1.25, md: 2 }, mt: { xs: 3, md: 4 } }}>
          <Stat delay={0.4} icon={<Star size={18} />} tint={colors.gold} label="Santa points" value={me.santaPoints.toLocaleString()} />
          <Stat delay={0.45} icon={<Shield size={18} />} tint="#8FB3E8" label="Role" value={ROLE_LABELS[me.role]} />
          <Stat delay={0.5} icon={<UsersRound size={18} />} tint="#7FD1B0" label="Team" value={me.team || '—'} />
          <Stat delay={0.55} icon={<CalendarHeart size={18} />} tint="#F19AA4" label="In the village since" value={memberSince} />
        </Box>

        {/* Editor + preview */}
        <Box component="form" onSubmit={onSubmit} noValidate sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.35fr) minmax(0, 1fr)' }, gap: { xs: 2, md: 3 }, mt: { xs: 2, md: 3 } }}>
          <motion.div {...rise(0.5)}>
            <Box sx={{ ...card, p: { xs: 2.5, md: 4 } }}>
              <SectionTitle overline="Your details" title="Make it yours" />
              {update.isError && <Alert severity="error" sx={{ mb: 2.5 }}>{errorMessage(update.error)}</Alert>}
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                <TextField label="Display name" value={form.name} onChange={(e) => set('name')(e.target.value)} error={!!errors.name} helperText={errors.name} sx={{ gridColumn: { sm: '1 / -1' } }} />
                <TextField label="Job title" value={form.title} onChange={(e) => set('title')(e.target.value)} error={!!errors.title} helperText={errors.title} />
                <TextField label="Team" value={form.team} onChange={(e) => set('team')(e.target.value)} error={!!errors.team} helperText={errors.team} />
                <TextField
                  label="Festive bio" placeholder="My favourite Christmas tradition is…" multiline minRows={4} value={form.bio} onChange={(e) => set('bio')(e.target.value)}
                  error={!!errors.bio} helperText={errors.bio ?? `${form.bio.length} / 280`}
                  sx={{ gridColumn: { sm: '1 / -1' }, '& .MuiFormHelperText-root': { textAlign: 'right' } }}
                />
              </Box>
            </Box>
          </motion.div>

          <Box sx={{ display: 'grid', gap: { xs: 2, md: 3 }, alignContent: 'start' }}>
            <motion.div {...rise(0.55)}>
              <Box sx={{ ...card, p: { xs: 2.5, md: 3.5 } }}>
                <SectionTitle overline="Ornament colour" title={COLOR_NAMES[form.avatarColor] ?? 'Your colour'} />
                <Box role="radiogroup" aria-label="Ornament colour" sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1.5, justifyItems: 'center' }}>
                  {AVATAR_COLORS.map((c) => {
                    const selected = form.avatarColor === c;
                    return (
                      <ButtonBase
                        key={c} role="radio" aria-checked={selected} aria-label={COLOR_NAMES[c] ?? c}
                        onClick={() => set('avatarColor')(c)}
                        sx={{
                          borderRadius: '50%', p: 0.5, transition: 'transform .3s cubic-bezier(.22,1,.36,1)',
                          transform: selected ? 'translateY(-4px) scale(1.06)' : 'none',
                          '&:hover': { transform: 'translateY(-4px)' },
                          '&:focus-visible': { outline: `2px solid ${colors.goldSoft}`, outlineOffset: 2 },
                        }}
                      >
                        <Bauble color={c} size={44} glow={selected}>
                          <AnimatePresence>
                            {selected && (
                              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}>
                                <Sparkles size={16} color={isLight(c) ? colors.night : colors.white} />
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </Bauble>
                      </ButtonBase>
                    );
                  })}
                </Box>
              </Box>
            </motion.div>

            <motion.div {...rise(0.6)}>
              <Box sx={{ ...card, p: { xs: 2.5, md: 3.5 } }}>
                <SectionTitle overline="Preview" title="How others see you" />
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', p: 2, borderRadius: '18px', background: 'rgba(6,12,30,.45)', border: '1px solid rgba(245,235,214,.07)' }}>
                  <Bauble color={form.avatarColor} size={52}>
                    <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: onTint }}>{initials(form.name || me.name)}</Typography>
                  </Bauble>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography noWrap sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 20, color: colors.white }}>{form.name || me.name}</Typography>
                    <Typography noWrap sx={{ fontSize: 13, color: 'text.secondary' }}>{subtitle || 'Loons Lab'}</Typography>
                  </Box>
                </Box>
                <Typography sx={{ mt: 2, fontSize: 14.5, fontStyle: form.bio ? 'italic' : 'normal', color: form.bio ? colors.snow : 'text.secondary', lineHeight: 1.6, wordBreak: 'break-word' }}>
                  {form.bio ? `“${form.bio}”` : 'Add a festive bio so your Secret Santa knows what makes you smile.'}
                </Typography>
                <Typography sx={{ mt: 2, fontSize: 12, color: 'rgba(245,235,214,.45)' }}>{me.email}</Typography>
              </Box>
            </motion.div>
          </Box>
        </Box>
      </Box>

      {/* Floating save bar appears only with unsaved changes */}
      <AnimatePresence>
        {dirty && (
          <motion.div
            initial={{ y: 120, opacity: 0, x: '-50%' }} animate={{ y: 0, opacity: 1, x: '-50%' }} exit={{ y: 120, opacity: 0, x: '-50%' }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            style={{ position: 'fixed', left: '50%', bottom: 0, zIndex: 1200, width: 'min(560px, calc(100vw - 24px))' }}
          >
            <Box sx={{ mb: { xs: '92px', md: '28px' }, display: 'flex', alignItems: 'center', gap: 1.5, pl: 2.5, pr: 1, py: 1, borderRadius: 999, background: 'rgba(16,27,53,.88)', backdropFilter: 'blur(16px)', border: '1px solid rgba(216,174,97,.35)', boxShadow: '0 20px 60px -10px rgba(0,0,0,.8), 0 0 0 1px rgba(0,0,0,.2)' }}>
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', background: colors.gold, boxShadow: `0 0 10px ${colors.gold}` }} className="ls-glow" />
              <Typography sx={{ flex: 1, fontFamily: fonts.ui, fontWeight: 600, fontSize: 14 }}>Unsaved changes</Typography>
              <Button variant="ghost" size="small" onClick={reset} disabled={update.isPending} sx={{ minHeight: 40 }}>Reset</Button>
              <Button variant="gold" size="small" onClick={() => onSubmit()} disabled={update.isPending} startIcon={update.isPending ? <CircularProgress size={14} sx={{ color: colors.night }} /> : <Save size={15} />} sx={{ minHeight: 40 }}>
                Save
              </Button>
            </Box>
          </motion.div>
        )}
      </AnimatePresence>

      <Snackbar open={saved} autoHideDuration={3000} onClose={() => setSaved(false)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} sx={{ bottom: { xs: 96, md: 32 } }}>
        <Alert severity="success" onClose={() => setSaved(false)} icon={<Sparkles size={18} />}>Profile saved. Looking festive!</Alert>
      </Snackbar>
    </Box>
  );
}

function SectionTitle({ overline, title }: { overline: string; title: string }) {
  return (
    <Box sx={{ mb: 2.5 }}>
      <Typography sx={{ fontFamily: fonts.ui, fontSize: 10.5, fontWeight: 600, letterSpacing: '.24em', textTransform: 'uppercase', color: colors.gold }}>{overline}</Typography>
      <Typography sx={{ mt: 0.5, fontFamily: fonts.display, fontWeight: 700, fontSize: 26, lineHeight: 1.15, color: colors.white }}>{title}</Typography>
    </Box>
  );
}

function Stat({ icon, label, value, tint, delay }: { icon: ReactNode; label: string; value: string; tint: string; delay: number }) {
  return (
    <motion.div {...rise(delay)}>
      <Box sx={{ ...card, borderRadius: '20px', p: { xs: 1.75, md: 2.25 }, display: 'flex', alignItems: 'center', gap: 1.5, height: '100%' }}>
        <Box sx={{ width: 40, height: 40, borderRadius: '12px', display: 'grid', placeItems: 'center', flexShrink: 0, color: tint, background: `${tint}1F`, border: `1px solid ${tint}33` }}>{icon}</Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 11.5, color: 'text.secondary', lineHeight: 1.3 }}>{label}</Typography>
          <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: { xs: 14.5, md: 16.5 }, color: colors.white, lineHeight: 1.3, overflowWrap: 'anywhere' }}>{value}</Typography>
        </Box>
      </Box>
    </motion.div>
  );
}
