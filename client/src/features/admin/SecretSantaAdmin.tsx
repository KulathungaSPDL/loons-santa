import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, ButtonBase, Checkbox, CircularProgress, Dialog, IconButton, InputAdornment, LinearProgress, Skeleton, TextField, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Eye, Gift, Pencil, Plus, RotateCcw, Search, Shuffle, Sparkles, Trash2, Truck, Users } from 'lucide-react';
import type { ExchangeAdminView, ExchangeStatus, ExchangeSummary, UserSummary } from '@loons-santa/shared';
import { api, errorMessage } from '@/services/api';
import { useToast } from '@/context/ToastProvider';
import { PersonAvatar } from '@/components/common/PersonPicker';
import { Confetti } from '@/components/animations/Confetti';
import { USERS_KEY } from '@/services/queryKeys';
import { colors, fonts } from '@/theme/tokens';
import { panel } from './AdminOverview';

const LIST = ['exchange', 'admin', 'list'];
const STATUS: Record<ExchangeStatus, { label: string; color: string }> = {
  DRAFT: { label: 'Choosing people', color: '#8FB3E8' },
  DRAWN: { label: 'Names drawn', color: '#8FD9BC' },
  REVEALED: { label: 'Santas revealed', color: colors.goldSoft },
};

/** Admin: run Secret Santa gift exchanges. Admins never see who gives to whom. */
export default function SecretSantaAdmin() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: events, isPending } = useQuery({ queryKey: LIST, queryFn: async () => (await api.get<ExchangeSummary[]>('/exchange/admin/events')).data });
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  useEffect(() => { if (!selected && events?.length) setSelected(events[0].id); }, [events, selected]);

  const create = useMutation({
    mutationFn: async (body: { name: string; budget: string; exchangeDate: string | null }) => (await api.post<ExchangeSummary>('/exchange/admin/events', body)).data,
    onSuccess: (e) => { queryClient.invalidateQueries({ queryKey: LIST }); setSelected(e.id); setCreating(false); toast({ tone: 'success', title: 'Gift exchange created', body: 'Now choose who takes part.' }); },
    onError: (err) => toast({ tone: 'error', title: errorMessage(err) }),
  });

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 2, flexWrap: 'wrap', mb: 3 }}>
        <Box sx={{ mr: 'auto' }}>
          <Typography sx={{ fontFamily: fonts.ui, fontSize: 12.5, color: 'rgba(245,235,214,.5)' }}>Engagement</Typography>
          <Typography component="h1" sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 32, md: 40 }, color: colors.white, lineHeight: 1.1 }}>Secret Santa</Typography>
          <Typography sx={{ mt: 0.5, color: 'rgba(245,235,214,.6)', fontSize: 14.5, maxWidth: 640 }}>Pick who takes part and draw names. Everyone secretly gets one person to buy for. Not even admins can see the pairs.</Typography>
        </Box>
        <Button variant="gold" startIcon={<Plus size={16} />} onClick={() => setCreating(true)}>New gift exchange</Button>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: '300px minmax(0,1fr)' }, gap: 2.5, alignItems: 'start' }}>
        <Box sx={{ ...panel, p: 1.25, display: 'grid', gap: 0.75 }}>
          {isPending && <Skeleton height={70} />}
          {events?.length === 0 && <Typography sx={{ p: 2, fontSize: 14, color: 'text.secondary' }}>No exchanges yet. Create one to get started.</Typography>}
          {events?.map((e) => (
            <ButtonBase key={e.id} onClick={() => setSelected(e.id)}
              sx={{ display: 'block', textAlign: 'left', p: 1.75, borderRadius: '12px', background: selected === e.id ? 'rgba(216,174,97,.12)' : 'transparent', border: `1px solid ${selected === e.id ? 'rgba(216,174,97,.4)' : 'transparent'}`, '&:hover': { background: 'rgba(245,235,214,.04)' } }}>
              <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 14, color: colors.white }}>{e.name}</Typography>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mt: 0.5 }}>
                <Box sx={{ width: 7, height: 7, borderRadius: '50%', background: STATUS[e.status].color }} />
                <Typography sx={{ fontSize: 12.5, color: 'rgba(245,235,214,.6)' }}>{STATUS[e.status].label} · {e.participantCount} people</Typography>
              </Box>
            </ButtonBase>
          ))}
        </Box>
        {selected ? <ExchangeDetail key={selected} id={selected} onDeleted={() => setSelected(null)} /> : !isPending && <Box sx={{ ...panel, p: 4, textAlign: 'center', color: 'text.secondary' }}>Select or create a gift exchange.</Box>}
      </Box>

      <Dialog open={creating} onClose={() => setCreating(false)} maxWidth="xs" fullWidth slotProps={{ paper: { sx: { ...panel, background: colors.night2, p: 3 } } }}>
        <ExchangeForm submitLabel="Create" busy={create.isPending} onCancel={() => setCreating(false)} onSubmit={(v) => create.mutate(v)} />
      </Dialog>
    </Box>
  );
}

