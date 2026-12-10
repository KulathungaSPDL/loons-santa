import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, CircularProgress, Dialog, FormControlLabel, Skeleton, Switch, TextField, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { AlarmClockOff, BookOpen, Check, Coffee, Gem, Gift, HeartHandshake, Pizza, Send, Shirt, ShoppingBag, Sprout, type LucideIcon } from 'lucide-react';
import type { PersonSummary, RewardView, ShopState } from '@loons-santa/shared';
import { FeaturePage, rise, surface } from '@/components/common/FeaturePage';
import { PersonAvatar, PersonPicker } from '@/components/common/PersonPicker';
import { Confetti } from '@/components/animations/Confetti';
import { api } from '@/services/api';
import { useToast } from '@/context/ToastProvider';
import { useErrorToast } from '@/hooks/useCelebrate';
import { ME_KEY } from '@/services/queryKeys';
import { timeAgo } from '@/utils/time';
import { colors, fonts } from '@/theme/tokens';

const ICONS: Record<string, { icon: LucideIcon; color: string }> = {
  coffee: { icon: Coffee, color: '#C98B5B' },
  'alarm-clock-off': { icon: AlarmClockOff, color: '#6FA8E8' },
  sprout: { icon: Sprout, color: '#5FA88A' },
  pizza: { icon: Pizza, color: '#E0794A' },
  shirt: { icon: Shirt, color: '#B93643' },
  'heart-handshake': { icon: HeartHandshake, color: '#E0697A' },
  'book-open': { icon: BookOpen, color: '#8E7AD0' },
  gem: { icon: Gem, color: '#D8AE61' },
};
const iconOf = (name: string) => ICONS[name] ?? { icon: Gift, color: colors.gold };
const MESSAGE_MAX = 200;

type Pending = { reward: RewardView; mode: 'self' | 'gift' };

