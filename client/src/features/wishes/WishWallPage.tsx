import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, ButtonBase, CircularProgress, FormControlLabel, IconButton, Skeleton, Switch, TextField, Tooltip, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { EyeOff, Flag, Heart, Send, Sparkles, Target, Camera, Trash2, type LucideIcon } from 'lucide-react';
import { CreateWishSchema, REACTIONS, WISH_KINDS, hasRole, type ReactionType, type WishKind, type WishView } from '@loons-santa/shared';
import { FeaturePage, rise, surface } from '@/components/common/FeaturePage';
import { PersonAvatar } from '@/components/common/PersonPicker';
import { Snowman } from '@/components/characters/Characters';
import { api } from '@/services/api';
import { useMe } from '@/hooks/useMe';
import { useCelebrate, useErrorToast } from '@/hooks/useCelebrate';
import { timeAgo } from '@/utils/time';
import { colors, fonts } from '@/theme/tokens';

const KIND: Record<WishKind, { label: string; icon: LucideIcon; color: string; paper: string; prompt: string }> = {
  WISH: { label: 'Wish', icon: Sparkles, color: '#D8AE61', paper: '#FFF6E2', prompt: 'I wish for…' },
  THANKS: { label: 'Thanks', icon: Heart, color: '#E0697A', paper: '#FFECEE', prompt: 'A big thank-you to…' },
  MEMORY: { label: 'Memory', icon: Camera, color: '#6FA8E8', paper: '#EAF3FF', prompt: 'My favourite moment this year…' },
  GOAL: { label: 'Goal', icon: Target, color: '#5FA88A', paper: '#E8F6EF', prompt: 'Next year I want to…' },
};
const REACTION: Record<ReactionType, { emoji: string; label: string }> = {
  LOVE: { emoji: '❤️', label: 'Love' },
  SANTA: { emoji: '🎅', label: 'Santa approved' },
  SPIRIT: { emoji: '✨', label: 'Christmas spirit' },
  FUNNY: { emoji: '😂', label: 'Funny' },
};

