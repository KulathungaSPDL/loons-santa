import { lazy, Suspense, useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, Typography, useMediaQuery } from '@mui/material';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Box as BoxIcon, LayoutGrid, MousePointerClick } from 'lucide-react';
import { VillageStateProvider, useVillage } from './VillageState';
import { MiniMap } from './MiniMap';
import { ProfileSummary } from './ProfileSummary';
import { VillageCards } from './VillageCards';
import { useWebGLSupport } from '@/hooks/useWebGL';
import { Snowfall } from '@/components/animations/Snowfall';
import { GlassPanel } from '@/components/common/GlassPanel';
import { GiantTree } from '../welcome/GiantTree';
import { Elf, Penguin } from '@/components/characters/Characters';
import { colors, fonts } from '@/theme/tokens';
import type { Building, BuildingId } from '@/types';
import { LabelLayer } from './scene/Labels';

const VillageCanvas = lazy(() => import('./scene/VillageCanvas'));

export default function VillagePage() {
  const navigate = useNavigate();
  const webgl = useWebGLSupport();
  const isDesktop = useMediaQuery('(min-width: 900px)');
  const [prefer2D, setPrefer2D] = useState(false);
  const use3D = webgl && isDesktop && !prefer2D;
  const onArrive = useCallback((b: Building) => navigate(b.route), [navigate]);

  return (
    <VillageStateProvider onArrive={onArrive}>
      {use3D ? <Village3D onSwitch={() => setPrefer2D(true)} /> : <Village2D canSwitch={webgl && isDesktop} onSwitch={() => setPrefer2D(false)} noWebGL={!webgl} />}
    </VillageStateProvider>
  );
}

function Village3D({ onSwitch }: { onSwitch: () => void }) {
  const reduced = !!useReducedMotion();
  const { selected } = useVillage();
  const labels = useRef(new Map<BuildingId, HTMLDivElement>());
  return (
    <Box component="main" sx={{ position: 'relative', height: '100svh', overflow: 'hidden' }}>
      <h1 className="ls-sr-only">Loons Christmas Village</h1>
      <Suspense fallback={<SceneLoading />}>
        <VillageCanvas reduced={reduced} labels={labels} />
        {!selected && <LabelLayer labels={labels} />}
      </Suspense>

      <AnimatePresence>
        {!selected && (
          <motion.div key="hud" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
            <Box sx={{ position: 'absolute', top: 96, left: 20, zIndex: 30 }}><ProfileSummary /></Box>
            <Box sx={{ position: 'absolute', bottom: 24, right: 20, zIndex: 30 }}><MiniMap /></Box>
            <Box sx={{ position: 'absolute', bottom: 24, left: 20, zIndex: 30 }}>
              <Button variant="ghost" size="small" startIcon={<LayoutGrid size={16} />} onClick={onSwitch}>Card view</Button>
            </Box>
            <GlassPanel sx={{ position: 'absolute', bottom: 28, left: '50%', transform: 'translateX(-50%)', zIndex: 30, px: 2.25, py: 1.1, borderRadius: 999, display: 'flex', alignItems: 'center', gap: 1, pointerEvents: 'none' }}>
              <MousePointerClick size={16} color={colors.gold} />
              <Typography sx={{ fontFamily: fonts.ui, fontSize: 12.5, color: 'rgba(245,235,214,.85)', whiteSpace: 'nowrap' }}>Drag to look around · Scroll to zoom · Click a building to enter</Typography>
            </GlassPanel>
          </motion.div>
        )}
      </AnimatePresence>
      {selected && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.4 }} style={{ position: 'absolute', inset: 0, zIndex: 20, pointerEvents: 'none', background: 'radial-gradient(circle, rgba(16,27,53,0) 30%, rgba(16,27,53,.95) 100%)' }}>
          <Box sx={{ position: 'absolute', bottom: '18%', width: '100%', textAlign: 'center' }}>
            <Typography sx={{ fontFamily: fonts.ui, fontSize: 11, letterSpacing: '.3em', textTransform: 'uppercase', color: colors.gold }}>Entering</Typography>
            <Typography variant="h2" sx={{ color: colors.white }}>{selected.name}</Typography>
          </Box>
        </motion.div>
      )}
    </Box>
  );
}

function SceneLoading() {
  return (
    <Box role="status" sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: `radial-gradient(ellipse at 50% 60%, ${colors.night2}, ${colors.nightDeep})` }}>
      <Box sx={{ textAlign: 'center' }}>
        <Box sx={{ width: 120, mx: 'auto' }} className="ls-float"><GiantTree /></Box>
        <Typography sx={{ mt: 2, fontFamily: fonts.display, fontStyle: 'italic', fontSize: 18, color: 'text.secondary' }}>Building the village…</Typography>
      </Box>
    </Box>
  );
}

function Village2D({ canSwitch, onSwitch, noWebGL }: { canSwitch: boolean; onSwitch: () => void; noWebGL: boolean }) {
  return (
    <Box component="main" sx={{ position: 'relative', minHeight: '100svh', overflow: 'hidden', pb: { xs: 12, md: 6 } }}>
      {/* Illustrated header */}
      <Box sx={{ position: 'relative', height: { xs: 340, md: 400 }, overflow: 'hidden', background: `linear-gradient(180deg, #060C1E 0%, ${colors.night} 60%, #1C2D52 100%)` }}>
        <Snowfall density={0.6} zIndex={1} />
        <Box sx={{ position: 'absolute', left: '50%', bottom: -10, transform: 'translateX(-50%)', height: { xs: 170, md: 220 }, aspectRatio: '600/860' }}><GiantTree /></Box>
        <Box sx={{ position: 'absolute', left: { xs: '6%', md: '22%' }, bottom: 6, width: { xs: 56, md: 76 } }}><Elf size={999} width="100%" /></Box>
        <Box sx={{ position: 'absolute', right: { xs: '6%', md: '22%' }, bottom: 6, width: { xs: 50, md: 70 } }}><Penguin size={999} width="100%" /></Box>
        <Box sx={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 26, background: '#E9EFF7', borderRadius: '50% 50% 0 0 / 100% 100% 0 0' }} />
        <Box sx={{ position: 'absolute', top: { xs: 84, md: 104 }, left: 0, right: 0, textAlign: 'center', px: 2 }}>
          <Typography variant="overline" sx={{ color: colors.gold }}>The North Pole · Loons Lab</Typography>
          <Typography variant="h2" sx={{ color: colors.white }}>Christmas Village</Typography>
        </Box>
      </Box>

      <Box sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 1.5, md: 3 }, mt: { xs: 2.5, md: 4 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, gap: 2 }}>
          <Typography sx={{ color: 'text.secondary', fontSize: 14 }}>
            {noWebGL ? 'Your browser doesn’t support 3D, so here’s the village as cards.' : 'Choose where to go next.'}
          </Typography>
          {canSwitch && <Button variant="ghost" size="small" startIcon={<BoxIcon size={16} />} onClick={onSwitch}>3D village</Button>}
        </Box>
        <VillageCards />
      </Box>
    </Box>
  );
}
