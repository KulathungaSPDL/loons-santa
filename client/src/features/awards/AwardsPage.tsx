import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, CircularProgress, Dialog, Skeleton, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import {
  Bug, Check, Clock, Code, Flame, GitPullRequest, GraduationCap, Handshake, Palette, PartyPopper, Rocket, ServerCog, ShieldCheck,
  Sparkles, Star, Trophy, Vote, type LucideIcon,
} from 'lucide-react';
import { AWARD_TRACKS, awardTrackOf, type AwardCategoryView, type AwardsState, type AwardTrack, type PersonSummary } from '@loons-santa/shared';
import { FeaturePage, rise, surface } from '@/components/common/FeaturePage';
import { PersonAvatar, PersonPicker } from '@/components/common/PersonPicker';
import { api } from '@/services/api';
import { useMe } from '@/hooks/useMe';
import { useCountdown } from '@/hooks/useCountdown';
import { useCelebrate, useErrorToast } from '@/hooks/useCelebrate';
import { colors, fonts } from '@/theme/tokens';

const ICONS: Record<string, LucideIcon> = {
  bug: Bug, code: Code, 'git-pull-request': GitPullRequest, rocket: Rocket, flame: Flame, 'shield-check': ShieldCheck,
  'server-cog': ServerCog, palette: Palette, 'graduation-cap': GraduationCap, star: Star, handshake: Handshake, sparkles: Sparkles,
};

const GREEN = '#5FC48A';

export default function AwardsPage() {
  const queryClient = useQueryClient();
  const celebrate = useCelebrate();
  const showError = useErrorToast();
  const me = useMe();
  const { data } = useQuery({ queryKey: ['awards'], queryFn: async () => (await api.get<AwardsState>('/awards')).data });
  const [voting, setVoting] = useState<AwardCategoryView | null>(null);
  const [nominee, setNominee] = useState<PersonSummary | null>(null);

  const vote = useMutation({
    mutationFn: () => api.put(`/awards/${voting!.id}/vote`, { nomineeId: nominee!.id }),
    onSuccess: () => {
      const first = !voting!.myVote;
      const title = voting!.title;
      setVoting(null);
      queryClient.invalidateQueries({ queryKey: ['awards'] });
      celebrate(first ? 5 : 0, first ? `Vote cast: ${title}` : `Vote updated: ${title}`);
    },
    onError: showError,
  });

  const open = (c: AwardCategoryView) => { setVoting(c); setNominee(c.myVote); };
  const byTrack = AWARD_TRACKS.map((t) => ({ track: t, items: (data?.categories ?? []).filter((c) => awardTrackOf(c.slug).id === t.id) })).filter((g) => g.items.length);

  return (
    <FeaturePage
      overline="Loonslab · Awards 2026"
      title="Loons Christmas Awards"
      description="Celebrate the engineers, testers, designers and teammates who made this year ship. One vote per award, and you can change it until voting closes on Christmas Eve."
      tint="#5FB6D9"
      maxWidth={1240}
    >
      {/* My ballot + progress per award group */}
      <motion.div {...rise(0.05)}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,1.1fr) minmax(0,1fr)' }, gap: 2.5, mb: 5 }}>
          <Ballot state={data} name={me?.name.split(' ')[0] ?? 'there'} />
          <TrackProgress state={data} />
        </Box>
      </motion.div>

      {data?.revealed && (
        <motion.div {...rise(0.1)}>
          <Box sx={{ ...surface, p: { xs: 2, md: 2.5 }, mb: 4, display: 'flex', alignItems: 'center', gap: 2, borderColor: 'rgba(232,184,95,.55)', background: 'linear-gradient(120deg, rgba(232,184,95,.16), rgba(16,27,53,.8))' }}>
            <Trophy color={colors.gold} />
            <Box>
              <Typography sx={{ fontFamily: fonts.ui, fontSize: 11.5, letterSpacing: '.18em', color: colors.gold }}>CHRISTMAS EVE · WINNERS ANNOUNCED</Typography>
              <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700 }}>The winners are in! Congratulations to every nominee. 🎄</Typography>
            </Box>
          </Box>
        </motion.div>
      )}

      {!data && <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'repeat(3, minmax(0,1fr))' }, gap: 2.5 }}>{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} variant="rounded" height={280} sx={{ borderRadius: '18px' }} />)}</Box>}

      {byTrack.map(({ track, items }, ti) => (
        <Box key={track.id} component="section" aria-labelledby={`track-${track.id}`} sx={{ mb: 5 }}>
          <motion.div {...rise(0.1 + ti * 0.05)}>
            <Box sx={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
              <Box sx={{ width: 30, height: 30, borderRadius: '10px', display: 'grid', placeItems: 'center', alignSelf: 'center', fontFamily: fonts.ui, fontWeight: 800, fontSize: 14, color: '#0A1124', background: track.color }}>{ti + 1}</Box>
              <Typography id={`track-${track.id}`} component="h2" sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 28, md: 34 }, color: colors.white, lineHeight: 1 }}>
                <Box component="span" sx={{ color: track.color }}>{track.title}</Box> awards
              </Typography>
              <Typography sx={{ fontSize: 14, color: 'rgba(245,235,214,.6)' }}>{track.tagline}</Typography>
              <Box sx={{ flex: 1, minWidth: 40, height: '1px', alignSelf: 'center', background: `linear-gradient(90deg, ${track.color}66, transparent)` }} />
            </Box>
          </motion.div>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2, minmax(0,1fr))', md: 'repeat(3, minmax(0,1fr))' }, gap: 2.5 }}>
            {items.map((c, i) => (
              <motion.div key={c.id} {...rise(0.14 + ti * 0.05 + i * 0.04)} style={{ height: '100%' }}>
                <AwardCard c={c} track={track} revealed={data!.revealed} onVote={() => open(c)} />
              </motion.div>
            ))}
          </Box>
        </Box>
      ))}

      <VoteDialog voting={voting} nominee={nominee} setNominee={setNominee} onClose={() => setVoting(null)} onSubmit={() => vote.mutate()} pending={vote.isPending} />
    </FeaturePage>
  );
}

