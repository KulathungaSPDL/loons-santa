import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, ButtonBase, CircularProgress, Dialog, FormControlLabel, IconButton, Skeleton, Switch, TextField, Tooltip, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, CheckCheck, Flag, Gift, Inbox, PenLine, Send, X } from 'lucide-react';
import { GiftExchange } from './exchange/GiftExchange';
import { ENVELOPES, LETTERS_PER_DAY, SendLetterSchema, type Envelope as EnvelopeKind, type LetterView, type PersonSummary } from '@loons-santa/shared';
import { FeaturePage, rise, surface } from '@/components/common/FeaturePage';
import { PersonAvatar, PersonPicker } from '@/components/common/PersonPicker';
import { Elf } from '@/components/characters/Characters';
import { api } from '@/services/api';
import { useToast } from '@/context/ToastProvider';
import { useCelebrate, useErrorToast } from '@/hooks/useCelebrate';
import { timeAgo } from '@/utils/time';
import { colors, fonts } from '@/theme/tokens';
import { Envelope, ENVELOPE_STYLE } from './Envelope';

type Tab = 'exchange' | 'inbox' | 'write' | 'sent';

export default function SantaRoomPage() {
  const [tab, setTab] = useState<Tab>('exchange');
  const [writeTo, setWriteTo] = useState<PersonSummary | null>(null);
  const { data: inbox } = useQuery({ queryKey: ['letters', 'inbox'], queryFn: async () => (await api.get<LetterView[]>('/letters/inbox')).data, refetchInterval: 30_000 });
  const unread = inbox?.filter((l) => !l.readAt).length ?? 0;

  return (
    <FeaturePage
      overline="Santa’s House · Secret Christmas Room"
      title="Secret Santa"
      description="Open your gift box to discover who you’re buying for, then leave kind letters for colleagues, signed or as a secret Santa."
      tint="#B93643"
      maxWidth={1120}
      aside={<Box sx={{ width: 92, display: { xs: 'none', md: 'block' } }}><Elf size={999} width="100%" /></Box>}
    >
      <Box role="tablist" aria-label="Santa's House" sx={{ display: 'inline-flex', maxWidth: '100%', overflowX: 'auto', scrollbarWidth: 'none', '& > *': { flexShrink: 0 }, p: 0.6, mb: 3, borderRadius: 999, background: 'rgba(16,27,53,.6)', border: '1px solid rgba(216,174,97,.14)', backdropFilter: 'blur(10px)' }}>
        {([['exchange', 'Gift Exchange', Gift], ['inbox', 'Inbox', Inbox], ['write', 'Write a letter', PenLine], ['sent', 'Sent', Send]] as const).map(([id, label, Icon]) => (
          <ButtonBase key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            sx={{ gap: 1, px: { xs: 1.5, sm: 2.25 }, height: 40, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 600, fontSize: 14, transition: 'all .25s', color: tab === id ? colors.night : 'rgba(245,235,214,.75)', background: tab === id ? colors.gold : 'transparent' }}>
            <Icon size={16} />
            {label}
            {id === 'inbox' && unread > 0 && <Box component="span" sx={{ minWidth: 20, height: 20, px: 0.6, borderRadius: 999, display: 'inline-grid', placeItems: 'center', fontSize: 11, fontWeight: 700, color: '#fff', background: colors.ruby }}>{unread}</Box>}
          </ButtonBase>
        ))}
      </Box>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
          {tab === 'exchange' && <GiftExchange onWriteTo={(p) => { setWriteTo(p); setTab('write'); }} />}
          {tab === 'inbox' && <InboxTab letters={inbox} onWrite={() => setTab('write')} />}
          {tab === 'write' && <WriteTab initialTo={writeTo} onSent={() => setTab('sent')} />}
          {tab === 'sent' && <SentTab />}
        </motion.div>
      </AnimatePresence>
    </FeaturePage>
  );
}

// ——— Inbox ———