function ExchangeForm({ initial, submitLabel, busy, onSubmit, onCancel }: { initial?: { name: string; budget: string; exchangeDate: string | null }; submitLabel: string; busy: boolean; onSubmit: (v: { name: string; budget: string; exchangeDate: string | null }) => void; onCancel?: () => void }) {
  const [name, setName] = useState(initial?.name ?? `Loons Secret Santa ${new Date().getFullYear()}`);
  const [budget, setBudget] = useState(initial?.budget ?? '');
  const [date, setDate] = useState(initial?.exchangeDate ?? '');
  return (
    <Box component="form" onSubmit={(e) => { e.preventDefault(); onSubmit({ name, budget, exchangeDate: date || null }); }} sx={{ display: 'grid', gap: 2 }}>
      {!initial && <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 26, color: colors.white }}>New gift exchange</Typography>}
      <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} required />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
        <TextField label="Gift budget" placeholder="e.g. LKR 5,000" value={budget} onChange={(e) => setBudget(e.target.value)} />
        <TextField label="Exchange date" type="date" value={date} onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
      </Box>
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
        {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" variant="gold" disabled={busy || name.trim().length < 3}>{submitLabel}</Button>
      </Box>
    </Box>
  );
}

function ExchangeDetail({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const key = ['exchange', 'admin', id];
  const { data: ex } = useQuery({ queryKey: key, queryFn: async () => (await api.get<ExchangeAdminView>(`/exchange/admin/events/${id}`)).data });
  const { data: users = [] } = useQuery({ queryKey: USERS_KEY, queryFn: async () => (await api.get<UserSummary[]>('/users')).data });
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [query, setQuery] = useState('');
  const [confirm, setConfirm] = useState<null | 'draw' | 'reveal' | 'reset' | 'delete'>(null);
  const [drawing, setDrawing] = useState(false);
  const [celebrate, setCelebrate] = useState(0);

  useEffect(() => { if (ex && !picked) setPicked(new Set(ex.participants.map((p) => p.id))); }, [ex, picked]);
  const refresh = () => { queryClient.invalidateQueries({ queryKey: key }); queryClient.invalidateQueries({ queryKey: LIST }); queryClient.invalidateQueries({ queryKey: ['exchange', 'me'] }); };
  const fail = (err: unknown) => toast({ tone: 'error', title: errorMessage(err) });

  const saveDetails = useMutation({ mutationFn: (v: object) => api.patch(`/exchange/admin/events/${id}`, v), onSuccess: () => { refresh(); toast({ tone: 'success', title: 'Details saved' }); }, onError: fail });
  const savePeople = useMutation({ mutationFn: () => api.put(`/exchange/admin/events/${id}/participants`, { userIds: [...(picked ?? [])] }), onSuccess: () => { refresh(); toast({ tone: 'success', title: 'Participants saved' }); }, onError: fail });
  const action = useMutation({
    mutationFn: async (a: 'draw' | 'reveal' | 'reset' | 'delete') => {
      if (a === 'delete') return api.delete(`/exchange/admin/events/${id}`);
      if (a === 'draw') { setDrawing(true); await new Promise((r) => setTimeout(r, 2200)); }
      return api.post(`/exchange/admin/events/${id}/${a}`);
    },
    onSuccess: (_, a) => {
      setConfirm(null);
      setDrawing(false);
      if (a === 'delete') { queryClient.invalidateQueries({ queryKey: LIST }); onDeleted(); return; }
      refresh();
      if (a === 'draw') { setCelebrate((c) => c + 1); toast({ tone: 'success', title: 'Names drawn! 🎁', body: 'Every Santa has been notified to open their gift box.' }); }
      if (a === 'reveal') { setCelebrate((c) => c + 1); toast({ tone: 'success', title: 'Santas revealed! 🎅' }); }
      if (a === 'reset') { setPicked(null); toast({ tone: 'success', title: 'Draw reset', body: 'You can change participants and draw again.' }); }
    },
    onError: (err) => { setDrawing(false); setConfirm(null); fail(err); },
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => !q || [u.name, u.email, u.team].some((f) => f.toLowerCase().includes(q)));
  }, [users, query]);

  if (!ex || !picked) return <Skeleton variant="rounded" height={420} sx={{ borderRadius: '18px' }} />;
  const draft = ex.status === 'DRAFT';
  const dirty = draft && (picked.size !== ex.participants.length || ex.participants.some((p) => !picked.has(p.id)));
  const pct = ex.participantCount ? Math.round((ex.openedCount / ex.participantCount) * 100) : 0;
  const steps = [
    { label: 'Choose people', done: ex.participantCount >= 3 },
    { label: 'Draw names', done: ex.status !== 'DRAFT' },
    { label: 'Missions opened', done: ex.status !== 'DRAFT' && ex.openedCount === ex.participantCount },
    { label: 'Reveal Santas', done: ex.status === 'REVEALED' },
  ];

  return (
    <Box sx={{ display: 'grid', gap: 2.5, minWidth: 0 }}>
      {celebrate > 0 && <Confetti key={celebrate} />}
      {/* Stepper */}
      <Box sx={{ ...panel, p: 2.5, display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 1.5 }}>
        {steps.map((s, i) => (
          <Box key={s.label} sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box sx={{ width: 30, height: 30, flexShrink: 0, borderRadius: '50%', display: 'grid', placeItems: 'center', fontFamily: fonts.ui, fontWeight: 700, fontSize: 13, color: s.done ? colors.night : 'rgba(245,235,214,.6)', background: s.done ? colors.gold : 'rgba(245,235,214,.06)', border: `1px solid ${s.done ? colors.gold : 'rgba(245,235,214,.15)'}` }}>
              {s.done ? <Check size={16} /> : i + 1}
            </Box>
            <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: s.done ? colors.white : 'rgba(245,235,214,.6)' }}>{s.label}</Typography>
          </Box>
        ))}
      </Box>

      {/* Details */}
      <Box sx={{ ...panel, p: 2.5 }}>
        <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.white, mb: 2 }}>Details</Typography>
        <ExchangeForm key={ex.id + ex.name + ex.budget} initial={{ name: ex.name, budget: ex.budget, exchangeDate: ex.exchangeDate?.slice(0, 10) ?? null }} submitLabel="Save details" busy={saveDetails.isPending} onSubmit={(v) => saveDetails.mutate(v)} />
      </Box>

      {draft ? (
        /* Participant picker */
        <Box sx={{ ...panel, overflow: 'hidden' }}>
          <Box sx={{ p: 2.5, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ mr: 'auto' }}>
              <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.white }}>Who’s taking part?</Typography>
              <Typography sx={{ fontSize: 12.5, color: 'rgba(245,235,214,.55)' }}>{picked.size} selected · at least 3 needed</Typography>
            </Box>
            <TextField size="small" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search size={15} /></InputAdornment> } }} sx={{ width: 200, '& .MuiOutlinedInput-root': { borderRadius: '12px' } }} />
            <Button size="small" variant="ghost" onClick={() => setPicked(new Set(users.map((u) => u.id)))}>Select all</Button>
            <Button size="small" variant="ghost" onClick={() => setPicked(new Set())}>Clear</Button>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', xl: '1fr 1fr 1fr' }, gap: 0.75, px: 2.5, pb: 2.5, maxHeight: 360, overflowY: 'auto' }}>
            {filtered.map((u) => {
              const on = picked.has(u.id);
              return (
                <ButtonBase key={u.id} onClick={() => setPicked((s) => { const n = new Set(s); if (on) n.delete(u.id); else n.add(u.id); return n; })}
                  sx={{ justifyContent: 'flex-start', gap: 1.25, p: 1, pr: 1.5, borderRadius: '12px', textAlign: 'left', transition: 'all .2s', background: on ? 'rgba(216,174,97,.1)' : 'rgba(245,235,214,.02)', border: `1px solid ${on ? 'rgba(216,174,97,.45)' : 'rgba(245,235,214,.06)'}` }}>
                  <Checkbox checked={on} size="small" tabIndex={-1} sx={{ p: 0.25, color: 'rgba(245,235,214,.4)', '&.Mui-checked': { color: colors.gold } }} />
                  <PersonAvatar person={u} size={30} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 600, color: colors.white }}>{u.name}</Typography>
                    <Typography noWrap sx={{ fontSize: 11.5, color: 'rgba(245,235,214,.5)' }}>{u.team || u.email}</Typography>
                  </Box>
                </ButtonBase>
              );
            })}
          </Box>
          <Box sx={{ px: 2.5, py: 2, display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center', borderTop: '1px solid rgba(245,235,214,.06)', background: 'rgba(245,235,214,.02)' }}>
            {dirty && <Typography sx={{ fontSize: 13, color: colors.goldSoft, mr: 'auto' }}>Unsaved changes</Typography>}
            <Button variant="ghost" disabled={!dirty || savePeople.isPending} onClick={() => savePeople.mutate()} startIcon={<Users size={16} />} sx={{ ml: dirty ? 0 : 'auto' }}>Save participants</Button>
            <Button variant="gold" disabled={dirty || ex.participantCount < 3} onClick={() => setConfirm('draw')} startIcon={<Shuffle size={16} />}>Draw names</Button>
          </Box>
        </Box>
      ) : (
        /* Progress after the draw */
        <Box sx={{ ...panel, p: 2.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 1 }}>
            <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.white, mr: 'auto' }}>Mission progress</Typography>
            <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, color: colors.goldSoft }}>{ex.openedCount} / {ex.participantCount} opened</Typography>
          </Box>
          <LinearProgress variant="determinate" value={pct} sx={{ height: 8, borderRadius: 999, background: 'rgba(245,235,214,.06)', '& .MuiLinearProgress-bar': { borderRadius: 999, background: `linear-gradient(90deg, #B88E44, ${colors.gold})` } }} />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', xl: '1fr 1fr 1fr' }, gap: 0.75, mt: 2 }}>
            {ex.participants.map((p) => (
              <Box key={p.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1, borderRadius: '12px', background: 'rgba(245,235,214,.03)' }}>
                <PersonAvatar person={p} size={30} />
                <Typography noWrap sx={{ flex: 1, fontSize: 13.5, fontWeight: 600 }}>{p.name}</Typography>
                <Typography sx={{ fontSize: 11.5, fontWeight: 600, color: p.opened ? '#8FD9BC' : 'rgba(245,235,214,.45)' }}>{p.opened ? 'Opened' : 'Not yet'}</Typography>
              </Box>
            ))}
          </Box>
          <Alert severity="info" icon={<Eye size={18} />} sx={{ mt: 2, background: 'rgba(111,168,232,.1)', color: '#CFE3FF', border: '1px solid rgba(111,168,232,.3)', borderRadius: '12px' }}>
            Pairs are private: only each Santa sees their own giftee. You can see who has opened their mission.
          </Alert>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mt: 2, justifyContent: 'flex-end' }}>
            <Button variant="ghost" startIcon={<RotateCcw size={16} />} onClick={() => setConfirm('reset')}>Reset draw</Button>
            {ex.status === 'DRAWN' && <Button variant="gold" startIcon={<Sparkles size={16} />} onClick={() => setConfirm('reveal')}>Reveal all Santas</Button>}
          </Box>
        </Box>
      )}

      <DeliveryPanel ex={ex} onSaved={refresh} />

      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button size="small" startIcon={<Trash2 size={14} />} onClick={() => setConfirm('delete')} sx={{ color: 'rgba(245,235,214,.5)', '&:hover': { color: '#F2A9B1' } }}>Delete this exchange</Button>
      </Box>

      {/* Confirm dialogs (+ shuffle animation while drawing) */}
      <Dialog open={!!confirm} onClose={() => !action.isPending && setConfirm(null)} maxWidth="xs" fullWidth slotProps={{ paper: { sx: { ...panel, background: colors.night2, p: 3, textAlign: 'center' } } }}>
        {confirm === 'draw' && drawing ? (
          <ShuffleAnimation people={ex.participants} />
        ) : confirm && (
          <>
            <Box sx={{ display: 'flex', justifyContent: 'center', color: confirm === 'delete' || confirm === 'reset' ? '#F2A9B1' : colors.gold }}>
              {confirm === 'draw' ? <Gift size={40} /> : confirm === 'reveal' ? <Sparkles size={40} /> : confirm === 'reset' ? <RotateCcw size={40} /> : <Trash2 size={40} />}
            </Box>
            <Typography sx={{ mt: 1.5, fontFamily: fonts.display, fontWeight: 700, fontSize: 26, color: colors.white }}>
              {{ draw: 'Draw names now?', reveal: 'Reveal every Secret Santa?', reset: 'Reset the draw?', delete: 'Delete this exchange?' }[confirm]}
            </Typography>
            <Typography sx={{ mt: 1, color: 'text.secondary', fontSize: 14.5 }}>
              {{
                draw: `${ex.participantCount} people will each get one secret giftee and a notification to open their gift box.`,
                reveal: 'Everyone will see who their Secret Santa was. Do this after gifts have been exchanged.',
                reset: 'All pairs are deleted and missions close. People who already opened theirs will get a new giftee after the next draw.',
                delete: 'The exchange, its participants and pairs are removed permanently.',
              }[confirm]}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', mt: 3 }}>
              <Button variant="ghost" onClick={() => setConfirm(null)} disabled={action.isPending}>Cancel</Button>
              <Button variant={confirm === 'delete' || confirm === 'reset' ? 'ruby' : 'gold'} onClick={() => action.mutate(confirm)} disabled={action.isPending} startIcon={action.isPending ? <CircularProgress size={14} /> : undefined}>
                {{ draw: 'Draw names', reveal: 'Reveal', reset: 'Reset', delete: 'Delete' }[confirm]}
              </Button>
            </Box>
          </>
        )}
      </Dialog>
    </Box>
  );
}

