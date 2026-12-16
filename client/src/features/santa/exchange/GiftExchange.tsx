import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, CircularProgress, InputAdornment, Skeleton, TextField, Typography } from '@mui/material';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CalendarHeart, Copy, Gift, Lock, Mail, MapPin, PenLine, Phone, RotateCcw, Sparkles, Truck, User, Users, Wallet } from 'lucide-react';
import { ParticipantDetailsSchema, type MyExchange, type PersonSummary } from '@loons-santa/shared';
import { surface } from '@/components/common/FeaturePage';
import { PersonAvatar } from '@/components/common/PersonPicker';
import { Bauble } from '@/components/common/Bauble';
import { Confetti } from '@/components/animations/Confetti';
import { api } from '@/services/api';
import { useMe, initials } from '@/hooks/useMe';
import { useAudio } from '@/context/AudioProvider';
import { useToast } from '@/context/ToastProvider';
import { useErrorToast } from '@/hooks/useCelebrate';
import { useCountdown } from '@/hooks/useCountdown';
import { isLight } from '@/utils/color';
import { colors, fonts } from '@/theme/tokens';
import { GiftBox } from './GiftBox';

const KEY = ['exchange', 'me'];
type Giftee = NonNullable<MyExchange['giftee']>;

export function GiftExchange({ onWriteTo }: { onWriteTo: (p: PersonSummary) => void }) {
  const { data, isPending } = useQuery({ queryKey: KEY, queryFn: async () => (await api.get<MyExchange>('/exchange/me')).data });

  if (isPending) return <Skeleton variant="rounded" height={420} sx={{ borderRadius: '24px' }} />;
  if (!data?.exchange) return <Empty title="No gift exchange yet" body="When your admin starts a Secret Santa gift exchange, your mission will appear here." />;
  if (!data.participating) return <Empty title="You’re not in this exchange" body={`“${data.exchange.name}” is running, but you weren’t added. Ask an admin if you’d like to join.`} />;

  const ex = data.exchange;
  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <ExchangeHeader data={data} />
      {ex.status === 'DRAFT' && <Waiting data={data} />}
      {ex.status !== 'DRAFT' && (data.opened && data.giftee ? <MissionCard giftee={data.giftee} data={data} onWriteTo={onWriteTo} /> : <RevealStage data={data} onWriteTo={onWriteTo} />)}
      {ex.status === 'REVEALED' && data.mySanta && <SantaFlipCard santa={data.mySanta} />}
      {ex.status !== 'REVEALED' && <DetailsEditor key={data.myWishes + data.myAddress + data.myPhone} exchangeId={ex.id} initial={{ wishes: data.myWishes, address: data.myAddress, phone: data.myPhone }} />}
    </Box>
  );
}

// ——— Header: name, budget, date, countdown ———

function ExchangeHeader({ data }: { data: MyExchange }) {
  const ex = data.exchange!;
  const date = ex.exchangeDate ? new Date(ex.exchangeDate) : null;
  const { days, hours } = useCountdown(date ?? undefined);
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.25 }}>
      <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 26, md: 32 }, color: colors.white, mr: 1 }}>{ex.name}</Typography>
      {ex.budget && <Chip icon={<Wallet size={14} />} text={`Budget ${ex.budget}`} />}
      {date && <Chip icon={<CalendarHeart size={14} />} text={`${date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}${days || hours ? ` · in ${days}d ${hours}h` : ''}`} />}
      <Chip icon={<Users size={14} />} text={`${ex.participantCount} Santas · ${ex.openedCount} opened`} />
    </Box>
  );
}

const Chip = ({ icon, text }: { icon: React.ReactNode; text: string }) => (
  <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1.25, height: 30, borderRadius: 999, fontFamily: fonts.ui, fontSize: 12.5, fontWeight: 600, color: colors.goldSoft, background: 'rgba(216,174,97,.1)', border: '1px solid rgba(216,174,97,.28)' }}>
    {icon}{text}
  </Box>
);

// ——— Before the draw ———