function InboxTab({ letters, onWrite }: { letters?: LetterView[]; onWrite: () => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = letters?.find((l) => l.id === openId) ?? null;

  const markRead = useMutation({
    mutationFn: (id: string) => api.post(`/letters/${id}/read`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['letters', 'inbox'] }); queryClient.invalidateQueries({ queryKey: ['village-activity'] }); },
  });
  const report = useMutation({
    mutationFn: (id: string) => api.post(`/letters/${id}/report`),
    onSuccess: () => { setOpenId(null); toast({ tone: 'success', title: 'Reported to the moderators', body: 'The letter is hidden from your inbox.' }); queryClient.invalidateQueries({ queryKey: ['letters', 'inbox'] }); },
  });

  if (!letters) return <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 2.5 }}>{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} variant="rounded" height={200} sx={{ borderRadius: '22px' }} />)}</Box>;
  if (!letters.length) {
    return (
      <Box sx={{ ...surface, textAlign: 'center', py: 7, px: 3 }}>
        <Box sx={{ width: 180, mx: 'auto', mb: 2, opacity: 0.85 }}><Envelope kind="SNOW" /></Box>
        <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 28, color: colors.white }}>No letters yet</Typography>
        <Typography sx={{ color: 'text.secondary', mb: 3 }}>Start the chain: write a kind letter to someone today.</Typography>
        <Button variant="gold" onClick={onWrite} startIcon={<PenLine size={16} />}>Write a letter</Button>
      </Box>
    );
  }
  return (
    <>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 2.5 }}>
        {letters.map((l, i) => (
          <motion.div key={l.id} {...rise(i * 0.05)}>
            <ButtonBase
              onClick={() => { setOpenId(l.id); if (!l.readAt) markRead.mutate(l.id); }}
              aria-label={`${l.readAt ? 'Letter' : 'New letter'} from ${l.from?.name ?? 'a secret Santa'}`}
              sx={{ ...surface, display: 'block', width: '100%', textAlign: 'left', p: 2.5, transition: 'transform .3s cubic-bezier(.22,1,.36,1), border-color .3s', borderColor: l.readAt ? surface.border : 'rgba(216,174,97,.5)', '&:hover': { transform: 'translateY(-4px)', borderColor: 'rgba(216,174,97,.6)' }, '&:hover .env': { transform: 'rotate(-3deg) scale(1.03)' } }}
            >
              <Box className="env" sx={{ px: 1.5, pt: 1, transition: 'transform .4s cubic-bezier(.22,1,.36,1)', filter: l.readAt ? 'saturate(.75)' : `drop-shadow(0 0 22px ${ENVELOPE_STYLE[l.envelope].paper}66)` }}>
                <Envelope kind={l.envelope} open={!!l.readAt} />
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 2 }}>
                {l.from ? <PersonAvatar person={l.from} size={24} /> : <Box sx={{ fontSize: 18 }}>🎅</Box>}
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 14 }}>{l.from?.name ?? 'A secret Santa'}</Typography>
                  <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{timeAgo(l.createdAt)}</Typography>
                </Box>
                {!l.readAt && <Box sx={{ px: 1, py: 0.25, borderRadius: 999, fontFamily: fonts.ui, fontSize: 10.5, fontWeight: 700, color: '#fff', background: colors.ruby, boxShadow: '0 0 12px rgba(185,54,67,.7)' }}>NEW</Box>}
              </Box>
            </ButtonBase>
          </motion.div>
        ))}
      </Box>

      <Dialog open={!!open} onClose={() => setOpenId(null)} maxWidth="sm" fullWidth slotProps={{ paper: { sx: { background: 'transparent', boxShadow: 'none', overflow: 'visible' } }, backdrop: { sx: { background: 'rgba(6,12,30,.75)', backdropFilter: 'blur(6px)' } } }}>
        {open && <OpenedLetter letter={open} onClose={() => setOpenId(null)} onReport={() => report.mutate(open.id)} />}
      </Dialog>
    </>
  );
}

