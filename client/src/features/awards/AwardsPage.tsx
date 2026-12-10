import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, CircularProgress, Dialog, Skeleton, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import {
  Bug, Check, Code, Flame, GitMerge, GitPullRequest, GraduationCap, Handshake, Palette, Rocket, ServerCog, ShieldCheck,
  Sparkles, Star, Trophy, type LucideIcon,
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

// Editor-ish syntax colours for the code touches.
const SYN = { keyword: '#C792EA', string: '#C3E88D', comment: 'rgba(200,210,235,.45)', prop: '#82AAFF', punct: 'rgba(230,235,250,.75)', ok: '#5FC48A', warn: '#E8B85F' };
const mono = { fontFamily: fonts.mono, fontVariantLigatures: 'contextual' } as const;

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
      celebrate(first ? 5 : 0, first ? `Vote merged: ${title}` : `Vote updated: ${title}`);
    },
    onError: showError,
  });

  const open = (c: AwardCategoryView) => { setVoting(c); setNominee(c.myVote); };
  const byTrack = AWARD_TRACKS.map((t) => ({ track: t, items: (data?.categories ?? []).filter((c) => awardTrackOf(c.slug).id === t.id) })).filter((g) => g.items.length);

  return (
    <FeaturePage
      overline="Loons Lab · Awards 2026"
      title="Loons Christmas Awards"
      description="Celebrate the engineers, testers, designers and teammates who made this year ship. One vote per award, and you can change it until voting closes on Christmas Eve."
      tint="#5FB6D9"
      maxWidth={1240}
    >
      {/* Terminal + ballot pipeline */}
      <motion.div {...rise(0.05)}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,1.15fr) minmax(0,1fr)' }, gap: 2.5, mb: 5 }}>
          <Terminal state={data} name={me?.name.split(' ')[0] ?? 'you'} />
          <Pipeline state={data} />
        </Box>
      </motion.div>

      {data?.revealed && (
        <motion.div {...rise(0.1)}>
          <Box sx={{ ...surface, p: { xs: 2, md: 2.5 }, mb: 4, display: 'flex', alignItems: 'center', gap: 2, borderColor: 'rgba(232,184,95,.55)', background: 'linear-gradient(120deg, rgba(232,184,95,.16), rgba(16,27,53,.8))' }}>
            <Trophy color={colors.gold} />
            <Box>
              <Typography sx={{ ...mono, fontSize: 12, color: SYN.ok }}>v2026.12.24 · release notes</Typography>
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
              <Typography sx={{ ...mono, fontSize: 13, color: SYN.comment }}>{`// 0${ti + 1}`}</Typography>
              <Typography id={`track-${track.id}`} component="h2" sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 28, md: 34 }, color: colors.white, lineHeight: 1 }}>
                <Box component="span" sx={{ color: track.color }}>{track.title}</Box> track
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

// ——— Terminal ———