export default function GiftShopPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const showError = useErrorToast();
  const { data } = useQuery({ queryKey: ['shop'], queryFn: async () => (await api.get<ShopState>('/shop')).data });
  const [pending, setPending] = useState<Pending | null>(null);
  const [to, setTo] = useState<PersonSummary | null>(null);
  const [message, setMessage] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [burst, setBurst] = useState(0);

  const open = (reward: RewardView, mode: Pending['mode']) => { setPending({ reward, mode }); setTo(null); setMessage(''); setAnonymous(false); };
  const close = () => setPending(null);

  const redeem = useMutation({
    mutationFn: async () => {
      const gift = pending!.mode === 'gift';
      const body = gift ? { recipientId: to!.id, message: message.trim() || undefined, anonymous } : {};
      return (await api.post<ShopState>(`/shop/${pending!.reward.id}/redeem`, body)).data;
    },
    onSuccess: (state) => {
      queryClient.setQueryData(['shop'], state);
      queryClient.invalidateQueries({ queryKey: ME_KEY });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      const r = pending!.reward;
      if (pending!.mode === 'gift') toast({ tone: 'success', title: `Gift sent to ${to!.name.split(' ')[0]}! 🎁`, body: anonymous ? 'They’ll see it came from a Secret Santa.' : `They’ll get “${r.title}” from you.` });
      else toast({ tone: 'success', title: `${r.title} claimed!`, body: 'People Ops will be in touch to deliver it.' });
      setPending(null);
      setBurst((b) => b + 1);
    },
    onError: (err) => { showError(err); },
  });

  return (
    <FeaturePage
      overline="Gift Shop · Rewards"
      title="Santa’s Gift Shop"
      description="Spend the Santa points you’ve earned on real rewards, for yourself or as a surprise gift for a colleague. Sign it with your name or send it as a Secret Santa."
      tint="#C46A2F"
      maxWidth={1200}
      aside={
        <Box sx={{ ...surface, borderRadius: '20px', px: 3, py: 2, display: 'flex', alignItems: 'center', gap: 1.5, borderColor: 'rgba(216,174,97,.45)' }}>
          <Box sx={{ width: 44, height: 44, borderRadius: '50%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 35% 30%, ${colors.goldSoft}, ${colors.gold} 60%, #9E7638)` }}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z" fill={colors.night} /></svg>
          </Box>
          <Box>
            <Typography sx={{ fontSize: 12, color: 'rgba(245,235,214,.6)' }}>Your balance</Typography>
            <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800, fontSize: 26, color: colors.white, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>{data ? data.balance.toLocaleString() : '…'}</Typography>
          </Box>
        </Box>
      }
    >
      {burst > 0 && <Confetti key={burst} />}

      {/* Gifts that colleagues sent you */}
      {!!data?.giftsReceived.length && (
        <motion.div {...rise(0.05)}>
          <Box sx={{ ...surface, mb: 3.5, p: { xs: 2.5, md: 3 }, borderColor: 'rgba(216,174,97,.5)', background: 'linear-gradient(135deg, rgba(185,54,67,.28), rgba(16,27,53,.85) 60%)' }}>
            <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 24, md: 28 }, color: colors.white }}>🎁 Gifts for you</Typography>
            <Typography sx={{ fontSize: 13.5, color: 'rgba(245,235,214,.7)', mb: 2 }}>Colleagues spent their Santa points on you. People Ops will deliver them.</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'repeat(2, minmax(0,1fr))' }, gap: 1.5 }}>
              {data.giftsReceived.map((g) => {
                const I = iconOf(g.icon);
                return (
                  <Box key={g.id} sx={{ display: 'flex', gap: 1.5, p: 1.75, borderRadius: '16px', background: 'rgba(6,12,30,.45)', border: '1px solid rgba(245,235,214,.08)' }}>
                    <Box sx={{ width: 46, height: 46, flexShrink: 0, borderRadius: '14px', display: 'grid', placeItems: 'center', background: `linear-gradient(160deg, ${I.color}, ${I.color}AA)` }}><I.icon size={22} color="#fff" /></Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography sx={{ fontWeight: 700, color: colors.white }}>{g.title}</Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.25 }}>
                        {g.from ? <PersonAvatar person={g.from} size={20} /> : <Typography sx={{ fontSize: 15 }}>🎅</Typography>}
                        <Typography sx={{ fontSize: 13, color: colors.goldSoft }}>from {g.from ? g.from.name : 'a Secret Santa'} · {timeAgo(g.createdAt)}</Typography>
                      </Box>
                      {g.message && <Typography sx={{ mt: 0.75, fontFamily: fonts.display, fontStyle: 'italic', fontSize: 16, color: 'rgba(245,235,214,.9)' }}>“{g.message}”</Typography>}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
        </motion.div>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2, minmax(0,1fr))', lg: 'repeat(4, minmax(0,1fr))' }, gap: 2.5 }}>
        {!data && Array.from({ length: 8 }, (_, i) => <Skeleton key={i} variant="rounded" height={300} sx={{ borderRadius: '22px' }} />)}
        {data?.rewards.map((r, i) => {
          const I = iconOf(r.icon);
          const out = r.stockLeft === 0;
          const short = data.balance < r.cost;
          const blocked = out ? 'Out of stock' : short ? `Need ${(r.cost - data.balance).toLocaleString()} more` : null;
          return (
            <motion.div key={r.id} {...rise(0.05 + i * 0.04)}>
              <Box sx={{ ...surface, overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column', opacity: out && !r.claimed ? 0.6 : 1, transition: 'transform .3s cubic-bezier(.22,1,.36,1)', '&:hover': { transform: 'translateY(-4px)' } }}>
                <Box sx={{ position: 'relative', height: 120, display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 60%, ${I.color}55, transparent 70%), linear-gradient(180deg, ${I.color}22, transparent)` }}>
                  <Box aria-hidden sx={{ position: 'absolute', inset: 0, background: `linear-gradient(90deg, transparent calc(50% - 5px), ${colors.gold}33 calc(50% - 5px), ${colors.gold}33 calc(50% + 5px), transparent calc(50% + 5px))` }} />
                  <Box sx={{ position: 'relative', width: 64, height: 64, borderRadius: '20px', display: 'grid', placeItems: 'center', background: `linear-gradient(160deg, ${I.color}, ${I.color}AA)`, boxShadow: `0 14px 30px -10px ${I.color}`, border: '1px solid rgba(255,255,255,.25)' }}>
                    <I.icon size={30} color="#fff" strokeWidth={1.75} />
                  </Box>
                  {r.stockLeft !== null && (
                    <Box sx={{ position: 'absolute', top: 12, right: 12, px: 1, py: 0.25, borderRadius: 999, fontFamily: fonts.ui, fontSize: 11, fontWeight: 700, color: out ? '#F2A9B1' : colors.goldSoft, background: 'rgba(6,12,30,.6)' }}>
                      {out ? 'Sold out' : `${r.stockLeft} left`}
                    </Box>
                  )}
                  {r.claimed && (
                    <Box sx={{ position: 'absolute', top: 12, left: 12, display: 'flex', alignItems: 'center', gap: 0.4, px: 1, py: 0.25, borderRadius: 999, fontFamily: fonts.ui, fontSize: 11, fontWeight: 700, color: '#8FD9BC', background: 'rgba(6,12,30,.6)' }}>
                      <Check size={12} /> Yours
                    </Box>
                  )}
                </Box>
                <Box sx={{ p: 2.5, pt: 2, flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 22, lineHeight: 1.15, color: colors.white }}>{r.title}</Typography>
                  <Typography sx={{ mt: 0.75, fontSize: 13.5, color: 'rgba(245,235,214,.7)', flex: 1 }}>{r.description}</Typography>
                  {r.giftedTo.length > 0 && <Typography sx={{ mt: 1, fontSize: 12, color: colors.goldSoft }}>🎁 You’ve gifted this to {r.giftedTo.length} {r.giftedTo.length === 1 ? 'colleague' : 'colleagues'}</Typography>}
                  <Typography sx={{ mt: 1.5, fontFamily: fonts.ui, fontWeight: 800, fontSize: 17, color: colors.goldSoft }}>{r.cost.toLocaleString()} <Box component="span" sx={{ fontSize: 12, fontWeight: 600, color: 'rgba(245,235,214,.55)' }}>pts</Box></Typography>
                  {blocked ? (
                    <Typography sx={{ mt: 1.25, fontSize: 12.5, fontWeight: 600, color: 'rgba(245,235,214,.5)' }}>{blocked}</Typography>
                  ) : (
                    <Box sx={{ display: 'flex', gap: 1, mt: 1.25 }}>
                      <Button variant="gold" size="small" startIcon={<Gift size={15} />} onClick={() => open(r, 'gift')} sx={{ flex: 1, minHeight: 36 }}>Gift it</Button>
                      {!r.claimed && <Button variant="ghost" size="small" onClick={() => open(r, 'self')} sx={{ flex: 1, minHeight: 36 }}>For me</Button>}
                    </Box>
                  )}
                </Box>
              </Box>
            </motion.div>
          );
        })}
      </Box>

      {/* Your history */}
      {data && (data.giftsSent.length > 0 || data.claims.length > 0) && (
        <Box sx={{ mt: 4, display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: data.giftsSent.length && data.claims.length ? 'repeat(2, minmax(0,1fr))' : 'minmax(0,1fr)' }, gap: 2.5 }}>
          {data.giftsSent.length > 0 && (
            <motion.div {...rise(0.3)}>
              <Box sx={{ ...surface, p: { xs: 2.5, md: 3 }, height: '100%' }}>
                <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.white, mb: 1.5 }}>Gifts you sent</Typography>
                {data.giftsSent.map((g) => (
                  <Box key={g.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.25, borderTop: '1px solid rgba(245,235,214,.06)' }}>
                    <PersonAvatar person={g.to} size={30} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap sx={{ fontSize: 14 }}><b>{g.title}</b> for {g.to.name}</Typography>
                      <Typography noWrap sx={{ fontSize: 12, color: 'rgba(245,235,214,.55)' }}>{g.anonymous ? '🎅 sent as a Secret Santa' : 'signed with your name'}{g.message ? ` · “${g.message}”` : ''}</Typography>
                    </Box>
                    <Typography sx={{ fontSize: 12, color: 'rgba(245,235,214,.45)', whiteSpace: 'nowrap' }}>{timeAgo(g.createdAt)}</Typography>
                  </Box>
                ))}
              </Box>
            </motion.div>
          )}
          {data.claims.length > 0 && (
            <motion.div {...rise(0.34)}>
              <Box sx={{ ...surface, p: { xs: 2.5, md: 3 }, height: '100%' }}>
                <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.white, mb: 1.5 }}>Your claims</Typography>
                {data.claims.map((c) => (
                  <Box key={c.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.25, borderTop: '1px solid rgba(245,235,214,.06)' }}>
                    <ShoppingBag size={18} color={colors.gold} />
                    <Typography sx={{ flex: 1, fontSize: 14 }}>{c.title}</Typography>
                    <Typography sx={{ fontSize: 12.5, color: c.status === 'FULFILLED' ? '#8FD9BC' : colors.goldSoft, fontWeight: 600 }}>{c.status === 'FULFILLED' ? 'Delivered' : 'Being wrapped'}</Typography>
                    <Typography sx={{ fontSize: 12, color: 'rgba(245,235,214,.45)', width: 90, textAlign: 'right' }}>{timeAgo(c.createdAt)}</Typography>
                  </Box>
                ))}
              </Box>
            </motion.div>
          )}
        </Box>
      )}

      {/* Claim / gift dialog */}
      <Dialog open={!!pending} onClose={close} maxWidth={pending?.mode === 'gift' ? 'sm' : 'xs'} fullWidth slotProps={{ paper: { sx: { ...surface, background: colors.night2, p: { xs: 2.5, md: 3 } } } }}>
        {pending && data && (pending.mode === 'self' ? (
          <Box sx={{ textAlign: 'center' }}>
            <Gift size={40} color={colors.gold} style={{ margin: '0 auto' }} />
            <Typography sx={{ mt: 1.5, fontFamily: fonts.display, fontWeight: 700, fontSize: 28, color: colors.white }}>Claim {pending.reward.title}?</Typography>
            <Typography sx={{ mt: 1, color: 'text.secondary' }}>This spends {pending.reward.cost.toLocaleString()} Santa points. You’ll have {(data.balance - pending.reward.cost).toLocaleString()} left.</Typography>
            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', mt: 3 }}>
              <Button variant="ghost" onClick={close}>Not yet</Button>
              <Button variant="gold" onClick={() => redeem.mutate()} disabled={redeem.isPending} startIcon={redeem.isPending ? <CircularProgress size={14} sx={{ color: colors.night }} /> : <Gift size={16} />}>Claim it</Button>
            </Box>
          </Box>
        ) : (
          <GiftForm reward={pending.reward} balance={data.balance} to={to} setTo={setTo} message={message} setMessage={setMessage}
            anonymous={anonymous} setAnonymous={setAnonymous} busy={redeem.isPending} onCancel={close} onSend={() => redeem.mutate()} />
        ))}
      </Dialog>
    </FeaturePage>
  );
}

function GiftForm({ reward, balance, to, setTo, message, setMessage, anonymous, setAnonymous, busy, onCancel, onSend }: {
  reward: RewardView; balance: number; to: PersonSummary | null; setTo: (p: PersonSummary | null) => void; message: string; setMessage: (s: string) => void;
  anonymous: boolean; setAnonymous: (b: boolean) => void; busy: boolean; onCancel: () => void; onSend: () => void;
}) {
  const I = iconOf(reward.icon);
  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Box sx={{ width: 52, height: 52, borderRadius: '16px', display: 'grid', placeItems: 'center', background: `linear-gradient(160deg, ${I.color}, ${I.color}AA)` }}><I.icon size={26} color="#fff" /></Box>
        <Box>
          <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.2em', color: colors.gold }}>SEND A GIFT</Typography>
          <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 28, color: colors.white, lineHeight: 1.1 }}>{reward.title}</Typography>
        </Box>
      </Box>

      <Box sx={{ mt: 2.5, display: 'grid', gap: 2 }}>
        <PersonPicker value={to} onChange={setTo} label="Who is it for?" disabledIds={reward.giftedTo} disabledNote="You’ve already gifted them this one" />
        <TextField label="Gift tag message (optional)" value={message} onChange={(e) => setMessage(e.target.value.slice(0, MESSAGE_MAX))} multiline minRows={2}
          placeholder="Thanks for all the late-night bug hunts! 🐛🎄" helperText={`${message.length} / ${MESSAGE_MAX}`} />
        <FormControlLabel control={<Switch checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />}
          label={<Typography sx={{ fontSize: 14 }}>Send as a <b>Secret Santa</b> (they won’t see your name)</Typography>} />
      </Box>

      {/* gift tag preview */}
      <Box sx={{ mt: 1.5, position: 'relative', p: 2, pl: 3, borderRadius: '14px', background: 'linear-gradient(135deg, #F7EBD3, #EAD6AE)', color: '#3A2A1A', boxShadow: '0 10px 24px -14px rgba(0,0,0,.8)' }}>
        <Box aria-hidden sx={{ position: 'absolute', left: 10, top: '50%', width: 8, height: 8, mt: '-4px', borderRadius: '50%', background: colors.night2 }} />
        <Typography sx={{ fontFamily: fonts.display, fontSize: 15 }}>To: <b>{to?.name ?? '…'}</b></Typography>
        {message.trim() && <Typography sx={{ fontFamily: fonts.display, fontStyle: 'italic', fontSize: 17, my: 0.5 }}>“{message.trim()}”</Typography>}
        <Typography sx={{ fontFamily: fonts.display, fontSize: 15 }}>From: <b>{anonymous ? '🎅 your Secret Santa' : 'you'}</b></Typography>
      </Box>

      <Typography sx={{ mt: 2, fontSize: 13.5, color: 'text.secondary' }}>
        Costs <b>{reward.cost.toLocaleString()}</b> Santa points. You’ll have {(balance - reward.cost).toLocaleString()} left. {to ? `${to.name.split(' ')[0]} gets a notification right away.` : ''}
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 2.5 }}>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button variant="gold" disabled={!to || busy} onClick={onSend} startIcon={busy ? <CircularProgress size={14} sx={{ color: colors.night }} /> : <Send size={16} />}>Send gift</Button>
      </Box>
    </>
  );
}
