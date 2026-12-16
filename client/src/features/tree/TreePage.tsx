import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, ButtonBase, CircularProgress, IconButton, LinearProgress, Popover, TextField, Tooltip, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Sparkles, Trash2 } from 'lucide-react';
import { CreateOrnamentSchema, MAX_ORNAMENTS_PER_PERSON, ORNAMENT_COLORS, ORNAMENT_SHAPES, hasRole, type OrnamentShape, type OrnamentView, type TreeState } from '@loons-santa/shared';
import { FeaturePage, HeaderStat, rise, surface } from '@/components/common/FeaturePage';
import { Confetti } from '@/components/animations/Confetti';
import { api } from '@/services/api';
import { useMe } from '@/hooks/useMe';
import { useCelebrate, useErrorToast } from '@/hooks/useCelebrate';
import { timeAgo } from '@/utils/time';
import { colors, fonts } from '@/theme/tokens';
import { OrnamentGlyph } from './OrnamentGlyph';
import { MagicTree } from './MagicTree';
import { TREE_H, TREE_W, slotPosition } from './slots';

const KEY = ['tree'];
const SHAPE_NAMES: Record<OrnamentShape, string> = { ball: 'Bauble', star: 'Star', bell: 'Bell', heart: 'Heart', snowflake: 'Snowflake' };

