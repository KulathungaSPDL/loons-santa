import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, ButtonBase, CircularProgress, Skeleton, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import type { QuizPlayed, QuizResult, QuizStart } from '@loons-santa/shared';
import { FeaturePage, surface } from '@/components/common/FeaturePage';
import { Confetti } from '@/components/animations/Confetti';
import { api } from '@/services/api';
import { useCelebrate, useErrorToast } from '@/hooks/useCelebrate';
import { colors, fonts } from '@/theme/tokens';

interface Props { kind: 'quiz' | 'code'; title: string; description: string; tint: string; reason: string }

const LETTERS = ['A', 'B', 'C', 'D'];

/** Language chip for the Coding Challenge, coloured like each language's logo. */
const LANG_COLORS: Record<string, string> = { JavaScript: '#F7DF1E', 'Node.js': '#6CC24A', CSS: '#4C8DFF', TypeScript: '#4A90E2', SQL: '#E38C00', Python: '#FFD43B', Git: '#F05033', HTML: '#E34F26' };
function LangBadge({ lang }: { lang: string }) {
  const c = LANG_COLORS[lang] ?? colors.goldSoft;
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, px: 1, py: 0.2, borderRadius: '6px', fontFamily: fonts.mono, fontSize: 11.5, fontWeight: 700, color: c, background: `${c}1A`, border: `1px solid ${c}55` }}>
      <Box component="span" sx={{ width: 7, height: 7, borderRadius: '2px', background: c }} />{lang}
    </Box>
  );
}

