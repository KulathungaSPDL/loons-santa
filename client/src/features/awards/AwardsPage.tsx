import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, CircularProgress, Dialog, Skeleton, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { Anchor, Bug, Coffee, Handshake, Laugh, Lightbulb, Sparkles, Star, Trophy, Vote, type LucideIcon } from 'lucide-react';
import type { AwardCategoryView, AwardsState, PersonSummary } from '@loons-santa/shared';
import { FeaturePage, HeaderStat, rise, surface } from '@/components/common/FeaturePage';
import { PersonAvatar, PersonPicker } from '@/components/common/PersonPicker';
import { api } from '@/services/api';
import { useCountdown } from '@/hooks/useCountdown';
import { useCelebrate, useErrorToast } from '@/hooks/useCelebrate';
import { colors, fonts } from '@/theme/tokens';

const ICONS: Record<string, LucideIcon> = { bug: Bug, coffee: Coffee, sparkles: Sparkles, handshake: Handshake, star: Star, laugh: Laugh, anchor: Anchor, lightbulb: Lightbulb };

export default function AwardsPage() {
  const queryClient = useQueryClient();
  const celebrate = useCelebrate();
  const showError = useErrorToast();
  const { data } = useQuery({ queryKey: ['awards'], queryFn: async () => (await api.get<AwardsState>('/awards')).data });
  const [voting, setVoting] = useState<AwardCategoryView | null>(null);
  const [nominee, setNominee] = useState<PersonSummary | null>(null);

  const vote = useMutation({
    mutationFn: () => api.put(`/awards/${voting!.id}/vote`, { nomineeId: nominee!.id }),
    onSuccess: () => {
      const first = !voting!.myVote;
      setVoting(null);
      queryClient.invalidateQueries({ queryKey: ['awards'] });
      celebrate(first ? 5 : 0, `Voted for ${voting!.title}`);
    },
    onError: showError,
  });

  const voted = data?.categories.filter((c) => c.myVote).length ?? 0;
  const open = (c: AwardCategoryView) => { setVoting(c); setNominee(c.myVote); };

  return (
    <FeaturePage
      overline="Awards Castle"
      title="Loons Christmas Awards"
      description="Vote for this year’s heroes: one colleague per award. You can change your mind until voting closes on Christmas Eve."
      tint="#D8AE61"
      maxWidth={1200}
      aside={data && (
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <HeaderStat label="Your votes" value={`${voted} / ${data.categories.length}`} />
          {!data.revealed && <RevealCountdown at={data.revealAt} />}
        </Box>
      )}
    >
      {data?.revealed && (
        <Box sx={{ ...surface, p: 2.5, mb: 3, display: 'flex', alignItems: 'center', gap: 2, borderColor: 'rgba(216,174,97,.5)' }}>
          <Trophy color={colors.gold} /><Typography sx={{ fontFamily: fonts.ui, fontWeight: 700 }}>The winners are in! Congratulations to every nominee.</Typography>
        </Box>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2, minmax(0,1fr))', lg: 'repeat(4, minmax(0,1fr))' }, gap: 2.5 }}>
        {!data && Array.from({ length: 8 }, (_, i) => <Skeleton key={i} variant="rounded" height={260} sx={{ borderRadius: '22px' }} />)}
        {data?.categories.map((c, i) => {
          const Icon = ICONS[c.icon] ?? Trophy;
          return (
            <motion.div key={c.id} {...rise(0.05 + i * 0.04)}>
              <Box sx={{ ...surface, p: 2.5, height: '100%', display: 'flex', flexDirection: 'column', borderColor: c.myVote ? 'rgba(216,174,97,.45)' : surface.border, transition: 'transform .3s cubic-bezier(.22,1,.36,1)', '&:hover': { transform: 'translateY(-4px)' } }}>
                <Box sx={{ width: 58, height: 58, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'radial-gradient(circle at 35% 30%, #F6E2B3, #D8AE61 55%, #8A652E)', boxShadow: '0 0 0 4px rgba(216,174,97,.15), 0 10px 24px -8px rgba(216,174,97,.6)' }}>
                  <Icon size={26} color={colors.night} strokeWidth={2} />
                </Box>
                <Typography sx={{ mt: 2, fontFamily: fonts.display, fontWeight: 700, fontSize: 24, lineHeight: 1.1, color: colors.white }}>{c.title}</Typography>
                <Typography sx={{ mt: 0.75, fontSize: 13.5, color: 'rgba(245,235,214,.7)', flex: 1 }}>{c.description}</Typography>

                {c.results && (
                  <Box sx={{ mt: 2, p: 1.5, borderRadius: '14px', background: 'rgba(6,12,30,.4)' }}>
                    <Typography sx={{ fontFamily: fonts.ui, fontSize: 10, fontWeight: 700, letterSpacing: '.16em', color: colors.gold, mb: 1 }}>{data.revealed ? 'WINNERS' : 'LIVE TALLY · ADMIN ONLY'}</Typography>
                    {c.results.length === 0 && <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>No votes yet</Typography>}
                    {c.results.map((r, j) => (
                      <Box key={r.nominee.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.4 }}>
                        <Typography sx={{ width: 14, fontSize: 12, color: j === 0 ? colors.goldSoft : 'text.secondary', fontWeight: 700 }}>{j + 1}</Typography>
                        <PersonAvatar person={r.nominee} size={20} />
                        <Typography noWrap sx={{ flex: 1, fontSize: 13 }}>{r.nominee.name}</Typography>
                        <Typography sx={{ fontSize: 12.5, fontWeight: 700, fontFamily: fonts.ui }}>{r.votes}</Typography>
                      </Box>
                    ))}
                  </Box>
                )}

                {c.myVote ? (
                  <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, borderRadius: '14px', background: 'rgba(216,174,97,.1)', border: '1px solid rgba(216,174,97,.25)' }}>
                    <PersonAvatar person={c.myVote} size={30} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontSize: 11, color: colors.gold }}>Your vote</Typography>
                      <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 600 }}>{c.myVote.name}</Typography>
                    </Box>
                    {!data.revealed && <Button size="small" onClick={() => open(c)} sx={{ minHeight: 30, color: colors.goldSoft }}>Change</Button>}
                  </Box>
                ) : (
                  !data.revealed && <Button variant="gold" startIcon={<Vote size={16} />} onClick={() => open(c)} sx={{ mt: 2 }}>Cast your vote</Button>
                )}
              </Box>
            </motion.div>
          );
        })}
      </Box>

      <Dialog open={!!voting} onClose={() => setVoting(null)} maxWidth="xs" fullWidth slotProps={{ paper: { sx: { ...surface, background: colors.night2, p: 3 } } }}>
        {voting && (
          <>
            <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.2em', color: colors.gold }}>VOTE</Typography>
            <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 30, color: colors.white, lineHeight: 1.1 }}>{voting.title}</Typography>
            <Typography sx={{ mt: 0.5, mb: 2.5, fontSize: 14, color: 'text.secondary' }}>{voting.description}</Typography>
            <PersonPicker value={nominee} onChange={setNominee} label="Who deserves it?" />
            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 3 }}>
              <Button variant="ghost" onClick={() => setVoting(null)}>Cancel</Button>
              <Button variant="gold" disabled={!nominee || vote.isPending || nominee.id === voting.myVote?.id} onClick={() => vote.mutate()} startIcon={vote.isPending ? <CircularProgress size={14} sx={{ color: colors.night }} /> : <Vote size={16} />}>
                {voting.myVote ? 'Change vote' : 'Vote'}
              </Button>
            </Box>
          </>
        )}
      </Dialog>
    </FeaturePage>
  );
}

function RevealCountdown({ at }: { at: string }) {
  const { days, hours, minutes } = useCountdown(new Date(at));
  return <HeaderStat label="Voting closes in" value={`${days}d ${hours}h ${minutes}m`} />;
}