function Terminal({ state, name }: { state?: AwardsState; name: string }) {
  const total = state?.categories.length ?? 0;
  const voted = state?.categories.filter((c) => c.myVote).length ?? 0;
  const handle = name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'you';
  const lines: { text: React.ReactNode; delay: number }[] = [
    { text: <><Box component="span" sx={{ color: SYN.ok }}>~/loons-lab</Box> <Box component="span" sx={{ color: SYN.punct }}>$</Box> loons awards status <Box component="span" sx={{ color: SYN.prop }}>--year</Box> <Box component="span" sx={{ color: SYN.string }}>2026</Box></>, delay: 0.2 },
    { text: <><Box component="span" sx={{ color: SYN.ok }}>✔</Box> {total} awards across 4 tracks: <Box component="span" sx={{ color: SYN.prop }}>code · ship · craft · culture</Box></>, delay: 0.55 },
    { text: <><Box component="span" sx={{ color: voted === total && total ? SYN.ok : SYN.warn }}>{voted === total && total ? '✔' : '●'}</Box> ballot: <Box component="span" sx={{ color: SYN.string }}>{voted}/{total}</Box> votes committed by <Box component="span" sx={{ color: SYN.keyword }}>@{handle}</Box></>, delay: 0.85 },
    { text: state ? (state.revealed ? <><Box component="span" sx={{ color: SYN.ok }}>★</Box> voting closed: winners released below</> : <Closing at={state.revealAt} />) : 'loading…', delay: 1.15 },
    { text: <><Box component="span" sx={{ color: SYN.comment }}># +5 Santa points for every award you vote in</Box></>, delay: 1.45 },
  ];
  return (
    <Box sx={{ borderRadius: '18px', overflow: 'hidden', border: '1px solid rgba(130,170,255,.18)', background: 'linear-gradient(180deg, #0A1124, #070C1A)', boxShadow: '0 30px 60px -30px rgba(0,0,0,.9), inset 0 1px 0 rgba(255,255,255,.04)' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, height: 40, borderBottom: '1px solid rgba(255,255,255,.06)', background: 'rgba(255,255,255,.03)' }}>
        {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => <Box key={c} sx={{ width: 12, height: 12, borderRadius: '50%', background: c }} />)}
        <Typography sx={{ ...mono, ml: 1.5, fontSize: 12.5, color: 'rgba(220,228,250,.55)' }}>awards-2026 — zsh</Typography>
      </Box>
      <Box sx={{ p: { xs: 2, md: 2.75 }, display: 'grid', gap: 0.9 }} role="status" aria-live="polite">
        {lines.map((l, i) => (
          <motion.div key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: l.delay, duration: 0.35 }}>
            <Typography sx={{ ...mono, fontSize: { xs: 12.5, md: 14 }, color: 'rgba(230,235,250,.92)', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{l.text}</Typography>
          </motion.div>
        ))}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.75 }}>
          <Typography sx={{ ...mono, fontSize: { xs: 12.5, md: 14 }, color: SYN.ok }}>
            ~/loons-lab <Box component="span" sx={{ color: SYN.punct }}>$</Box>{' '}
            <Box component="span" className="ls-cursor" sx={{ display: 'inline-block', width: '0.6em', height: '1.1em', verticalAlign: 'text-bottom', background: SYN.ok, animation: 'lsBlink 1.1s steps(1) infinite', '@keyframes lsBlink': { '50%': { opacity: 0 } } }} />
          </Typography>
        </motion.div>
      </Box>
    </Box>
  );
}

function Closing({ at }: { at: string }) {
  const { days, hours, minutes } = useCountdown(new Date(at));
  const pad = (n: number) => String(n).padStart(2, '0');
  return <><Box component="span" sx={{ color: SYN.warn }}>●</Box> voting closes in <Box component="span" sx={{ color: SYN.string }}>{days}d {pad(hours)}h {pad(minutes)}m</Box> <Box component="span" sx={{ color: SYN.comment }}>(Dec 24, 12:00)</Box></>;
}

// ——— Ballot pipeline (each track is a CI stage, each award a job) ———

