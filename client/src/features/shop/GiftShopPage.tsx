import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, CircularProgress, Dialog, Skeleton, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { AlarmClockOff, BookOpen, Check, Coffee, Gem, Gift, HeartHandshake, Pizza, Shirt, ShoppingBag, Sprout, type LucideIcon } from 'lucide-react';
import type { RewardView, ShopState } from '@loons-santa/shared';
import { FeaturePage, rise, surface } from '@/components/common/FeaturePage';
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

export default function GiftShopPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const showError = useErrorToast();
  const { data } = useQuery({ queryKey: ['shop'], queryFn: async () => (await api.get<ShopState>('/shop')).data });
  const [confirm, setConfirm] = useState<RewardView | null>(null);
  const [burst, setBurst] = useState(0);

  const redeem = useMutation({
    mutationFn: async (id: string) => (await api.post<ShopState>(`/shop/${id}/redeem`)).data,
    onSuccess: (state) => {
      queryClient.setQueryData(['shop'], state);
      queryClient.invalidateQueries({ queryKey: ME_KEY });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast({ tone: 'success', title: `${confirm?.title} claimed!`, body: 'People Ops will be in touch to deliver it.' });
      setConfirm(null);
      setBurst((b) => b + 1);
    },
    onError: (err) => { showError(err); setConfirm(null); },
  });

  return (
    <FeaturePage
      overline="Gift Shop · Rewards"
      title="Santa’s Gift Shop"
      description="Trade your Santa points for real rewards. Each reward can be claimed once per person."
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
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2, minmax(0,1fr))', lg: 'repeat(4, minmax(0,1fr))' }, gap: 2.5 }}>
        {!data && Array.from({ length: 8 }, (_, i) => <Skeleton key={i} variant="rounded" height={280} sx={{ borderRadius: '22px' }} />)}
        {data?.rewards.map((r, i) => {
          const I = ICONS[r.icon] ?? { icon: Gift, color: colors.gold };
          const out = r.stockLeft === 0;
          const short = data.balance < r.cost;
          const reason = r.claimed ? 'Claimed' : out ? 'Out of stock' : short ? `Need ${(r.cost - data.balance).toLocaleString()} more` : null;
          return (
            <motion.div key={r.id} {...rise(0.05 + i * 0.04)}>
              <Box sx={{ ...surface, overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column', opacity: out && !r.claimed ? 0.6 : 1, transition: 'transform .3s cubic-bezier(.22,1,.36,1)', '&:hover': { transform: 'translateY(-4px)' } }}>
                <Box sx={{ position: 'relative', height: 120, display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 60%, ${I.color}55, transparent 70%), linear-gradient(180deg, ${I.color}22, transparent)` }}>
                  {/* ribbon */}
                  <Box aria-hidden sx={{ position: 'absolute', inset: 0, background: `linear-gradient(90deg, transparent calc(50% - 5px), ${colors.gold}33 calc(50% - 5px), ${colors.gold}33 calc(50% + 5px), transparent calc(50% + 5px))` }} />
                  <Box sx={{ position: 'relative', width: 64, height: 64, borderRadius: '20px', display: 'grid', placeItems: 'center', background: `linear-gradient(160deg, ${I.color}, ${I.color}AA)`, boxShadow: `0 14px 30px -10px ${I.color}`, border: '1px solid rgba(255,255,255,.25)' }}>
                    <I.icon size={30} color="#fff" strokeWidth={1.75} />
                  </Box>
                  {r.stockLeft !== null && !r.claimed && (
                    <Box sx={{ position: 'absolute', top: 12, right: 12, px: 1, py: 0.25, borderRadius: 999, fontFamily: fonts.ui, fontSize: 11, fontWeight: 700, color: out ? '#F2A9B1' : colors.goldSoft, background: 'rgba(6,12,30,.6)' }}>
                      {out ? 'Sold out' : `${r.stockLeft} left`}
                    </Box>
                  )}
                </Box>
                <Box sx={{ p: 2.5, pt: 2, flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 22, lineHeight: 1.15, color: colors.white }}>{r.title}</Typography>
                  <Typography sx={{ mt: 0.75, fontSize: 13.5, color: 'rgba(245,235,214,.7)', flex: 1 }}>{r.description}</Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mt: 2 }}>
                    <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800, fontSize: 17, color: colors.goldSoft, whiteSpace: 'nowrap' }}>{r.cost.toLocaleString()} <Box component="span" sx={{ fontSize: 12, fontWeight: 600, color: 'rgba(245,235,214,.55)' }}>pts</Box></Typography>
                    {r.claimed ? (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontFamily: fonts.ui, fontSize: 13, fontWeight: 700, color: '#8FD9BC' }}><Check size={16} /> Claimed</Box>
                    ) : reason ? (
                      <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: 'rgba(245,235,214,.5)', textAlign: 'right' }}>{reason}</Typography>
                    ) : (
                      <Button variant="gold" size="small" onClick={() => setConfirm(r)} sx={{ minHeight: 36 }}>Redeem</Button>
                    )}
                  </Box>
                </Box>
              </Box>
            </motion.div>
          );
        })}
      </Box>

      {!!data?.claims.length && (
        <motion.div {...rise(0.3)}>
          <Box sx={{ ...surface, mt: 4, p: { xs: 2.5, md: 3 } }}>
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

      <Dialog open={!!confirm} onClose={() => setConfirm(null)} maxWidth="xs" fullWidth slotProps={{ paper: { sx: { ...surface, background: colors.night2, p: 3, textAlign: 'center' } } }}>
        {confirm && data && (
          <>
            <Gift size={40} color={colors.gold} style={{ margin: '0 auto' }} />
            <Typography sx={{ mt: 1.5, fontFamily: fonts.display, fontWeight: 700, fontSize: 28, color: colors.white }}>Claim {confirm.title}?</Typography>
            <Typography sx={{ mt: 1, color: 'text.secondary' }}>This spends {confirm.cost.toLocaleString()} Santa points. You’ll have {(data.balance - confirm.cost).toLocaleString()} left.</Typography>
            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', mt: 3 }}>
              <Button variant="ghost" onClick={() => setConfirm(null)}>Not yet</Button>
              <Button variant="gold" onClick={() => redeem.mutate(confirm.id)} disabled={redeem.isPending} startIcon={redeem.isPending ? <CircularProgress size={14} sx={{ color: colors.night }} /> : <Gift size={16} />}>Claim it</Button>
            </Box>
          </>
        )}
      </Dialog>
    </FeaturePage>
  );
}
