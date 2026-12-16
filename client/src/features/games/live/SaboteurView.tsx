import { AnimatePresence } from 'framer-motion';
import { Box, Typography } from '@mui/material';
import type { SabMe, SabState } from '@loons-santa/shared';
import { fonts } from '@/theme/tokens';
import { SabPlay } from './saboteur/SabPlay';
import { EjectScreen, MeetingScreen, RoleReveal, SabFinal } from './saboteur/Meeting';

type Act = (event: string, extra?: object) => Promise<unknown>;

/** Workshop Saboteur: picks the screen for the current phase. */
export function SaboteurView({ state, me, meId, isHost, act, onAgain }: { state: SabState; me: SabMe | null; meId: string; isHost: boolean; act: Act; onAgain: () => void }) {
  if (state.phase === 'final') return <SabFinal state={state} meId={meId} isHost={isHost} onAgain={onAgain} />;
  if (state.phase === 'meeting' && state.meeting) return <MeetingScreen state={state} me={me} meId={meId} act={act} />;
  if (state.phase === 'eject' && state.eject) return <EjectScreen state={state} />;
  return (
    <Box>
      <Typography sx={{ mb: 1, fontFamily: fonts.mono, fontSize: 11, letterSpacing: '.18em', textTransform: 'uppercase', color: '#FF9AA5' }}>Workshop Saboteur · Christmas Eve</Typography>
      <Box sx={{ position: 'relative' }}>
        <SabPlay state={state} me={me} meId={meId} act={act} />
        <AnimatePresence>{state.phase === 'roles' && me && <RoleReveal me={me} meId={meId} state={state} />}</AnimatePresence>
      </Box>
    </Box>
  );
}