export default function WishWallPage() {
  const me = useMe()!;
  const queryClient = useQueryClient();
  const celebrate = useCelebrate();
  const showError = useErrorToast();
  const [filter, setFilter] = useState<WishKind | 'ALL'>('ALL');
  const [sort, setSort] = useState<'new' | 'popular'>('new');
  const key = ['wishes', filter, sort];
  const { data: wishes, isPending } = useQuery({
    queryKey: key,
    queryFn: async () => (await api.get<WishView[]>('/wishes', { params: { sort, ...(filter !== 'ALL' && { kind: filter }) } })).data,
    refetchInterval: 30_000,
  });

  const [kind, setKind] = useState<WishKind>('WISH');
  const [body, setBody] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [bodyError, setBodyError] = useState<string>();

  const post = useMutation({
    mutationFn: async () => (await api.post<{ wish: WishView; pointsAwarded: number }>('/wishes', { kind, body, anonymous })).data,
    onSuccess: ({ pointsAwarded }) => {
      setBody('');
      queryClient.invalidateQueries({ queryKey: ['wishes'] });
      celebrate(pointsAwarded, 'Your first post today');
    },
    onError: showError,
  });
  const react = useMutation({
    mutationFn: async ({ id, type }: { id: string; type: ReactionType }) => (await api.post<WishView>(`/wishes/${id}/reactions`, { type })).data,
    onMutate: ({ id, type }) => {
      // Optimistic toggle so reactions feel instant.
      queryClient.setQueryData<WishView[]>(key, (xs) => xs?.map((w) => {
        if (w.id !== id) return w;
        const on = w.myReactions.includes(type);
        return { ...w, myReactions: on ? w.myReactions.filter((r) => r !== type) : [...w.myReactions, type], reactions: { ...w.reactions, [type]: w.reactions[type] + (on ? -1 : 1) } };
      }));
    },
    onSuccess: (w) => queryClient.setQueryData<WishView[]>(key, (xs) => xs?.map((x) => (x.id === w.id ? w : x))),
    onError: (err) => { showError(err); queryClient.invalidateQueries({ queryKey: ['wishes'] }); },
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/wishes/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wishes'] }),
    onError: showError,
  });

  const submit = () => {
    const parsed = CreateWishSchema.safeParse({ kind, body, anonymous });
    if (!parsed.success) { setBodyError(parsed.error.issues[0].message); return; }
    setBodyError(undefined);
    post.mutate();
  };
  const canModerate = hasRole(me.role, 'MODERATOR');

  return (
    <FeaturePage
      overline="Christmas Square"
      title="Wish Wall"
      description="Pin a wish, thank a teammate, share a memory or set a goal. Your first post each day earns 10 Santa points."
      tint="#2E6B5E"
      maxWidth={1280}
      aside={<Box sx={{ width: 96, display: { xs: 'none', md: 'block' } }}><Snowman size={999} width="100%" /></Box>}
    >
      {/* Composer */}
      <motion.div {...rise(0.1)}>
        <Box sx={{ ...surface, p: { xs: 2, md: 3 }, mb: 3, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '220px 1fr' }, gap: { xs: 2, md: 3 } }}>
          <Box role="radiogroup" aria-label="Post type" sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(4, 1fr)', md: '1fr' }, gap: 1 }}>
            {WISH_KINDS.map((k) => {
              const K = KIND[k];
              const active = kind === k;
              return (
                <ButtonBase key={k} role="radio" aria-checked={active} onClick={() => setKind(k)}
                  sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 1, justifyContent: { md: 'flex-start' }, px: 1.5, py: { xs: 1, md: 1.25 }, borderRadius: '14px', fontFamily: fonts.ui, fontWeight: 600, fontSize: 13.5, transition: 'all .2s', color: active ? colors.white : 'rgba(245,235,214,.7)', background: active ? `${K.color}26` : 'rgba(245,235,214,.03)', border: `1px solid ${active ? `${K.color}88` : 'rgba(245,235,214,.07)'}` }}>
                  <K.icon size={17} color={K.color} />{K.label}
                </ButtonBase>
              );
            })}
          </Box>
          <Box>
            <TextField
              fullWidth multiline minRows={3} placeholder={KIND[kind].prompt} value={body}
              onChange={(e) => setBody(e.target.value.slice(0, 280))} error={!!bodyError}
              helperText={bodyError ?? `${body.length} / 280`}
              sx={{ '& .MuiFormHelperText-root': { textAlign: bodyError ? 'left' : 'right' } }}
            />
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1, flexWrap: 'wrap' }}>
              <FormControlLabel control={<Switch checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} color="primary" />} label={<Typography sx={{ fontSize: 14 }}>Post as a secret elf</Typography>} />
              <Button variant="gold" onClick={submit} disabled={post.isPending || !body.trim()} startIcon={post.isPending ? <CircularProgress size={16} sx={{ color: colors.night }} /> : <Send size={16} />} sx={{ ml: 'auto' }}>
                Pin it to the wall
              </Button>
            </Box>
          </Box>
        </Box>
      </motion.div>

      {/* Filters */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 3, alignItems: 'center' }}>
        {(['ALL', ...WISH_KINDS] as const).map((k) => (
          <ButtonBase key={k} onClick={() => setFilter(k)} sx={pill(filter === k)}>{k === 'ALL' ? 'Everything' : KIND[k].label}</ButtonBase>
        ))}
        <Box sx={{ ml: 'auto', display: 'flex', p: 0.5, borderRadius: 999, background: 'rgba(245,235,214,.05)' }}>
          {(['new', 'popular'] as const).map((s) => (
            <ButtonBase key={s} onClick={() => setSort(s)} sx={{ px: 1.75, height: 30, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 600, fontSize: 12.5, color: sort === s ? colors.night : 'rgba(245,235,214,.7)', background: sort === s ? colors.gold : 'transparent', transition: 'all .2s' }}>
              {s === 'new' ? 'Newest' : 'Most loved'}
            </ButtonBase>
          ))}
        </Box>
      </Box>

      {/* Wall */}
      <Box sx={{ columnCount: { xs: 1, sm: 2, lg: 3 }, columnGap: '20px' }}>
        {isPending && Array.from({ length: 6 }, (_, i) => <Skeleton key={i} variant="rounded" height={160 + (i % 3) * 40} sx={{ mb: 2.5, borderRadius: '18px', breakInside: 'avoid' }} />)}
        <AnimatePresence initial={false}>
          {wishes?.map((w, i) => {
            const K = KIND[w.kind];
            const tilt = ((i * 37) % 5) - 2;
            return (
              <motion.div key={w.id} layout initial={{ opacity: 0, y: -20, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} style={{ breakInside: 'avoid', marginBottom: 22 }}>
                <Box sx={{ position: 'relative', pt: 1.5, transform: `rotate(${tilt * 0.4}deg)`, transition: 'transform .35s cubic-bezier(.22,1,.36,1)', '&:hover': { transform: 'rotate(0deg) translateY(-3px)' } }}>
                  {/* pin */}
                  <Box aria-hidden sx={{ position: 'absolute', top: 2, left: '50%', ml: '-9px', width: 18, height: 18, borderRadius: '50%', zIndex: 1, background: `radial-gradient(circle at 35% 30%, #fff, ${K.color} 45%, #00000066)`, boxShadow: '0 3px 5px rgba(0,0,0,.4)' }} />
                  <Box sx={{ borderRadius: '6px 6px 18px 18px', p: 2.25, pt: 2.5, background: `linear-gradient(180deg, ${K.paper}, ${K.paper}F2)`, color: '#2A2320', boxShadow: '0 18px 36px -18px rgba(0,0,0,.8), 0 2px 0 rgba(0,0,0,.05)' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1.25 }}>
                      <K.icon size={14} color={K.color} />
                      <Typography sx={{ fontFamily: fonts.ui, fontSize: 10.5, fontWeight: 700, letterSpacing: '.16em', textTransform: 'uppercase', color: K.color, filter: 'brightness(.8)' }}>{K.label}</Typography>
                      <Typography sx={{ ml: 'auto', fontSize: 11.5, color: '#7A6E66' }}>{timeAgo(w.createdAt)}</Typography>
                    </Box>
                    <Typography sx={{ fontFamily: fonts.display, fontSize: 21, lineHeight: 1.3, fontWeight: 600, overflowWrap: 'anywhere' }}>{w.body}</Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 2 }}>
                      {w.author ? <PersonAvatar person={w.author} size={24} /> : <Box sx={{ width: 24, height: 24, borderRadius: '50%', display: 'grid', placeItems: 'center', background: '#2A2320', color: '#F5EBD6' }}><EyeOff size={12} /></Box>}
                      <Typography sx={{ fontSize: 13, fontWeight: 600, color: '#4A403A' }}>{w.author ? (w.mine ? 'You' : w.author.name) : w.mine ? 'You (as a secret elf)' : 'A secret elf'}</Typography>
                      {(w.mine || canModerate) && (
                        <Tooltip title={w.mine ? 'Delete' : 'Hide (moderator)'}>
                          <IconButton size="small" aria-label={w.mine ? 'Delete post' : 'Hide post'} onClick={() => remove.mutate(w.id)} sx={{ ml: 'auto', color: '#8A7E76', '&:hover': { color: colors.ruby } }}>
                            {w.mine ? <Trash2 size={15} /> : <Flag size={15} />}
                          </IconButton>
                        </Tooltip>
                      )}
                    </Box>
                    <Box sx={{ display: 'flex', gap: 0.75, mt: 1.5, flexWrap: 'wrap' }}>
                      {REACTIONS.map((r) => {
                        const on = w.myReactions.includes(r);
                        return (
                          <Tooltip key={r} title={REACTION[r].label}>
                            <ButtonBase aria-pressed={on} aria-label={`${REACTION[r].label}: ${w.reactions[r]}`} onClick={() => react.mutate({ id: w.id, type: r })}
                              sx={{ px: 1, height: 30, borderRadius: 999, gap: 0.5, fontSize: 13, fontFamily: fonts.ui, fontWeight: 700, color: '#3A322D', background: on ? `${K.color}33` : 'rgba(42,35,32,.06)', border: `1px solid ${on ? K.color : 'transparent'}`, transition: 'all .2s', '&:hover': { background: `${K.color}22` }, '&:active': { transform: 'scale(.92)' } }}>
                              <span style={{ fontSize: 15 }}>{REACTION[r].emoji}</span>{w.reactions[r] > 0 && w.reactions[r]}
                            </ButtonBase>
                          </Tooltip>
                        );
                      })}
                    </Box>
                  </Box>
                </Box>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </Box>
      {wishes?.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 8, color: 'text.secondary' }}>
          <Typography sx={{ fontFamily: fonts.display, fontSize: 26, color: colors.white }}>The wall is waiting</Typography>
          <Typography>Be the first to pin something here.</Typography>
        </Box>
      )}
    </FeaturePage>
  );
}

const pill = (active: boolean) => ({
  px: 1.75, height: 34, borderRadius: 999, fontFamily: fonts.ui, fontSize: 13, fontWeight: 600, transition: 'all .2s',
  color: active ? colors.night : 'rgba(245,235,214,.75)', background: active ? colors.gold : 'rgba(245,235,214,.05)',
  border: `1px solid ${active ? colors.gold : 'rgba(245,235,214,.08)'}`, '&:hover': { color: active ? colors.night : colors.white },
});