function OpenedLetter({ letter, onClose, onReport }: { letter: LetterView; onClose: () => void; onReport: () => void }) {
  return (
    <Box sx={{ position: 'relative', pt: { xs: 6, sm: 10 } }}>
      <motion.div initial={{ opacity: 1 }} animate={{ opacity: 0, y: 60 }} transition={{ delay: 0.9, duration: 0.5 }} style={{ position: 'absolute', left: '50%', top: 0, width: 280, marginLeft: -140 }}>
        <Envelope kind={letter.envelope} open />
      </motion.div>
      <motion.div initial={{ y: 120, opacity: 0, scale: 0.85 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ delay: 0.45, type: 'spring', stiffness: 120, damping: 16 }}>
        <Box sx={{ position: 'relative', borderRadius: '10px', p: { xs: 3, sm: 5 }, color: '#2A2320', background: 'repeating-linear-gradient(180deg, #FFFBF1 0 31px, #EFE3C8 31px 32px)', boxShadow: '0 40px 80px -20px rgba(0,0,0,.8)', border: '1px solid #EADBB8' }}>
          <IconButton onClick={onClose} aria-label="Close letter" sx={{ position: 'absolute', top: 8, right: 8, color: '#7A6E66' }}><X size={18} /></IconButton>
          <Typography sx={{ fontFamily: fonts.display, fontStyle: 'italic', fontSize: 22, color: '#8E2532' }}>Dear {letter.to.name.split(' ')[0]},</Typography>
          <Typography sx={{ mt: 2, fontFamily: fonts.display, fontSize: { xs: 21, sm: 24 }, lineHeight: '32px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{letter.body}</Typography>
          <Typography sx={{ mt: 3, textAlign: 'right', fontFamily: fonts.display, fontStyle: 'italic', fontSize: 21, color: '#8E2532' }}>
            — {letter.from ? letter.from.name : 'your Secret Santa 🎅'}
          </Typography>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 3, pt: 2, borderTop: '1px dashed #D9C9A3' }}>
            <Typography sx={{ fontSize: 12.5, color: '#8A7E76' }}>{new Date(letter.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</Typography>
            <Tooltip title="Report this letter to the moderators">
              <Button size="small" onClick={onReport} startIcon={<Flag size={14} />} sx={{ color: '#8A7E76', minHeight: 32 }}>Report</Button>
            </Tooltip>
          </Box>
        </Box>
      </motion.div>
    </Box>
  );
}

// ——— Write ———

function WriteTab({ onSent, initialTo = null }: { onSent: () => void; initialTo?: PersonSummary | null }) {
  const queryClient = useQueryClient();
  const celebrate = useCelebrate();
  const showError = useErrorToast();
  const [to, setTo] = useState<PersonSummary | null>(initialTo);
  const [envelope, setEnvelope] = useState<EnvelopeKind>('GOLD');
  const [body, setBody] = useState('');
  const [anonymous, setAnonymous] = useState(true);
  const [errors, setErrors] = useState<{ to?: string; body?: string }>({});
  const [flying, setFlying] = useState(false);

  const send = useMutation({
    mutationFn: async () => (await api.post<{ letter: LetterView; pointsAwarded: number }>('/letters', { recipientId: to?.id ?? '', body, envelope, anonymous })).data,
    onSuccess: ({ pointsAwarded }) => {
      setFlying(true);
      queryClient.invalidateQueries({ queryKey: ['letters', 'sent'] });
      setTimeout(() => { celebrate(pointsAwarded, 'Your first letter today'); onSent(); }, 1100);
    },
    onError: showError,
  });

  const submit = () => {
    const parsed = SendLetterSchema.safeParse({ recipientId: to?.id ?? '', body, envelope, anonymous });
    if (!parsed.success) {
      const e: typeof errors = {};
      for (const i of parsed.error.issues) { if (i.path[0] === 'recipientId') e.to ??= i.message; if (i.path[0] === 'body') e.body ??= i.message; }
      setErrors(e);
      return;
    }
    setErrors({});
    send.mutate();
  };

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1.2fr) minmax(0,1fr)' }, gap: 3, alignItems: 'start' }}>
      <Box sx={{ ...surface, p: { xs: 2.5, md: 3.5 } }}>
        <PersonPicker value={to} onChange={setTo} label="Who is it for?" error={!!errors.to} helperText={errors.to} />
        <Typography sx={{ mt: 2.5, mb: 1, fontSize: 12.5, fontWeight: 600, color: 'rgba(245,235,214,.65)' }}>Envelope</Typography>
        <Box role="radiogroup" aria-label="Envelope" sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1.25 }}>
          {ENVELOPES.map((e) => (
            <ButtonBase key={e} role="radio" aria-checked={envelope === e} aria-label={ENVELOPE_STYLE[e].name} onClick={() => setEnvelope(e)}
              sx={{ flexDirection: 'column', gap: 0.75, p: 1.25, borderRadius: '14px', transition: 'all .2s', background: envelope === e ? 'rgba(216,174,97,.12)' : 'rgba(245,235,214,.03)', border: `1px solid ${envelope === e ? 'rgba(216,174,97,.6)' : 'rgba(245,235,214,.07)'}` }}>
              <Envelope kind={e} width="100%" />
              <Typography sx={{ fontSize: 11, color: 'rgba(245,235,214,.7)', display: { xs: 'none', sm: 'block' } }}>{ENVELOPE_STYLE[e].name}</Typography>
            </ButtonBase>
          ))}
        </Box>
        <TextField
          fullWidth multiline minRows={5} label="Your letter" placeholder="Tell them what you appreciate about them…" value={body}
          onChange={(e) => setBody(e.target.value.slice(0, 600))} error={!!errors.body} helperText={errors.body ?? `${body.length} / 600`}
          sx={{ mt: 2.5, '& .MuiFormHelperText-root': { textAlign: errors.body ? 'left' : 'right' } }}
        />
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mt: 1 }}>
          <FormControlLabel control={<Switch checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />} label={<Typography sx={{ fontSize: 14 }}>Keep me secret 🤫</Typography>} />
          <Button variant="ruby" onClick={submit} disabled={send.isPending || flying} startIcon={send.isPending ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : <Send size={16} />} sx={{ ml: 'auto' }}>
            Seal & send
          </Button>
        </Box>
        <Typography sx={{ mt: 1.5, fontSize: 12, color: 'rgba(245,235,214,.5)' }}>
          Secret letters hide your name from the recipient. Moderators can still see who sent a letter if it’s reported. Up to {LETTERS_PER_DAY} letters a day.
        </Typography>
      </Box>

      {/* Live preview */}
      <Box sx={{ position: 'relative', minHeight: 320 }}>
        <AnimatePresence>
          {!flying ? (
            <motion.div key="preview" exit={{ x: 380, y: -320, rotate: 25, scale: 0.4, opacity: 0 }} transition={{ duration: 0.9, ease: [0.55, 0, 0.35, 1] }}>
              <Box sx={{ position: 'relative' }}>
                <Box sx={{ position: 'relative', zIndex: 0, mx: 'auto', width: '88%', mb: -6, borderRadius: '8px', p: 2.5, minHeight: 170, color: '#2A2320', background: 'repeating-linear-gradient(180deg, #FFFBF1 0 27px, #EFE3C8 27px 28px)', boxShadow: '0 10px 30px -10px rgba(0,0,0,.6)' }}>
                  <Typography sx={{ fontFamily: fonts.display, fontStyle: 'italic', fontSize: 18, color: '#8E2532' }}>Dear {to?.name.split(' ')[0] ?? '…'},</Typography>
                  <Typography sx={{ fontFamily: fonts.display, fontSize: 18, lineHeight: '28px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden', color: body ? '#2A2320' : '#A89C90' }}>
                    {body || 'Your words will appear here.'}
                  </Typography>
                </Box>
                <Box sx={{ position: 'relative', zIndex: 1 }}><Envelope kind={envelope} open width="100%" /></Box>
              </Box>
            </motion.div>
          ) : (
            <motion.div key="sent" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 }} style={{ textAlign: 'center', paddingTop: 80 }}>
              <CheckCheck size={44} color={colors.gold} />
              <Typography sx={{ mt: 1, fontFamily: fonts.display, fontWeight: 700, fontSize: 28, color: colors.white }}>On its way!</Typography>
            </motion.div>
          )}
        </AnimatePresence>
      </Box>
    </Box>
  );
}