function Waiting({ data }: { data: MyExchange }) {
  const people = data.participants;
  return (
    <Box sx={{ ...surface, position: 'relative', overflow: 'hidden', p: { xs: 3, md: 5 }, textAlign: 'center', background: 'radial-gradient(60% 80% at 50% 100%, rgba(185,54,67,.28), transparent 70%), linear-gradient(180deg, rgba(23,35,62,.8), rgba(16,27,53,.7))' }}>
      {/* participants orbiting the box */}
      <Box sx={{ position: 'relative', height: 260, maxWidth: 520, mx: 'auto' }}>
        <Box className="ls-float" sx={{ position: 'absolute', left: '50%', top: 40, transform: 'translateX(-50%)' }}><GiftBox size={170} glow={0.6} /></Box>
        {people.map((p, i) => {
          // Two arcs, left and right of the box, so no ornament ever covers it.
          const perSide = Math.ceil(people.length / 2);
          const k = Math.floor(i / 2);
          const deg = -55 + (110 * (k + 0.5)) / perSide;
          const a = ((i % 2 ? deg : 180 - deg) * Math.PI) / 180;
          return (
            <motion.div key={p.id} initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1, y: [0, -6, 0] }} transition={{ delay: 0.1 * i, y: { duration: 3 + (i % 3), repeat: Infinity } }}
              style={{ position: 'absolute', left: `calc(50% + ${Math.cos(a) * 44}% - 22px)`, top: 128 + Math.sin(a) * 95 - 22 }}>
              <PersonAvatar person={p} size={44} />
            </motion.div>
          );
        })}
      </Box>
      <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 28, md: 36 }, color: colors.white }}>The elves are about to draw names</Typography>
      <Typography sx={{ mt: 1, color: 'rgba(245,235,214,.75)', maxWidth: 520, mx: 'auto' }}>
        {people.length} Loons are in. Once names are drawn, your gift box unlocks and tells you who you’re surprising. Meanwhile, write your wishes below so your Secret Santa knows what you’d love.
      </Typography>
    </Box>
  );
}

// ——— The reveal: gift box → name reel → burst → mission card ———