/** Delivery details for every participant (admins can fill gaps). Shown to each person's Santa only. */
function DeliveryPanel({ ex, onSaved }: { ex: ExchangeAdminView; onSaved: () => void }) {
  const toast = useToast();
  const [editing, setEditing] = useState<ExchangeAdminView['participants'][number] | null>(null);
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const missing = ex.participants.filter((p) => !p.address || !p.phone).length;
  const save = useMutation({
    mutationFn: () => api.put(`/exchange/admin/events/${ex.id}/participants/${editing!.id}/delivery`, { address, phone }),
    onSuccess: () => { setEditing(null); onSaved(); toast({ tone: 'success', title: 'Delivery details saved' }); },
    onError: (err) => toast({ tone: 'error', title: errorMessage(err) }),
  });
  const open = (p: ExchangeAdminView['participants'][number]) => { setEditing(p); setAddress(p.address); setPhone(p.phone); };
  if (!ex.participants.length) return null;
  return (
    <Box sx={{ ...panel, overflow: 'hidden' }}>
      <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Truck size={18} color={colors.gold} />
        <Box sx={{ mr: 'auto' }}>
          <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.white }}>Delivery details</Typography>
          <Typography sx={{ fontSize: 12.5, color: missing ? colors.goldSoft : 'rgba(245,235,214,.55)' }}>
            {missing ? `${missing} ${missing === 1 ? 'person is' : 'people are'} missing an address or phone` : 'Everyone has added delivery details'} · each Santa sees only their giftee’s
          </Typography>
        </Box>
      </Box>
      <Box sx={{ display: 'grid', gap: 0 }}>
        {ex.participants.map((p) => (
          <Box key={p.id} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr auto', md: '220px 1fr 170px auto' }, gap: 1.5, alignItems: 'center', px: 2.5, py: 1.25, borderTop: '1px solid rgba(245,235,214,.06)' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
              <PersonAvatar person={p} size={28} />
              <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 600 }}>{p.name}</Typography>
            </Box>
            <Typography sx={{ display: { xs: 'none', md: 'block' }, fontSize: 13, color: p.address ? colors.snow : 'rgba(245,235,214,.4)', fontStyle: p.address ? 'normal' : 'italic', overflowWrap: 'anywhere' }}>{p.address || 'No address'}</Typography>
            <Typography sx={{ display: { xs: 'none', md: 'block' }, fontSize: 13, color: p.phone ? colors.snow : 'rgba(245,235,214,.4)', fontStyle: p.phone ? 'normal' : 'italic' }}>{p.phone || 'No phone'}</Typography>
            <IconButton size="small" aria-label={`Edit delivery details for ${p.name}`} onClick={() => open(p)} sx={{ color: 'rgba(245,235,214,.6)', '&:hover': { color: colors.gold } }}><Pencil size={15} /></IconButton>
          </Box>
        ))}
      </Box>
      <Dialog open={!!editing} onClose={() => setEditing(null)} maxWidth="xs" fullWidth slotProps={{ paper: { sx: { ...panel, background: colors.night2, p: 3 } } }}>
        {editing && (
          <Box component="form" onSubmit={(e) => { e.preventDefault(); save.mutate(); }} sx={{ display: 'grid', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <PersonAvatar person={editing} size={40} />
              <Box>
                <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.2em', color: colors.gold }}>DELIVERY DETAILS</Typography>
                <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 24, color: colors.white }}>{editing.name}</Typography>
              </Box>
            </Box>
            <TextField label="Delivery address" multiline minRows={2} value={address} onChange={(e) => setAddress(e.target.value.slice(0, 300))} />
            <TextField label="Phone number" value={phone} onChange={(e) => setPhone(e.target.value.slice(0, 30))} placeholder="+94 77 123 4567" />
            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
              <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" variant="gold" disabled={save.isPending}>Save</Button>
            </Box>
          </Box>
        )}
      </Dialog>
    </Box>
  );
}

/** Avatars tumbling around a Santa hat while the server draws names. */
function ShuffleAnimation({ people }: { people: ExchangeAdminView['participants'] }) {
  const [order, setOrder] = useState(people);
  useEffect(() => {
    const t = setInterval(() => setOrder((o) => [...o].sort(() => Math.random() - 0.5)), 260);
    return () => clearInterval(t);
  }, []);
  return (
    <Box sx={{ py: 2 }}>
      <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.24em', color: colors.gold }}>SHUFFLING NAMES</Typography>
      <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 26, color: colors.white, mb: 2 }}>The elves are drawing…</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'center', maxWidth: 320, mx: 'auto' }}>
        <AnimatePresence>
          {order.map((p) => (
            <motion.div key={p.id} layout transition={{ type: 'spring', stiffness: 500, damping: 30 }}>
              <PersonAvatar person={p} size={40} />
            </motion.div>
          ))}
        </AnimatePresence>
      </Box>
    </Box>
  );
}
