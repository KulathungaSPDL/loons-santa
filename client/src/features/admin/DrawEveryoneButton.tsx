import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, CircularProgress, Dialog, Typography } from '@mui/material';
import { Gift, Shuffle } from 'lucide-react';
import type { ExchangeSummary, UserSummary } from '@loons-santa/shared';
import { api, errorMessage } from '@/services/api';
import { useToast } from '@/context/ToastProvider';
import { colors, fonts } from '@/theme/tokens';
import { panel } from './AdminOverview';

/** One click: put the whole active team into Secret Santa and randomly match everyone. */
export function DrawEveryoneButton({ people }: { people: UserSummary[] }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const { data: events, isFetching, isError } = useQuery({
    queryKey: ['exchange', 'admin', 'list'],
    queryFn: async () => (await api.get<ExchangeSummary[]>('/exchange/admin/events')).data,
    enabled: open,
    staleTime: 0,
  });
  const latest = events?.[0];
  const redraw = latest?.status === 'DRAWN';
  const missing = people.filter((p) => !p.address || !p.phone);

  const draw = useMutation({
    mutationFn: async () => (await api.post<ExchangeSummary>('/exchange/admin/draw-everyone', { redraw })).data,
    onSuccess: (e) => {
      setOpen(false);
      toast({ tone: 'success', title: 'Everyone has a Secret Santa! 🎁', body: `${e.participantCount} people were matched and notified.` });
    },
    onError: (err) => toast({ tone: 'error', title: errorMessage(err) }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['exchange'] }),
  });

  return (
    <>
      <Button variant="ruby" startIcon={<Gift size={17} />} disabled={people.length < 3} onClick={() => setOpen(true)}>Find Secret Santas</Button>
      <Dialog open={open} onClose={() => !draw.isPending && setOpen(false)} maxWidth="xs" fullWidth slotProps={{ paper: { sx: { ...panel, background: colors.night2, p: 3, textAlign: 'center' } } }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', color: colors.gold }}><Gift size={40} /></Box>
        <Typography sx={{ mt: 1.5, fontFamily: fonts.display, fontWeight: 700, fontSize: 26, color: colors.white }}>
          {redraw ? 'Match everyone again?' : 'Find everyone’s Secret Santa?'}
        </Typography>
        <Typography sx={{ mt: 1, color: 'text.secondary', fontSize: 14.5 }}>
          All {people.length} active team members will be randomly matched. Each person is notified and sees only the name and contact details of the person they’re buying for.
        </Typography>
        <Box sx={{ display: 'grid', gap: 1, mt: 2, textAlign: 'left' }}>
          {redraw && <Alert severity="warning">Names are already drawn. Matching again gives everyone a new person, even if they’ve already bought a gift.</Alert>}
          {missing.length > 0 && (
            <Alert severity="info">
              No phone or address yet for {missing.slice(0, 3).map((p) => p.name).join(', ')}{missing.length > 3 ? ` and ${missing.length - 3} more` : ''}. You can add them before or after matching.
            </Alert>
          )}
          {isError && <Alert severity="error">Couldn’t check the current Secret Santa. Close this and try again.</Alert>}
        </Box>
        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', mt: 3 }}>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={draw.isPending}>Cancel</Button>
          <Button variant={redraw ? 'ruby' : 'gold'} onClick={() => draw.mutate()} disabled={draw.isPending || isFetching || isError}
            startIcon={draw.isPending || isFetching ? <CircularProgress size={14} /> : <Shuffle size={16} />}>
            {redraw ? 'Match again' : 'Match everyone'}
          </Button>
        </Box>
        <Typography component={Link} to="/admin/secret-santa" sx={{ display: 'inline-block', mt: 2, fontSize: 13, color: colors.goldSoft }}>Leave someone out, or set a budget and date</Typography>
      </Dialog>
    </>
  );
}