function RevealStage({ data, onWriteTo }: { data: MyExchange; onWriteTo: (p: PersonSummary) => void }) {
  const me = useMe();
  const reduced = useReducedMotion();
  const queryClient = useQueryClient();
  const showError = useErrorToast();
  const { play } = useAudio();
  const [phase, setPhase] = useState<'idle' | 'shaking' | 'spinning' | 'burst' | 'done'>('idle');
  const [giftee, setGiftee] = useState<Giftee | null>(null);

  const others = useMemo(() => data.participants.filter((p) => p.id !== me?.id), [data.participants, me?.id]);
  // Reel: lots of shuffled faces, ending on the real giftee (decided by the server).
  const reel = useMemo(() => {
    if (!giftee) return [];
    const pool = others.length ? others : [giftee];
    const out: PersonSummary[] = [];
    for (let i = 0; i < 34; i++) out.push(pool[(i * 7 + 3) % pool.length]);
    out.push(giftee);
    return out;
  }, [giftee, others]);

  async function open() {
    setPhase('shaking');
    play('click');
    try {
      const [{ data: g }] = await Promise.all([api.post<Giftee>(`/exchange/${data.exchange!.id}/open`), new Promise((r) => setTimeout(r, reduced ? 0 : 1100))]);
      setGiftee(g);
      setPhase(reduced ? 'done' : 'spinning');
    } catch (err) {
      showError(err);
      setPhase('idle');
    }
  }
  const finishSpin = () => {
    play('magic');
    setPhase('burst');
    setTimeout(() => {
      setPhase('done');
      queryClient.invalidateQueries({ queryKey: ['village-activity'] });
      queryClient.invalidateQueries({ queryKey: KEY }); // refresh "x opened" in the header
    }, 1600);
  };

  if (phase === 'done' && giftee) return <MissionCard giftee={giftee} data={data} onWriteTo={onWriteTo} justRevealed />;

  const ITEM = 96;
  return (
    <Box sx={{ ...surface, position: 'relative', overflow: 'hidden', minHeight: { xs: 520, md: 560 }, display: 'grid', placeItems: 'center', p: 3, background: 'radial-gradient(55% 60% at 50% 62%, rgba(255,200,110,.22), transparent 70%), radial-gradient(80% 60% at 50% 110%, rgba(185,54,67,.35), transparent 70%), linear-gradient(180deg, rgba(10,18,40,.9), rgba(16,27,53,.85))' }}>
      {phase === 'burst' && <Confetti key="burst" count={110} />}
      {/* twinkling sparkles */}
      {Array.from({ length: 18 }, (_, i) => (
        <Box key={i} className="ls-twinkle" sx={{ position: 'absolute', left: `${(i * 53) % 100}%`, top: `${(i * 37) % 90}%`, width: 4, height: 4, borderRadius: '50%', background: '#FFE7A8', boxShadow: '0 0 10px #FFE7A8', animationDelay: `${(i % 6) * 0.4}s` }} />
      ))}

      <Box sx={{ textAlign: 'center', position: 'relative', zIndex: 1 }}>
        <AnimatePresence mode="wait">
          {phase === 'idle' || phase === 'shaking' ? (
            <motion.div key="intro" exit={{ opacity: 0, y: -10 }}>
              <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.28em', color: colors.gold }}>YOUR SECRET MISSION</Typography>
              <Typography sx={{ mt: 1, fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 30, md: 40 }, color: colors.white, lineHeight: 1.05 }}>Who will you surprise?</Typography>
            </motion.div>
          ) : (
            <motion.div key="reel" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.28em', color: colors.gold }}>{phase === 'burst' ? 'YOU ARE THE SECRET SANTA FOR' : 'SANTA IS CHOOSING…'}</Typography>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Name reel (slot machine window) */}
        <Box sx={{ height: phase === 'spinning' || phase === 'burst' ? ITEM : 0, transition: 'height .4s', mt: 2, mx: 'auto', width: 'min(360px, 80vw)', position: 'relative', overflow: 'hidden', borderRadius: '20px', border: phase === 'spinning' || phase === 'burst' ? '2px solid rgba(216,174,97,.6)' : 'none', background: 'rgba(6,12,30,.65)', boxShadow: phase === 'burst' ? '0 0 60px rgba(216,174,97,.6), inset 0 0 30px rgba(216,174,97,.25)' : 'inset 0 0 30px rgba(0,0,0,.6)' }}>
          {(phase === 'spinning' || phase === 'burst') && (
            <motion.div initial={{ y: 0 }} animate={{ y: -(reel.length - 1) * ITEM }} transition={{ duration: 4.6, ease: [0.1, 0.75, 0.18, 1] }} onAnimationComplete={finishSpin}>
              {reel.map((p, i) => (
                <Box key={i} sx={{ height: ITEM, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1.75 }}>
                  <PersonAvatar person={p} size={54} />
                  <Typography noWrap sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 28, color: colors.white, maxWidth: 230 }}>{p.name}</Typography>
                </Box>
              ))}
            </motion.div>
          )}
          {/* top/bottom fade so names blur in and out like a real reel */}
          <Box aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(180deg, rgba(6,12,30,.85), transparent 30%, transparent 70%, rgba(6,12,30,.85))' }} />
        </Box>

        {/* Gift box */}
        <Box sx={{ mt: 3, display: 'flex', justifyContent: 'center' }}>
          <motion.div
            animate={phase === 'shaking' ? { rotate: [0, -6, 6, -8, 8, -4, 4, 0], scale: [1, 1.04, 1] } : phase === 'idle' ? { y: [0, -8, 0] } : { scale: 0.9, y: 20 }}
            transition={phase === 'shaking' ? { duration: 1.1, ease: 'easeInOut' } : phase === 'idle' ? { duration: 3, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.5 }}
          >
            <GiftBox size={phase === 'idle' || phase === 'shaking' ? 220 : 170} glow={phase === 'burst' ? 2 : 1}
              lid={phase === 'burst' ? { y: -260, x: 80, rotate: 35, opacity: 0, transition: { duration: 1, ease: [0.3, 0, 0.2, 1] } } : phase === 'spinning' ? { y: [0, -6, 0], transition: { duration: 0.25, repeat: Infinity } } : {}} />
          </motion.div>
        </Box>

        {(phase === 'idle' || phase === 'shaking') && (
          <Button variant="gold" size="large" onClick={open} disabled={phase === 'shaking'}
            startIcon={phase === 'shaking' ? <CircularProgress size={16} sx={{ color: colors.night }} /> : <Gift size={20} />}
            sx={{ mt: 3, minHeight: 56, px: 4, fontSize: 16 }}>
            {phase === 'shaking' ? 'Unwrapping…' : 'Open my gift box'}
          </Button>
        )}
        {phase === 'idle' && <Typography sx={{ mt: 1.5, fontSize: 13, color: 'rgba(245,235,214,.55)' }}>Only you will ever see this name. 🤫</Typography>}
      </Box>
    </Box>
  );
}

// ——— Your mission ———