// ——— My ballot ———

function Ballot({ state, name }: { state?: AwardsState; name: string }) {
  const total = state?.categories.length ?? 0;
  const voted = state?.categories.filter((c) => c.myVote).length ?? 0;
  const done = total > 0 && voted === total;
  return (
    <Box sx={{ ...surface, p: { xs: 2.25, md: 3 }, display: 'flex', flexDirection: 'column', gap: 2, background: 'linear-gradient(135deg, rgba(95,182,217,.16), rgba(23,35,62,.75) 55%)' }} role="status" aria-live="polite">
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Box sx={{ width: 48, height: 48, borderRadius: '14px', display: 'grid', placeItems: 'center', background: done ? GREEN : 'rgba(216,174,97,.18)', border: `1px solid ${done ? GREEN : 'rgba(216,174,97,.4)'}` }}>
          {done ? <PartyPopper size={24} color="#0B1A10" /> : <Vote size={24} color={colors.goldSoft} />}
        </Box>
        <Box>
          <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 22, md: 26 }, color: colors.white, lineHeight: 1.15 }}>
            {done ? `All done, ${name}! 🎉` : `Hi ${name}, your ballot`}
          </Typography>
          <Typography sx={{ fontSize: 13.5, color: 'rgba(245,235,214,.7)' }}>
            {done ? 'You’ve voted in every award. You can still change a vote until voting closes.' : `You’ve voted in ${voted} of ${total} awards. Every vote earns you 5 Santa points.`}
          </Typography>
        </Box>
      </Box>
      <Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.75 }}>
          <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 13, color: colors.snow }}>{voted} / {total} votes</Typography>
          <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 13, color: colors.goldSoft }}>+{voted * 5} pts earned</Typography>
        </Box>
        <Box sx={{ height: 10, borderRadius: 99, background: 'rgba(245,235,214,.08)', overflow: 'hidden' }}>
          <motion.div initial={{ width: 0 }} animate={{ width: `${total ? (voted / total) * 100 : 0}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} style={{ height: '100%', borderRadius: 99, background: done ? GREEN : `linear-gradient(90deg, #B88E44, ${colors.goldSoft})` }} />
        </Box>
      </Box>
      {state && (state.revealed
        ? <Typography sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 600, color: colors.goldSoft }}><Trophy size={18} /> Voting has closed. The winners are below!</Typography>
        : <Closing at={state.revealAt} />)}
    </Box>
  );
}

function Closing({ at }: { at: string }) {
  const { days, hours, minutes } = useCountdown(new Date(at));
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
      <Clock size={17} color="rgba(245,235,214,.7)" />
      <Typography sx={{ fontSize: 13.5, color: 'rgba(245,235,214,.75)' }}>Voting closes in</Typography>
      {[[days, 'days'], [hours, 'hrs'], [minutes, 'min']].map(([n, l]) => (
        <Box key={l as string} sx={{ px: 1.1, py: 0.35, borderRadius: '10px', background: 'rgba(6,12,30,.55)', border: '1px solid rgba(245,235,214,.12)', textAlign: 'center' }}>
          <Typography component="span" sx={{ fontFamily: fonts.ui, fontWeight: 800, fontSize: 15, color: colors.white, fontVariantNumeric: 'tabular-nums' }}>{String(n).padStart(2, '0')}</Typography>
          <Typography component="span" sx={{ ml: 0.5, fontSize: 11, color: 'rgba(245,235,214,.55)' }}>{l}</Typography>
        </Box>
      ))}
      <Typography sx={{ fontSize: 12, color: 'rgba(245,235,214,.5)' }}>(Christmas Eve, 12:00)</Typography>
    </Box>
  );
}