export default function TreePage() {
  const me = useMe()!;
  const queryClient = useQueryClient();
  const celebrate = useCelebrate();
  const showError = useErrorToast();
  const { data } = useQuery({ queryKey: KEY, queryFn: async () => (await api.get<TreeState>('/tree')).data, refetchInterval: 30_000 });

  const [shape, setShape] = useState<OrnamentShape>('ball');
  const [color, setColor] = useState<string>(ORNAMENT_COLORS[0]);
  const [message, setMessage] = useState('');
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const [open, setOpen] = useState<{ el: HTMLElement; o: OrnamentView } | null>(null);

  // The tree is taller than most screens: bring a newly hung ornament into view.
  const freshRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (justAdded) freshRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [justAdded]);

  const hang = useMutation({
    mutationFn: async () => (await api.post<{ ornament: OrnamentView; pointsAwarded: number }>('/tree/ornaments', CreateOrnamentSchema.parse({ shape, color, message }))).data,
    onSuccess: ({ ornament, pointsAwarded }) => {
      queryClient.setQueryData<TreeState>(KEY, (s) => s && { ...s, ornaments: [...s.ornaments, ornament], myCount: s.myCount + 1, stats: { ...s.stats, ornaments: s.stats.ornaments + 1 } });
      queryClient.invalidateQueries({ queryKey: KEY });
      setJustAdded(ornament.id);
      setBurst((b) => b + 1);
      setMessage('');
      celebrate(pointsAwarded, 'Your first ornament is on the tree!');
    },
    onError: showError,
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/tree/ornaments/${id}`),
    onSuccess: () => { setOpen(null); queryClient.invalidateQueries({ queryKey: KEY }); },
    onError: showError,
  });

  const mine = data?.ornaments.filter((o) => o.mine) ?? [];
  const full = (data?.myCount ?? 0) >= MAX_ORNAMENTS_PER_PERSON;
  const pct = data ? Math.round((data.stats.participants / Math.max(1, data.stats.employees)) * 100) : 0;
  const canModerate = hasRole(me.role, 'MODERATOR');

  return (
    <FeaturePage
      overline="Company Christmas Tree"
      title="Magic Tree"
      description="Design an ornament, add a wish and hang it on the Loons tree for everyone to see."
      tint="#2E6B5E"
      maxWidth={1440}
      aside={data && (
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <HeaderStat label="Ornaments" value={data.stats.ornaments} />
          <HeaderStat label="Loons joined" value={`${pct}%`} />
        </Box>
      )}
    >
      {burst > 0 && <Confetti key={burst} origin={{ x: 40, y: 45 }} />}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1fr) 350px', lg: 'minmax(0,1fr) 400px' }, gap: { xs: 3, md: 3, lg: 4 }, alignItems: 'start' }}>
        {/* ——— The tree ——— */}
        <motion.div {...rise(0.1)}>
          {/* Edge to edge on phones, up to 880px wide on desktop. */}
          <Box sx={{ position: 'relative', maxWidth: 880, mx: { xs: -2, md: 'auto' }, aspectRatio: `${TREE_W} / ${TREE_H}` }}>
            <Box sx={{ position: 'absolute', inset: 0 }}><MagicTree /></Box>
            {data?.ornaments.map((o) => {
              const p = slotPosition(o.slot);
              const fresh = o.id === justAdded;
              return (
                <Tooltip key={o.id} title={<><b>{o.mine ? 'Your ornament' : o.author.name}</b>{o.message && <><br />“{o.message}”</>}</>} placement="top" arrow>
                  <ButtonBase
                    ref={fresh ? freshRef : undefined}
                    aria-label={`${SHAPE_NAMES[o.shape]} by ${o.author.name}${o.message ? `: ${o.message}` : ''}`}
                    onClick={(e) => setOpen({ el: e.currentTarget, o })}
                    sx={{ position: 'absolute', left: `${(p.x / TREE_W) * 100}%`, top: `${(p.y / TREE_H) * 100}%`, width: { xs: '7.4%', md: '6.4%' }, transform: 'translate(-50%, -30%)', borderRadius: '50%', zIndex: fresh ? 3 : 1, '&:hover > div, &:focus-visible > div': { transform: 'scale(1.35)' }, '&:focus-visible': { outline: `2px solid ${colors.goldSoft}` } }}
                  >
                    <motion.div
                      initial={fresh ? { y: -520, scale: 2.4, rotate: -40, opacity: 0 } : { opacity: 0, scale: 0.4 }}
                      animate={{ y: 0, scale: 1, rotate: 0, opacity: 1 }}
                      transition={fresh ? { type: 'spring', stiffness: 70, damping: 11, mass: 1.2 } : { duration: 0.5, delay: (o.slot % 20) * 0.03 }}
                      style={{ width: '100%', transformOrigin: '50% 0', transition: 'transform .25s', filter: o.mine ? `drop-shadow(0 0 8px ${o.color})` : 'drop-shadow(0 4px 6px rgba(0,0,0,.4))' }}
                    >
                      <Box className="ls-sway" sx={{ animationDelay: `${-(o.slot % 7) * 0.6}s` }}>
                        <OrnamentGlyph shape={o.shape} color={o.color} size="fill" />
                      </Box>
                    </motion.div>
                  </ButtonBase>
                </Tooltip>
              );
            })}
          </Box>
        </motion.div>

        {/* ——— Workshop ——— */}
        <Box sx={{ display: 'grid', gap: 2.5, position: { md: 'sticky' }, top: { md: 96 } }}>
          <motion.div {...rise(0.2)}>
            <Box sx={{ ...surface, p: { xs: 2.5, md: 3.5 } }}>
              <Typography sx={{ fontFamily: fonts.ui, fontSize: 10.5, fontWeight: 600, letterSpacing: '.24em', color: colors.gold }}>ORNAMENT WORKSHOP</Typography>
              <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 28, color: colors.white, mb: 2.5 }}>Make your ornament</Typography>

              <Box sx={{ display: 'grid', gridTemplateColumns: '96px 1fr', gap: 2.25, alignItems: 'center', mb: 2.5 }}>
                <Box sx={{ height: 140, borderRadius: '18px', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 45%, ${color}38, rgba(6,12,30,.5) 70%)`, border: '1px solid rgba(245,235,214,.08)' }}>
                  <AnimatePresence mode="wait">
                    <motion.div key={shape + color} initial={{ scale: 0.6, rotate: -15, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }}>
                      <Box className="ls-sway"><OrnamentGlyph shape={shape} color={color} size={70} /></Box>
                    </motion.div>
                  </AnimatePresence>
                </Box>
                <Box>
                  <Label>Shape</Label>
                  <Box role="radiogroup" aria-label="Shape" sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 1.5 }}>
                    {ORNAMENT_SHAPES.map((s) => (
                      <Tooltip key={s} title={SHAPE_NAMES[s]}>
                        <ButtonBase role="radio" aria-checked={shape === s} aria-label={SHAPE_NAMES[s]} onClick={() => setShape(s)} sx={chip(shape === s)}>
                          <OrnamentGlyph shape={s} color={shape === s ? color : '#8C97AE'} size={22} />
                        </ButtonBase>
                      </Tooltip>
                    ))}
                  </Box>
                  <Label>Colour</Label>
                  <Box role="radiogroup" aria-label="Colour" sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                    {ORNAMENT_COLORS.map((c) => (
                      <ButtonBase key={c} role="radio" aria-checked={color === c} aria-label={`Colour ${c}`} onClick={() => setColor(c)}
                        sx={{ width: 24, height: 24, borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, #fff8, ${c} 55%)`, boxShadow: color === c ? `0 0 0 2px ${colors.night}, 0 0 0 4px ${colors.gold}` : 'inset 0 0 0 1px rgba(255,255,255,.2)', transition: 'transform .2s', '&:hover': { transform: 'scale(1.12)' } }} />
                    ))}
                  </Box>
                </Box>
              </Box>

              <TextField fullWidth label="Your wish (optional)" placeholder="e.g. Peace, cake and green builds" value={message} onChange={(e) => setMessage(e.target.value.slice(0, 80))} helperText={`${message.length} / 80`} sx={{ '& .MuiFormHelperText-root': { textAlign: 'right' } }} />
              <Button
                fullWidth variant="gold" disabled={full || hang.isPending} onClick={() => hang.mutate()}
                startIcon={hang.isPending ? <CircularProgress size={16} sx={{ color: colors.night }} /> : <Sparkles size={18} />}
                sx={{ mt: 2, minHeight: 50 }}
              >
                {full ? `You’ve hung all ${MAX_ORNAMENTS_PER_PERSON} ornaments` : 'Hang it on the tree'}
              </Button>
              <Typography sx={{ mt: 1.25, textAlign: 'center', fontSize: 12.5, color: 'rgba(245,235,214,.55)' }}>
                {data ? `${data.myCount} of ${MAX_ORNAMENTS_PER_PERSON} ornaments used · your first one earns 30 Santa points` : ' '}
              </Typography>
            </Box>
          </motion.div>

          <motion.div {...rise(0.28)}>
            <Box sx={{ ...surface, p: { xs: 2.5, md: 3 } }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 1 }}>
                <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.white }}>Village participation</Typography>
                <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.goldSoft }}>{pct}%</Typography>
              </Box>
              <LinearProgress variant="determinate" value={pct} sx={{ height: 8, borderRadius: 999, background: 'rgba(245,235,214,.06)', '& .MuiLinearProgress-bar': { borderRadius: 999, background: `linear-gradient(90deg, #B88E44, ${colors.gold})` } }} />
              <Typography sx={{ mt: 1, fontSize: 12.5, color: 'rgba(245,235,214,.55)' }}>{data ? `${data.stats.participants} of ${data.stats.employees} Loons have decorated the tree` : ' '}</Typography>

              {mine.length > 0 && (
                <>
                  <Typography sx={{ mt: 2.5, mb: 1, fontFamily: fonts.ui, fontWeight: 700, fontSize: 13.5 }}>Your ornaments</Typography>
                  <Box sx={{ display: 'grid', gap: 1 }}>
                    {mine.map((o) => (
                      <Box key={o.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1, pr: 0.5, borderRadius: '14px', background: 'rgba(245,235,214,.03)', border: '1px solid rgba(245,235,214,.06)' }}>
                        <OrnamentGlyph shape={o.shape} color={o.color} size={26} />
                        <Typography sx={{ flex: 1, minWidth: 0, fontSize: 13.5, color: o.message ? colors.snow : 'text.secondary', fontStyle: o.message ? 'normal' : 'italic' }} noWrap>{o.message || 'No wish'}</Typography>
                        <Tooltip title="Take it off the tree"><IconButton size="small" aria-label="Remove ornament" onClick={() => remove.mutate(o.id)} sx={{ color: 'rgba(245,235,214,.5)', '&:hover': { color: '#F2A9B1' } }}><Trash2 size={16} /></IconButton></Tooltip>
                      </Box>
                    ))}
                  </Box>
                </>
              )}
            </Box>
          </motion.div>
        </Box>
      </Box>

      <Popover open={!!open} anchorEl={open?.el} onClose={() => setOpen(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        slotProps={{ paper: { sx: { ...surface, background: 'rgba(16,27,53,.96)', p: 2, width: 260, mt: 1 } } }}>
        {open && (
          <Box>
            <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
              <OrnamentGlyph shape={open.o.shape} color={open.o.color} size={34} />
              <Box>
                <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 14 }}>{open.o.mine ? 'Your ornament' : open.o.author.name}</Typography>
                <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{SHAPE_NAMES[open.o.shape]} · {timeAgo(open.o.createdAt)}</Typography>
              </Box>
            </Box>
            {open.o.message && <Typography sx={{ mt: 1.5, fontSize: 14, fontStyle: 'italic' }}>“{open.o.message}”</Typography>}
            {(open.o.mine || canModerate) && (
              <Button size="small" variant="ghost" startIcon={<Trash2 size={14} />} onClick={() => remove.mutate(open.o.id)} disabled={remove.isPending} sx={{ mt: 2, minHeight: 34 }}>
                {open.o.mine ? 'Take it off' : 'Remove (moderator)'}
              </Button>
            )}
          </Box>
        )}
      </Popover>
    </FeaturePage>
  );
}

const Label = ({ children }: { children: string }) => <Typography sx={{ fontSize: 12, fontWeight: 600, color: 'rgba(245,235,214,.6)', mb: 0.75 }}>{children}</Typography>;
const chip = (active: boolean) => ({
  width: 40, height: 40, borderRadius: '12px', display: 'grid', placeItems: 'center',
  background: active ? 'rgba(216,174,97,.16)' : 'rgba(245,235,214,.04)', border: `1px solid ${active ? 'rgba(216,174,97,.6)' : 'rgba(245,235,214,.08)'}`,
  transition: 'all .2s', '&:hover': { borderColor: 'rgba(216,174,97,.45)' },
});