// ——— Sent ———

function SentTab() {
  const { data: sent } = useQuery({ queryKey: ['letters', 'sent'], queryFn: async () => (await api.get<LetterView[]>('/letters/sent')).data });
  if (!sent) return <Skeleton variant="rounded" height={240} sx={{ borderRadius: '22px' }} />;
  if (!sent.length) return <Box sx={{ ...surface, p: 5, textAlign: 'center', color: 'text.secondary' }}>You haven’t sent any letters yet.</Box>;
  return (
    <Box sx={{ ...surface, overflow: 'hidden' }}>
      {sent.map((l, i) => (
        <Box key={l.id} sx={{ display: 'flex', gap: 2, alignItems: 'center', px: { xs: 2, md: 3 }, py: 2, borderTop: i ? '1px solid rgba(245,235,214,.06)' : 'none' }}>
          <Box sx={{ width: 62, flexShrink: 0 }}><Envelope kind={l.envelope} width="100%" /></Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PersonAvatar person={l.to} size={22} />
              <Typography noWrap sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 14 }}>To {l.to.name}</Typography>
              {l.anonymous && <Typography sx={{ fontSize: 11.5, color: colors.gold }}>· secret</Typography>}
            </Box>
            <Typography noWrap sx={{ mt: 0.5, fontSize: 13.5, color: 'text.secondary' }}>{l.body}</Typography>
          </Box>
          <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
            <Typography sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.5, fontSize: 12.5, fontWeight: 600, color: l.readAt ? '#8FD9BC' : 'rgba(245,235,214,.55)' }}>
              {l.readAt ? <><CheckCheck size={14} /> Opened</> : <><Check size={14} /> Delivered</>}
            </Typography>
            <Typography sx={{ fontSize: 11.5, color: 'rgba(245,235,214,.45)' }}>{timeAgo(l.createdAt)}</Typography>
          </Box>
        </Box>
      ))}
    </Box>
  );
}
