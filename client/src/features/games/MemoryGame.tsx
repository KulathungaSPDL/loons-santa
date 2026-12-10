import { useEffect, useRef, useState } from 'react';
import { Box, Button, ButtonBase, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { Bell, Candy, Cookie, Gift, RotateCcw, Snowflake, Sparkles, Star, TreePine, type LucideIcon } from 'lucide-react';
import type { MemoryResult, MemoryStart } from '@loons-santa/shared';
import { FeaturePage, HeaderStat, surface } from '@/components/common/FeaturePage';
import { Confetti } from '@/components/animations/Confetti';
import { api } from '@/services/api';
import { useAudio } from '@/context/AudioProvider';
import { useCelebrate, useErrorToast } from '@/hooks/useCelebrate';
import { colors, fonts } from '@/theme/tokens';

const FACES: { icon: LucideIcon; color: string }[] = [
  { icon: TreePine, color: '#5FA88A' }, { icon: Gift, color: '#E0697A' }, { icon: Star, color: '#D8AE61' }, { icon: Snowflake, color: '#8FC8F0' },
  { icon: Bell, color: '#F3D58C' }, { icon: Candy, color: '#F28C9A' }, { icon: Cookie, color: '#D9A46B' }, { icon: Sparkles, color: '#C3A6F0' },
];

export default function MemoryGame() {
  const celebrate = useCelebrate();
  const showError = useErrorToast();
  const { play } = useAudio();
  const [game, setGame] = useState<MemoryStart | null>(null);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState<MemoryResult | null>(null);
  const [starting, setStarting] = useState(false);
  const lock = useRef(false);

  async function start() {
    setStarting(true);
    try {
      const { data } = await api.post<MemoryStart>('/games/memory/start');
      setGame(data); setFlipped([]); setMatched(new Set()); setMoves(0); setSeconds(0); setResult(null);
    } catch (err) { showError(err); } finally { setStarting(false); }
  }
  useEffect(() => { start(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const playing = !!game && !result && matched.size < (game?.deck.length ?? 0);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [playing]);

  async function flip(i: number) {
    if (!game || lock.current || flipped.includes(i) || matched.has(i)) return;
    play('click');
    const next = [...flipped, i];
    setFlipped(next);
    if (next.length < 2) return;
    setMoves((m) => m + 1);
    const [a, b] = next;
    if (game.deck[a] === game.deck[b]) {
      const m = new Set(matched).add(a).add(b);
      setMatched(m);
      setFlipped([]);
      if (m.size === game.deck.length) finish(moves + 1);
    } else {
      lock.current = true;
      setTimeout(() => { setFlipped([]); lock.current = false; }, 850);
    }
  }

  async function finish(totalMoves: number) {
    try {
      const { data } = await api.post<MemoryResult>(`/games/memory/${game!.sessionId}/complete`, { moves: totalMoves });
      setResult(data);
      celebrate(data.points, 'Memory Match');
    } catch (err) { showError(err); }
  }

  return (
    <FeaturePage overline="Game Arcade" title="Memory Match" description="Find all eight festive pairs. Fewer moves means more Santa points." tint="#2B4C7E" back={{ to: '/village/games', label: 'Arcade' }} maxWidth={900}
      aside={<Box sx={{ display: 'flex', gap: 1.5 }}><HeaderStat label="Moves" value={moves} /><HeaderStat label="Time" value={`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`} /></Box>}>
      {result && <Confetti key={game?.sessionId} />}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1fr) 260px' }, gap: 3, alignItems: 'start' }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: { xs: 1, sm: 1.5 }, maxWidth: 480, width: '100%', mx: 'auto', perspective: '900px' }}>
          {(game?.deck ?? Array(16).fill(-1)).map((face: number, i: number) => {
            const up = flipped.includes(i) || matched.has(i);
            const F = FACES[face];
            return (
              <ButtonBase key={`${game?.sessionId}-${i}`} onClick={() => flip(i)} aria-label={up && F ? `Card ${i + 1}, ${F.icon.displayName ?? 'shown'}` : `Card ${i + 1}, face down`} disabled={!game || !!result}
                sx={{ aspectRatio: '3 / 4', borderRadius: '16px', p: 0, display: 'block' }}>
                <motion.div animate={{ rotateY: up ? 180 : 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} style={{ position: 'relative', width: '100%', height: '100%', transformStyle: 'preserve-3d' }}>
                  {/* back */}
                  <Box sx={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', borderRadius: '16px', border: '1px solid rgba(216,174,97,.35)', background: `repeating-linear-gradient(45deg, #B93643 0 10px, #A52F3B 10px 20px)`, display: 'grid', placeItems: 'center', boxShadow: '0 10px 24px -12px rgba(0,0,0,.8)' }}>
                    <Box sx={{ width: '42%', aspectRatio: '1', borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,.14)', border: '2px solid rgba(255,243,214,.6)' }}><Star size={20} color="#FFF3D6" fill="#FFF3D6" /></Box>
                  </Box>
                  {/* face */}
                  <Box sx={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', borderRadius: '16px', display: 'grid', placeItems: 'center', background: matched.has(i) ? 'linear-gradient(180deg, #23365E, #182847)' : '#F7F1E3', border: `1px solid ${matched.has(i) ? 'rgba(216,174,97,.6)' : '#E5D9BF'}`, transition: 'background .4s' }}>
                    {F && <F.icon size={36} color={matched.has(i) ? F.color : '#2A2320'} strokeWidth={1.75} />}
                  </Box>
                </motion.div>
              </ButtonBase>
            );
          })}
        </Box>

        <Box sx={{ ...surface, p: 3, textAlign: 'center' }}>
          {result ? (
            <>
              <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.24em', color: colors.gold }}>ALL PAIRS FOUND</Typography>
              <Typography sx={{ mt: 1, fontFamily: fonts.display, fontWeight: 700, fontSize: 46, color: colors.white, lineHeight: 1 }}>{result.points ? `+${result.points}` : 'Done!'}</Typography>
              <Typography sx={{ mt: 1, color: 'text.secondary', fontSize: 14 }}>{result.moves} moves in {result.seconds}s.{result.points ? '' : ' Today’s rewarded runs are used up; play for fun!'}</Typography>
            </>
          ) : (
            <>
              <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 24, color: colors.white }}>Pairs found</Typography>
              <Typography sx={{ fontFamily: fonts.ui, fontWeight: 800, fontSize: 40, color: colors.goldSoft }}>{matched.size / 2} / 8</Typography>
            </>
          )}
          <Typography sx={{ mt: 2, fontSize: 12.5, color: 'rgba(245,235,214,.55)' }}>{game ? `${result ? result.rewardedRunsLeft : game.rewardedRunsLeft} rewarded runs left today` : ' '}</Typography>
          <Button variant={result ? 'gold' : 'ghost'} fullWidth onClick={start} disabled={starting} startIcon={<RotateCcw size={16} />} sx={{ mt: 2 }}>{result ? 'Play again' : 'New deck'}</Button>
        </Box>
      </Box>
    </FeaturePage>
  );
}