function MissionCard({ giftee, data, onWriteTo, justRevealed = false }: { giftee: Giftee; data: MyExchange; onWriteTo: (p: PersonSummary) => void; justRevealed?: boolean }) {
  const [replay, setReplay] = useState(0);
  const ex = data.exchange!;
  const onTint = isLight(giftee.avatarColor) ? colors.night : colors.white;
  return (
    <motion.div key={replay} initial={justRevealed || replay ? { opacity: 0, y: 60, scale: 0.9 } : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 15 }}>
      {replay > 0 && <Confetti key={replay} />}
      <Box sx={{ ...surface, position: 'relative', overflow: 'hidden', p: { xs: 3, md: 5 }, display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'auto 1fr' }, gap: { xs: 3, md: 5 }, alignItems: 'center', borderColor: 'rgba(216,174,97,.45)', background: `radial-gradient(50% 70% at 15% 40%, ${giftee.avatarColor}55, transparent 70%), linear-gradient(160deg, rgba(23,35,62,.92), rgba(10,18,40,.9))` }}>
        <Box aria-hidden sx={{ position: 'absolute', right: -40, top: -40, opacity: 0.12, transform: 'rotate(18deg)' }}><GiftBox size={260} glow={0} /></Box>
        {/* Giftee ornament on a gold thread */}
        <Box sx={{ position: 'relative', justifySelf: 'center' }}>
          <Box className="ls-sway" sx={{ position: 'relative', animationDuration: '5s' }}>
            <Box aria-hidden sx={{ position: 'absolute', left: '50%', bottom: '100%', width: '1.5px', height: 80, transform: 'translateX(-50%)', background: 'linear-gradient(180deg, transparent, rgba(216,174,97,.9))' }} />
            <Bauble color={giftee.avatarColor} size={170} glow>
              <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 60, color: onTint }}>{initials(giftee.name)}</Typography>
            </Bauble>
          </Box>
        </Box>
        <Box sx={{ position: 'relative', minWidth: 0 }}>
          <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.28em', color: colors.gold }}>YOU ARE THE SECRET SANTA FOR</Typography>
          <Typography sx={{ mt: 0.5, fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 40, md: 56 }, lineHeight: 1, color: colors.white }}>{giftee.name}</Typography>
          <Typography sx={{ mt: 1, color: 'rgba(245,235,214,.75)' }}>{[giftee.title, giftee.team].filter(Boolean).join(' · ')}</Typography>

          <Box sx={{ mt: 3, p: 2.5, borderRadius: '14px', color: '#2A2320', background: 'repeating-linear-gradient(180deg, #FFFBF1 0 27px, #EFE3C8 27px 28px)', boxShadow: '0 14px 30px -14px rgba(0,0,0,.7)', transform: 'rotate(-0.6deg)' }}>
            <Typography sx={{ fontFamily: fonts.display, fontStyle: 'italic', fontSize: 17, color: '#8E2532' }}>{giftee.name.split(' ')[0]}’s wish list</Typography>
            <Typography sx={{ fontFamily: fonts.display, fontSize: 19, lineHeight: '28px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: giftee.wishes ? '#2A2320' : '#9A8E84' }}>
              {giftee.wishes || (giftee.bio ? `No wishes yet. Their bio says: “${giftee.bio}”` : 'No wishes yet. Check back later, or go with something festive!')}
            </Typography>
          </Box>

          <DeliveryDetails giftee={giftee} />

          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 2.5 }}>
            {ex.budget && <Chip icon={<Wallet size={14} />} text={`Budget ${ex.budget}`} />}
            {ex.exchangeDate && <Chip icon={<CalendarHeart size={14} />} text={`Exchange ${new Date(ex.exchangeDate).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}`} />}
            <Chip icon={<Lock size={14} />} text="Keep it secret!" />
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mt: 3 }}>
            <Button variant="gold" startIcon={<PenLine size={16} />} onClick={() => onWriteTo(giftee)}>Send them a secret letter</Button>
            <Button variant="ghost" startIcon={<RotateCcw size={16} />} onClick={() => setReplay((r) => r + 1)}>Celebrate again</Button>
          </Box>
        </Box>
      </Box>
    </motion.div>
  );
}

