import { useLocation, useOutlet } from 'react-router-dom';
import { Box } from '@mui/material';
import { AnimatePresence, motion } from 'framer-motion';
import { TopBar } from '@/components/navigation/TopBar';
import { BottomNav } from '@/components/navigation/BottomNav';
import { colors } from '@/theme/tokens';

export default function VillageLayout() {
  const location = useLocation();
  const outlet = useOutlet();
  const fromWelcome = (location.state as { fromWelcome?: boolean } | null)?.fromWelcome;

  return (
    <Box sx={{ minHeight: '100svh', background: colors.night, position: 'relative' }}>
      <TopBar />
      <AnimatePresence mode="wait">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          {outlet}
        </motion.div>
      </AnimatePresence>
      <BottomNav />
      {/* Continue the warm bloom from the welcome screen */}
      {fromWelcome && (
        <motion.div
          aria-hidden
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
          style={{ position: 'fixed', inset: 0, zIndex: 3000, pointerEvents: 'none', background: 'radial-gradient(circle at 50% 50%, #FFF8E6 0%, #F5EBD6 35%, #E9D7B0 70%, #D8AE61 100%)' }}
        />
      )}
    </Box>
  );
}