/** A once-a-day round of multiple-choice questions, graded by the server. */
export default function DailyRoundGame({ kind, title, description, tint, reason }: Props) {
  const queryClient = useQueryClient();
  const celebrate = useCelebrate();
  const showError = useErrorToast();
  const { data, isPending } = useQuery({ queryKey: ['round', kind], queryFn: async () => (await api.get<QuizStart | QuizPlayed>(`/games/${kind}`)).data, staleTime: Infinity });
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const isCode = kind === 'code';

  async function choose(option: number) {
    if (!data || data.alreadyPlayed || picked !== null) return;
    setPicked(option);
    const next = [...answers, option];
    await new Promise((r) => setTimeout(r, 380));
    if (next.length < data.questions.length) {
      setAnswers(next);
      setIndex((i) => i + 1);
      setPicked(null);
      return;
    }
    setAnswers(next);
    setSubmitting(true);
    try {
      const { data: r } = await api.post<QuizResult>(`/games/${kind}/${data.sessionId}/submit`, { answers: next });
      setResult(r);
      celebrate(r.points, reason);
      queryClient.invalidateQueries({ queryKey: ['village-activity'] });
    } catch (err) {
      showError(err);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FeaturePage overline="Game Arcade · Daily" title={title} description={description} tint={tint} back={{ to: '/village/games', label: 'Arcade' }} maxWidth={860}>
      {result && result.score >= Math.ceil(result.total / 2) && <Confetti key="done" />}
      {isPending && <Skeleton variant="rounded" height={360} sx={{ borderRadius: '22px' }} />}

      {data?.alreadyPlayed && !result && (
        <Box sx={{ ...surface, p: { xs: 3, md: 5 }, textAlign: 'center' }}>
          <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.24em', color: colors.gold }}>TODAY’S ROUND IS DONE</Typography>
          <Typography sx={{ mt: 1, fontFamily: fonts.display, fontWeight: 700, fontSize: 56, color: colors.white, lineHeight: 1 }}>{data.score} / {data.total}</Typography>
          <Typography sx={{ mt: 1.5, color: 'text.secondary' }}>You earned {data.points} Santa points. A fresh round unlocks tomorrow.</Typography>
          <Button component={RouterLink} to="/village/games" variant="ghost" sx={{ mt: 3 }}>Back to the arcade</Button>
        </Box>
      )}

      {data && !data.alreadyPlayed && !result && (
        <Box>
          <Box sx={{ display: 'flex', gap: 1, mb: 2.5 }}>
            {data.questions.map((q, i) => (
              <Box key={q.id} sx={{ flex: 1, height: 6, borderRadius: 999, background: i < index ? colors.gold : i === index ? 'rgba(216,174,97,.5)' : 'rgba(245,235,214,.1)', transition: 'background .3s' }} />
            ))}
          </Box>
          <AnimatePresence mode="wait">
            <motion.div key={index} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
              <Box sx={{ ...surface, p: { xs: 2.5, md: 4 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Typography sx={{ fontFamily: fonts.ui, fontSize: 12, fontWeight: 600, color: colors.gold }}>Question {index + 1} of {data.questions.length}</Typography>
                  {isCode && data.questions[index].lang && <LangBadge lang={data.questions[index].lang!} />}
                </Box>
                {isCode ? (
                  <Box component="pre" sx={{ mt: 1.5, mb: 0, p: 2.5, borderRadius: '14px', overflowX: 'auto', background: '#0A1020', border: '1px solid rgba(245,235,214,.08)', fontFamily: fonts.mono, fontSize: { xs: 13.5, md: 15 }, lineHeight: 1.6, color: '#CFE3FF' }}>
                    {data.questions[index].question}
                  </Box>
                ) : (
                  <Typography sx={{ mt: 1, fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 26, md: 32 }, lineHeight: 1.2, color: colors.white }}>{data.questions[index].question}</Typography>
                )}
                {isCode && <Typography sx={{ mt: 1.5, fontSize: 15, fontWeight: 600, color: colors.snow }}>{data.questions[index].ask ?? 'What’s the output?'}</Typography>}
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5, mt: 3 }}>
                  {data.questions[index].options.map((o, i) => (
                    <ButtonBase key={i} onClick={() => choose(i)} disabled={picked !== null || submitting}
                      sx={{ justifyContent: 'flex-start', gap: 1.5, p: 1.75, borderRadius: '16px', textAlign: 'left', transition: 'all .2s', background: picked === i ? 'rgba(216,174,97,.2)' : 'rgba(245,235,214,.04)', border: `1px solid ${picked === i ? colors.gold : 'rgba(245,235,214,.1)'}`, '&:hover': { borderColor: 'rgba(216,174,97,.55)', background: 'rgba(216,174,97,.08)' } }}>
                      <Box sx={{ width: 32, height: 32, flexShrink: 0, borderRadius: '10px', display: 'grid', placeItems: 'center', fontFamily: fonts.ui, fontWeight: 700, fontSize: 13, color: picked === i ? colors.night : colors.goldSoft, background: picked === i ? colors.gold : 'rgba(216,174,97,.12)' }}>{LETTERS[i]}</Box>
                      <Typography sx={{ fontFamily: isCode ? fonts.mono : fonts.body, fontSize: isCode ? 14.5 : 15.5, fontWeight: 600, color: colors.snow }}>{o}</Typography>
                    </ButtonBase>
                  ))}
                </Box>
                {submitting && <Box sx={{ mt: 3, display: 'flex', gap: 1.5, alignItems: 'center', justifyContent: 'center', color: 'text.secondary' }}><CircularProgress size={18} /> Santa is checking your answers…</Box>}
              </Box>
            </motion.div>
          </AnimatePresence>
        </Box>
      )}

      {result && data && !data.alreadyPlayed && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <Box sx={{ ...surface, p: { xs: 3, md: 4 }, textAlign: 'center', mb: 2.5 }}>
            <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 64, color: colors.white, lineHeight: 1 }}>{result.score} / {result.total}</Typography>
            <Typography sx={{ mt: 1, color: colors.goldSoft, fontFamily: fonts.ui, fontWeight: 700 }}>+{result.points} Santa points</Typography>
            <Typography sx={{ mt: 0.5, color: 'text.secondary' }}>{result.score === result.total ? 'Perfect round! The elves are impressed.' : 'Nicely done. A new round unlocks tomorrow.'}</Typography>
          </Box>
          <Box sx={{ display: 'grid', gap: 1.25 }}>
            {data.questions.map((q, i) => {
              const right = answers[i] === result.correct[i];
              return (
                <Box key={q.id} sx={{ ...surface, borderRadius: '16px', p: 2, display: 'flex', gap: 1.5 }}>
                  <Box sx={{ width: 28, height: 28, flexShrink: 0, borderRadius: '50%', display: 'grid', placeItems: 'center', background: right ? 'rgba(95,168,138,.2)' : 'rgba(185,54,67,.2)', color: right ? '#8FD9BC' : '#F2A9B1' }}>{right ? <Check size={16} /> : <X size={16} />}</Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: 14, fontFamily: isCode ? fonts.mono : undefined, whiteSpace: 'pre-wrap', color: colors.snow }}>{q.question}</Typography>
                    <Typography sx={{ mt: 0.5, fontSize: 13, color: 'text.secondary' }}>
                      Answer: <b style={{ color: '#8FD9BC' }}>{q.options[result.correct[i]]}</b>{!right && <> · you said <span style={{ color: '#F2A9B1' }}>{q.options[answers[i]]}</span></>}
                    </Typography>
                  </Box>
                </Box>
              );
            })}
          </Box>
        </motion.div>
      )}
    </FeaturePage>
  );
}