/** Where to deliver the gift: name, address, phone. Only the giftee's Santa ever receives this data. */
function DeliveryDetails({ giftee }: { giftee: Giftee }) {
  const toast = useToast();
  const has = !!(giftee.address || giftee.phone);
  const linkSx = { color: colors.goldSoft, textDecoration: 'none', '&:hover': { textDecoration: 'underline' } };
  const copy = async () => {
    const text = [giftee.name, giftee.address, giftee.phone, giftee.email].filter(Boolean).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      toast({ tone: 'success', title: 'Delivery details copied' });
    } catch {
      toast({ tone: 'error', title: 'Couldn’t copy. Please select the text instead.' });
    }
  };
  return (
    <Box sx={{ mt: 2, p: 2, borderRadius: '14px', background: 'rgba(6,12,30,.5)', border: '1px solid rgba(216,174,97,.25)' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.25 }}>
        <Truck size={16} color={colors.gold} />
        <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, fontWeight: 700, letterSpacing: '.2em', color: colors.gold, mr: 'auto' }}>DELIVER TO</Typography>
        <Button size="small" startIcon={<Copy size={14} />} onClick={copy} sx={{ minHeight: 28, color: colors.goldSoft }}>Copy</Button>
      </Box>
      <Box sx={{ display: 'grid', gap: 1 }}>
        <Row icon={<User size={15} />} label="Name">{giftee.name}</Row>
        <Row icon={<MapPin size={15} />} label="Address">
          {giftee.address ? <span style={{ whiteSpace: 'pre-wrap' }}>{giftee.address}</span> : <Missing />}
        </Row>
        <Row icon={<Phone size={15} />} label="Phone">
          {giftee.phone ? <Box component="a" href={`tel:${giftee.phone.replace(/[^\d+]/g, '')}`} sx={linkSx}>{giftee.phone}</Box> : <Missing />}
        </Row>
        <Row icon={<Mail size={15} />} label="Email">
          <Box component="a" href={`mailto:${giftee.email}`} sx={linkSx}>{giftee.email}</Box>
        </Row>
      </Box>
      {!has && <Typography sx={{ mt: 1.25, fontSize: 12.5, color: 'rgba(245,235,214,.55)' }}>{giftee.name.split(' ')[0]} hasn’t added delivery details yet. Check back later, or hand your gift over at the office party.</Typography>}
    </Box>
  );
}

const Row = ({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: '22px 70px 1fr', alignItems: 'start', gap: 0.75, fontSize: 14.5, color: colors.snow }}>
    <Box sx={{ color: 'rgba(245,235,214,.5)', mt: '2px' }}>{icon}</Box>
    <Box sx={{ fontSize: 12.5, color: 'rgba(245,235,214,.55)', mt: '2px' }}>{label}</Box>
    <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{children}</Box>
  </Box>
);
const Missing = () => <Box component="span" sx={{ color: 'rgba(245,235,214,.4)', fontStyle: 'italic' }}>Not added yet</Box>;

// ——— After the admin reveals Santas ———