function Pipeline({ state }: { state?: AwardsState }) {
  const stages = AWARD_TRACKS.map((t) => {
    const jobs = (state?.categories ?? []).filter((c) => awardTrackOf(c.slug).id === t.id);
    const done = jobs.filter((c) => c.myVote).length;
    return { t, jobs, done, status: !jobs.length ? 'idle' : done === jobs.length ? 'passed' : done ? 'running' : 'pending' } as const;
  });
  const passed = stages.filter((s) => s.status === 'passed').length;
  return (
    <Box sx={{ ...surface, p: { xs: 2, md: 2.75 }, display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <GitMerge size={18} color={SYN.prop} />
        <Typography sx={{ ...mono, fontSize: 13, color: 'rgba(230,235,250,.85)' }}>ballot pipeline</Typography>
        <Box sx={{ ml: 'auto', ...mono, fontSize: 12, px: 1, py: 0.25, borderRadius: '6px', color: passed === 4 ? '#0B1A10' : SYN.warn, background: passed === 4 ? SYN.ok : 'rgba(232,184,95,.12)', border: `1px solid ${passed === 4 ? SYN.ok : 'rgba(232,184,95,.35)'}` }}>
          {passed === 4 ? 'all checks passed' : `${passed}/4 stages`}
        </Box>
      </Box>
      <Box sx={{ mt: 2.5, flex: 1, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', position: 'relative' }}>
        {/* connector */}
        <Box aria-hidden sx={{ position: 'absolute', left: '12.5%', right: '12.5%', top: 17, height: 2, background: 'rgba(255,255,255,.08)' }} />
        {[0, 1, 2].map((i) => stages[i].status === 'passed' && stages[i + 1].status === 'passed' && (
          <Box key={i} aria-hidden sx={{ position: 'absolute', left: `${12.5 + i * 25}%`, width: '25%', top: 17, height: 2, background: SYN.ok }} />
        ))}
        {stages.map(({ t, jobs, done, status }) => (
          <Box key={t.id} sx={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', px: 0.5 }}>
            <Box sx={{
              width: 36, height: 36, borderRadius: '50%', display: 'grid', placeItems: 'center', zIndex: 1,
              background: status === 'passed' ? SYN.ok : '#0B142B',
              border: `2px solid ${status === 'passed' ? SYN.ok : status === 'running' ? SYN.warn : 'rgba(255,255,255,.15)'}`,
              boxShadow: status === 'passed' ? `0 0 18px ${SYN.ok}66` : 'none',
            }}>
              {status === 'passed' ? <Check size={18} color="#0B1A10" strokeWidth={3} /> : <Box sx={{ width: 10, height: 10, borderRadius: '50%', background: status === 'running' ? SYN.warn : 'rgba(255,255,255,.2)', animation: status === 'running' ? 'lsPulse 1.4s ease-in-out infinite' : 'none', '@keyframes lsPulse': { '50%': { opacity: 0.35 } } }} />}
            </Box>
            <Typography sx={{ mt: 1, fontFamily: fonts.ui, fontWeight: 700, fontSize: 13.5, color: t.color }}>{t.title}</Typography>
            <Typography sx={{ ...mono, fontSize: 11.5, color: 'rgba(230,235,250,.55)' }}>{done}/{jobs.length || 3}</Typography>
            <Box sx={{ mt: 1, display: 'grid', gap: 0.5, width: '100%', maxWidth: 120 }}>
              {(jobs.length ? jobs : [null, null, null]).map((c, i) => (
                <Box key={c?.id ?? i} title={c ? `${c.title}: ${c.myVote ? `voted ${c.myVote.name}` : 'not voted yet'}` : ''} sx={{
                  height: 8, borderRadius: '4px',
                  background: c?.myVote ? t.color : 'rgba(255,255,255,.07)',
                  boxShadow: c?.myVote ? `0 0 8px ${t.color}88` : 'none', transition: 'background .4s',
                }} />
              ))}
            </Box>
          </Box>
        ))}
      </Box>
      <Typography sx={{ mt: 2.5, fontSize: 13, color: 'rgba(245,235,214,.6)' }}>Every award you vote in turns a job green. Complete all four stages to ship your ballot.</Typography>
    </Box>
  );
}

// ——— Award card (styled like an editor file) ———

function AwardCard({ c, track, revealed, onVote }: { c: AwardCategoryView; track: AwardTrack; revealed: boolean; onVote: () => void }) {
  const Icon = ICONS[c.icon] ?? Trophy;
  const voted = !!c.myVote;
  return (
    <Box sx={{
      height: '100%', display: 'flex', flexDirection: 'column', borderRadius: '18px', overflow: 'hidden',
      background: 'linear-gradient(180deg, rgba(20,31,60,.92), rgba(12,20,42,.92))',
      border: `1px solid ${voted ? `${track.color}88` : 'rgba(255,255,255,.08)'}`,
      boxShadow: voted ? `0 20px 40px -24px ${track.color}` : '0 20px 40px -28px rgba(0,0,0,.9)',
      transition: 'transform .3s cubic-bezier(.22,1,.36,1), border-color .3s', '&:hover': { transform: 'translateY(-4px)', borderColor: `${track.color}AA` },
    }}>
      {/* file tab */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.75, height: 38, background: 'rgba(0,0,0,.22)', borderBottom: '1px solid rgba(255,255,255,.05)' }}>
        <Box sx={{ width: 8, height: 8, borderRadius: '2px', background: track.color }} />
        <Typography noWrap sx={{ ...mono, fontSize: 12, color: 'rgba(230,235,250,.75)' }}>{c.slug}.award</Typography>
        <Box sx={{ ml: 'auto', ...mono, fontSize: 11, px: 0.9, py: 0.15, borderRadius: '5px', color: voted ? SYN.ok : 'rgba(230,235,250,.5)', border: `1px solid ${voted ? `${SYN.ok}66` : 'rgba(255,255,255,.12)'}` }}>
          {voted ? '✔ voted' : 'open'}
        </Box>
      </Box>

      <Box sx={{ p: 2.25, flex: 1, display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box sx={{ width: 52, height: 52, flexShrink: 0, borderRadius: '14px', display: 'grid', placeItems: 'center', background: `linear-gradient(145deg, ${track.color}, ${track.color}55)`, boxShadow: `0 10px 24px -10px ${track.color}, inset 0 1px 0 rgba(255,255,255,.35)` }}>
            <Icon size={25} color="#0A1124" strokeWidth={2.2} />
          </Box>
          <Typography component="h3" sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 22, lineHeight: 1.12, color: colors.white }}>{c.title}</Typography>
        </Box>
        <Typography sx={{ mt: 1.5, fontSize: 14, color: 'rgba(245,235,214,.72)', flex: 1 }}>{c.description}</Typography>

        {/* the "code" */}
        <Box sx={{ mt: 2, px: 1.5, py: 1, borderRadius: '10px', background: 'rgba(3,7,18,.55)', border: '1px solid rgba(255,255,255,.05)' }}>
          <Typography noWrap sx={{ ...mono, fontSize: 12.5 }}>
            <Box component="span" sx={{ color: SYN.keyword }}>const</Box>{' '}
            <Box component="span" sx={{ color: SYN.prop }}>myVote</Box>
            <Box component="span" sx={{ color: SYN.punct }}> = </Box>
            {c.myVote ? <Box component="span" sx={{ color: SYN.string }}>"{c.myVote.name}"</Box> : <Box component="span" sx={{ color: SYN.keyword }}>null</Box>}
            <Box component="span" sx={{ color: SYN.punct }}>;</Box>
          </Typography>
          <Typography sx={{ ...mono, fontSize: 11.5, color: SYN.comment }}>{`// ${c.totalVotes} ${c.totalVotes === 1 ? 'vote' : 'votes'} cast so far`}</Typography>
        </Box>

        {c.results && (
          <Box sx={{ mt: 1.5, p: 1.5, borderRadius: '12px', background: 'rgba(6,12,30,.45)', border: `1px solid ${revealed ? 'rgba(232,184,95,.35)' : 'rgba(255,255,255,.06)'}` }}>
            <Typography sx={{ ...mono, fontSize: 10.5, letterSpacing: '.08em', color: revealed ? colors.gold : SYN.prop, mb: 0.75 }}>{revealed ? '★ WINNERS' : 'LIVE TALLY · ADMIN ONLY'}</Typography>
            {c.results.length === 0 && <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>No votes yet</Typography>}
            {c.results.map((r, j) => {
              const max = c.results![0].votes || 1;
              return (
                <Box key={r.nominee.id} sx={{ py: 0.4 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography sx={{ width: 16, fontSize: 13 }}>{['🥇', '🥈', '🥉'][j]}</Typography>
                    <PersonAvatar person={r.nominee} size={20} />
                    <Typography noWrap sx={{ flex: 1, fontSize: 13 }}>{r.nominee.name}</Typography>
                    <Typography sx={{ ...mono, fontSize: 12, fontWeight: 700 }}>{r.votes}</Typography>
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
            <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', gap: 1.25, p: 1, pl: 1.25, borderRadius: '12px', background: `${track.color}14`, border: `1px solid ${track.color}40` }}>
              <PersonAvatar person={c.myVote!} size={30} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ ...mono, fontSize: 10.5, color: track.color }}>your vote</Typography>
                <Typography noWrap sx={{ fontSize: 13.5, fontWeight: 600 }}>{c.myVote!.name}</Typography>
              </Box>
              <Button size="small" onClick={onVote} sx={{ minHeight: 32, color: colors.goldSoft }}>Change</Button>
            </Box>
          ) : (
            <Button variant="gold" startIcon={<GitPullRequest size={16} />} onClick={onVote} sx={{ mt: 2 }}>Nominate someone</Button>
          )
        )}
      </Box>
    </Box>
  );
}

// ——— Vote dialog (a pull request) ———

function VoteDialog({ voting, nominee, setNominee, onClose, onSubmit, pending }: {
  voting: AwardCategoryView | null; nominee: PersonSummary | null; setNominee: (p: PersonSummary | null) => void; onClose: () => void; onSubmit: () => void; pending: boolean;
}) {
  const track = voting ? awardTrackOf(voting.slug) : AWARD_TRACKS[0];
  const Icon = voting ? ICONS[voting.icon] ?? Trophy : Trophy;
  const unchanged = !!voting?.myVote && nominee?.id === voting.myVote.id;
  return (
    <Dialog open={!!voting} onClose={onClose} maxWidth="sm" fullWidth slotProps={{ paper: { sx: { ...surface, background: '#0B142B', p: 0, overflow: 'hidden' } } }}>
      {voting && (
        <>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2.5, py: 1.5, borderBottom: '1px solid rgba(255,255,255,.07)', background: 'rgba(0,0,0,.25)' }}>
            <GitPullRequest size={16} color={SYN.ok} />
            <Typography noWrap sx={{ ...mono, fontSize: 12.5, color: 'rgba(230,235,250,.8)' }}>
              <Box component="span" sx={{ color: SYN.keyword }}>vote</Box>({track.id}): {voting.myVote ? 'update' : 'nominate'} for {voting.slug}
            </Typography>
          </Box>
          <Box sx={{ p: { xs: 2.5, md: 3 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ width: 46, height: 46, borderRadius: '13px', display: 'grid', placeItems: 'center', background: `linear-gradient(145deg, ${track.color}, ${track.color}55)` }}>
                <Icon size={22} color="#0A1124" />
              </Box>
              <Box>
                <Typography sx={{ ...mono, fontSize: 11, color: track.color }}>{track.title} track</Typography>
                <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 28, color: colors.white, lineHeight: 1.1 }}>{voting.title}</Typography>
              </Box>
            </Box>
            <Typography sx={{ mt: 1.25, mb: 2.5, fontSize: 14, color: 'text.secondary' }}>{voting.description}</Typography>
            <PersonPicker value={nominee} onChange={setNominee} label="Who deserves it?" />
            <Typography sx={{ ...mono, mt: 1.5, fontSize: 11.5, color: SYN.comment }}>{'// who you voted for stays private; winners are announced on Christmas Eve'}</Typography>
            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 3 }}>
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              <Button variant="gold" disabled={!nominee || pending || unchanged} onClick={onSubmit}
                startIcon={pending ? <CircularProgress size={14} sx={{ color: colors.night }} /> : <GitMerge size={16} />}>
                {voting.myVote ? 'Update vote' : 'Merge vote'}
              </Button>
            </Box>
          </Box>
        </>
      )}
    </Dialog>
  );
}