// ——— Progress per award group ———

function TrackProgress({ state }: { state?: AwardsState }) {
  const groups = AWARD_TRACKS.map((t) => {
    const items = (state?.categories ?? []).filter((c) => awardTrackOf(c.slug).id === t.id);
    return { t, items, done: items.filter((c) => c.myVote).length };
  });
  return (
    <Box sx={{ ...surface, p: { xs: 2.25, md: 3 } }}>
      <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 15, color: colors.white }}>Your progress</Typography>
      <Typography sx={{ fontSize: 12.5, color: 'rgba(245,235,214,.55)', mb: 2 }}>Four groups of awards. Fill them all up!</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 1.5 }}>
        {groups.map(({ t, items, done }) => {
          const full = items.length > 0 && done === items.length;
          return (
            <Box key={t.id} sx={{ p: 1.5, borderRadius: '14px', background: full ? `${t.color}1F` : 'rgba(6,12,30,.4)', border: `1px solid ${full ? `${t.color}88` : 'rgba(245,235,214,.08)'}`, transition: 'all .3s' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ width: 10, height: 10, borderRadius: '50%', background: t.color }} />
                <Typography sx={{ flex: 1, fontFamily: fonts.ui, fontWeight: 700, fontSize: 14, color: colors.white }}>{t.title}</Typography>
                {full ? <Check size={16} color={GREEN} strokeWidth={3} /> : <Typography sx={{ fontSize: 12.5, color: 'rgba(245,235,214,.6)' }}>{done}/{items.length || 3}</Typography>}
              </Box>
              <Box sx={{ mt: 1.1, display: 'flex', gap: 0.5 }}>
                {(items.length ? items : [null, null, null]).map((c, i) => (
                  <Box key={c?.id ?? i} title={c ? `${c.title}: ${c.myVote ? `you voted for ${c.myVote.name}` : 'not voted yet'}` : ''}
                    sx={{ flex: 1, height: 7, borderRadius: 99, background: c?.myVote ? t.color : 'rgba(255,255,255,.08)', transition: 'background .4s' }} />
                ))}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

// ——— Award card ———

function AwardCard({ c, track, revealed, onVote }: { c: AwardCategoryView; track: AwardTrack; revealed: boolean; onVote: () => void }) {
  const Icon = ICONS[c.icon] ?? Trophy;
  const voted = !!c.myVote;
  return (
    <Box sx={{
      height: '100%', display: 'flex', flexDirection: 'column', p: 2.25, borderRadius: '20px', position: 'relative', overflow: 'hidden',
      background: `radial-gradient(120% 80% at 100% 0%, ${track.color}22, transparent 55%), linear-gradient(180deg, rgba(23,35,62,.85), rgba(14,23,46,.9))`,
      border: `1px solid ${voted ? `${track.color}88` : 'rgba(255,255,255,.08)'}`,
      boxShadow: voted ? `0 20px 40px -24px ${track.color}` : '0 20px 40px -28px rgba(0,0,0,.9)',
      transition: 'transform .3s cubic-bezier(.22,1,.36,1), border-color .3s', '&:hover': { transform: 'translateY(-4px)', borderColor: `${track.color}AA` },
    }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
        <Box sx={{ width: 54, height: 54, flexShrink: 0, borderRadius: '16px', display: 'grid', placeItems: 'center', background: `linear-gradient(145deg, ${track.color}, ${track.color}66)`, boxShadow: `0 10px 24px -10px ${track.color}, inset 0 1px 0 rgba(255,255,255,.35)` }}>
          <Icon size={26} color="#0A1124" strokeWidth={2.2} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h3" sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 21, lineHeight: 1.15, color: colors.white }}>{c.title}</Typography>
          <Typography sx={{ mt: 0.25, fontSize: 12, color: 'rgba(245,235,214,.55)' }}>🗳️ {c.totalVotes} {c.totalVotes === 1 ? 'vote' : 'votes'} so far</Typography>
        </Box>
        <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.3, borderRadius: 999, fontFamily: fonts.ui, fontWeight: 700, fontSize: 11.5, color: voted ? '#0B1A10' : 'rgba(245,235,214,.7)', background: voted ? GREEN : 'rgba(245,235,214,.08)' }}>
          {voted ? <><Check size={12} strokeWidth={3} /> Voted</> : 'Open'}
        </Box>
      </Box>
      <Typography sx={{ mt: 1.5, fontSize: 14, lineHeight: 1.55, color: 'rgba(245,235,214,.75)', flex: 1 }}>{c.description}</Typography>

      {c.results && (
        <Box sx={{ mt: 1.75, p: 1.5, borderRadius: '14px', background: 'rgba(6,12,30,.45)', border: `1px solid ${revealed ? 'rgba(232,184,95,.35)' : 'rgba(255,255,255,.06)'}` }}>
          <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 11, letterSpacing: '.12em', color: revealed ? colors.gold : 'rgba(245,235,214,.55)', mb: 0.75 }}>{revealed ? '🏆 WINNERS' : 'LIVE COUNT · ONLY ADMINS SEE THIS'}</Typography>
          {c.results.length === 0 && <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>No votes yet</Typography>}
          {c.results.map((r, j) => {
            const max = c.results![0].votes || 1;
            return (
              <Box key={r.nominee.id} sx={{ py: 0.4 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography sx={{ width: 16, fontSize: 13 }}>{['🥇', '🥈', '🥉'][j]}</Typography>
                  <PersonAvatar person={r.nominee} size={20} />
                  <Typography noWrap sx={{ flex: 1, fontSize: 13 }}>{r.nominee.name}</Typography>
                  <Typography sx={{ fontFamily: fonts.ui, fontSize: 12.5, fontWeight: 800 }}>{r.votes}</Typography>
                </Box>
                <Box sx={{ ml: '44px', mt: 0.4, height: 4, borderRadius: 2, background: 'rgba(255,255,255,.06)', overflow: 'hidden' }}>
                  <Box sx={{ height: '100%', width: `${(r.votes / max) * 100}%`, background: j === 0 ? colors.gold : track.color }} />
                </Box>
              </Box>
            );
          })}
        </Box>
      )}

      {!revealed && (
        voted ? (
          <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', gap: 1.25, p: 1, pl: 1.25, borderRadius: '14px', background: `${track.color}14`, border: `1px solid ${track.color}40` }}>
            <PersonAvatar person={c.myVote!} size={32} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontSize: 11.5, fontWeight: 600, color: track.color }}>Your vote</Typography>
              <Typography noWrap sx={{ fontSize: 14, fontWeight: 700 }}>{c.myVote!.name}</Typography>
            </Box>
            <Button size="small" onClick={onVote} sx={{ minHeight: 32, color: colors.goldSoft }}>Change</Button>
          </Box>
        ) : (
          <Button variant="gold" startIcon={<Vote size={17} />} onClick={onVote} sx={{ mt: 2 }}>Vote for someone</Button>
        )
      )}
    </Box>
  );
}

// ——— Vote dialog ———

function VoteDialog({ voting, nominee, setNominee, onClose, onSubmit, pending }: {
  voting: AwardCategoryView | null; nominee: PersonSummary | null; setNominee: (p: PersonSummary | null) => void; onClose: () => void; onSubmit: () => void; pending: boolean;
}) {
  const track = voting ? awardTrackOf(voting.slug) : AWARD_TRACKS[0];
  const Icon = voting ? ICONS[voting.icon] ?? Trophy : Trophy;
  const unchanged = !!voting?.myVote && nominee?.id === voting.myVote.id;
  return (
    <Dialog open={!!voting} onClose={onClose} maxWidth="sm" fullWidth slotProps={{ paper: { sx: { ...surface, background: '#0B142B', p: 0, overflow: 'hidden' } } }}>
      {voting && (
        <Box sx={{ p: { xs: 2.5, md: 3 }, background: `radial-gradient(90% 60% at 100% 0%, ${track.color}22, transparent 60%)` }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ width: 50, height: 50, borderRadius: '14px', display: 'grid', placeItems: 'center', background: `linear-gradient(145deg, ${track.color}, ${track.color}66)` }}>
              <Icon size={24} color="#0A1124" />
            </Box>
            <Box>
              <Typography sx={{ fontFamily: fonts.ui, fontWeight: 700, fontSize: 11.5, letterSpacing: '.12em', color: track.color }}>{track.title.toUpperCase()} AWARDS</Typography>
              <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 28, color: colors.white, lineHeight: 1.1 }}>{voting.title}</Typography>
            </Box>
          </Box>
          <Typography sx={{ mt: 1.25, mb: 2.5, fontSize: 14, color: 'text.secondary' }}>{voting.description}</Typography>
          <PersonPicker value={nominee} onChange={setNominee} label="Who deserves it?" />
          <Typography sx={{ mt: 1.5, fontSize: 12.5, color: 'rgba(245,235,214,.55)' }}>🔒 Your vote is private. Winners are announced on Christmas Eve.</Typography>
          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 3 }}>
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button variant="gold" disabled={!nominee || pending || unchanged} onClick={onSubmit}
              startIcon={pending ? <CircularProgress size={14} sx={{ color: colors.night }} /> : <Check size={16} />}>
              {voting.myVote ? 'Update vote' : 'Cast my vote'}
            </Button>
          </Box>
        </Box>
      )}
    </Dialog>
  );
}