function SantaFlipCard({ santa }: { santa: PersonSummary }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <Box sx={{ ...surface, p: { xs: 3, md: 4 }, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr auto' }, gap: 3, alignItems: 'center' }}>
      <Box>
        <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.28em', color: colors.gold }}>THE BIG REVEAL</Typography>
        <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 28, md: 36 }, color: colors.white }}>Who was your Secret Santa?</Typography>
        <Typography sx={{ color: 'rgba(245,235,214,.7)', mt: 0.5 }}>Tap the card to find out.</Typography>
      </Box>
      <Box onClick={() => setFlipped(true)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setFlipped(true)} aria-label="Reveal your Secret Santa"
        sx={{ width: 220, height: 280, perspective: '900px', cursor: 'pointer', justifySelf: 'center' }}>
        {flipped && <Confetti key="santa" />}
        <motion.div animate={{ rotateY: flipped ? 180 : 0 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} style={{ position: 'relative', width: '100%', height: '100%', transformStyle: 'preserve-3d' }}>
          <Box sx={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', borderRadius: '20px', display: 'grid', placeItems: 'center', background: 'repeating-linear-gradient(45deg, #B93643 0 16px, #A52F3B 16px 32px)', border: '3px solid #D8AE61', boxShadow: '0 24px 50px -20px rgba(0,0,0,.8)' }}>
            <Box sx={{ textAlign: 'center' }}>
              <Sparkles size={44} color="#FFF3D6" />
              <Typography sx={{ mt: 1, fontFamily: fonts.display, fontWeight: 700, fontSize: 64, color: '#FFF3D6', lineHeight: 1 }}>?</Typography>
            </Box>
          </Box>
          <Box sx={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', borderRadius: '20px', display: 'grid', placeItems: 'center', background: 'linear-gradient(180deg, #FFFBF1, #F3E7CC)', border: '3px solid #D8AE61' }}>
            <Box sx={{ textAlign: 'center', px: 2 }}>
              <PersonAvatar person={santa} size={84} />
              <Typography sx={{ mt: 1.5, fontFamily: fonts.display, fontWeight: 700, fontSize: 26, color: '#2A2320', lineHeight: 1.1 }}>{santa.name}</Typography>
              <Typography sx={{ fontSize: 13, color: '#7A6E66' }}>was your Secret Santa 🎅</Typography>
            </Box>
          </Box>
        </motion.div>
      </Box>
    </Box>
  );
}

// ——— Your wishes (shown only to your Secret Santa) ———

function DetailsEditor({ exchangeId, initial }: { exchangeId: string; initial: { wishes: string; address: string; phone: string } }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const showError = useErrorToast();
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<{ phone?: string; address?: string }>({});
  const dirty = form.wishes !== initial.wishes || form.address !== initial.address || form.phone !== initial.phone;
  const save = useMutation({
    // Send only what changed, so untouched contact details keep following what the admin has on record.
    mutationFn: () => api.put(`/exchange/${exchangeId}/details`, Object.fromEntries(Object.entries(form).filter(([k, v]) => v !== initial[k as keyof typeof initial]))),
    onSuccess: () => { toast({ tone: 'success', title: 'Saved', body: 'Only your Secret Santa can see these.' }); queryClient.invalidateQueries({ queryKey: KEY }); },
    onError: showError,
  });
  const submit = () => {
    const parsed = ParticipantDetailsSchema.safeParse(form);
    if (!parsed.success) {
      const e: typeof errors = {};
      for (const i of parsed.error.issues) { if (i.path[0] === 'phone') e.phone = i.message; if (i.path[0] === 'address') e.address = i.message; }
      setErrors(e);
      return;
    }
    setErrors({});
    save.mutate();
  };
  return (
    <Box sx={{ ...surface, p: { xs: 2.5, md: 3.5 }, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1.4fr' }, gap: 3, alignItems: 'start' }}>
      <Box>
        <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.24em', color: colors.gold }}>DEAR SECRET SANTA…</Typography>
        <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 28, color: colors.white, lineHeight: 1.1 }}>Wishes & delivery</Typography>
        <Typography sx={{ mt: 1, fontSize: 14, color: 'rgba(245,235,214,.7)' }}>Tell your Secret Santa what you’d love, and where your gift should go. Only the person buying your gift sees this.</Typography>
        <Box sx={{ mt: 2, display: 'flex', gap: 1, alignItems: 'center', fontSize: 12.5, color: 'rgba(245,235,214,.55)' }}><Lock size={14} /> Hidden from everyone else, including other participants.</Box>
      </Box>
      <Box sx={{ display: 'grid', gap: 2 }}>
        <TextField fullWidth multiline minRows={3} label="Wish list" placeholder="I love… / Please no…" value={form.wishes} onChange={(e) => setForm((f) => ({ ...f, wishes: e.target.value.slice(0, 400) }))} helperText={`${form.wishes.length} / 400`} sx={{ '& .MuiFormHelperText-root': { textAlign: 'right' } }} />
        <TextField fullWidth multiline minRows={2} label="Delivery address" placeholder="House no., street, city" value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value.slice(0, 300) }))} error={!!errors.address} helperText={errors.address}
          slotProps={{ input: { startAdornment: <InputAdornment position="start" sx={{ alignSelf: 'flex-start', mt: 1.25 }}><MapPin size={16} /></InputAdornment> } }} />
        <TextField fullWidth label="Phone number" placeholder="+94 77 123 4567" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value.slice(0, 30) }))} error={!!errors.phone} helperText={errors.phone} inputMode="tel"
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><Phone size={16} /></InputAdornment> } }} />
        <Box><Button variant="gold" onClick={submit} disabled={save.isPending || !dirty}>Save</Button></Box>
      </Box>
    </Box>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <Box sx={{ ...surface, p: { xs: 4, md: 6 }, textAlign: 'center' }}>
      <Box sx={{ display: 'flex', justifyContent: 'center', opacity: 0.85 }} className="ls-float"><GiftBox size={150} glow={0.4} /></Box>
      <Typography sx={{ mt: 2, fontFamily: fonts.display, fontWeight: 700, fontSize: 30, color: colors.white }}>{title}</Typography>
      <Typography sx={{ mt: 1, color: 'rgba(245,235,214,.7)', maxWidth: 460, mx: 'auto' }}>{body}</Typography>
    </Box>
  );
}
