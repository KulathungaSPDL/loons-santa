import { Box, ButtonBase, Typography } from '@mui/material';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { BUILDINGS } from './data/buildings';
import { BuildingArt } from './BuildingArt';
import { useAudio } from '@/context/AudioProvider';
import { useBuildingBadges } from '@/hooks/useVillage';
import { colors, fonts, radii } from '@/theme/tokens';

/** Illustrated destination cards — the mobile / no-WebGL village. */
export function VillageCards() {
  const navigate = useNavigate();
  const { play } = useAudio();
  const badges = useBuildingBadges();
  const ordered = [BUILDINGS.find((b) => b.id === 'christmas-tree')!, ...BUILDINGS.filter((b) => b.id !== 'christmas-tree')];
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)', md: 'repeat(4, 1fr)' }, gap: { xs: 1.5, md: 2.5 } }}>
      {ordered.map((b, i) => (
        <motion.div key={b.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
          <ButtonBase
            onClick={() => { play('click'); navigate(b.route); }}
            onMouseEnter={() => play('hover')}
            sx={{
              position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'stretch', width: '100%', height: '100%', textAlign: 'left',
              borderRadius: `${radii.md}px`, overflow: 'hidden',
              background: `linear-gradient(180deg, ${b.color}33 0%, rgba(23,35,62,.9) 55%)`,
              border: '1px solid rgba(216,174,97,.16)',
              transition: 'transform .3s cubic-bezier(.22,1,.36,1), border-color .3s, box-shadow .3s',
              '&:hover, &:focus-visible': { transform: 'translateY(-4px)', borderColor: 'rgba(216,174,97,.55)', boxShadow: '0 24px 50px -20px rgba(0,0,0,.8)' },
            }}
          >
            {badges[b.id] && (
              <Box sx={{ position: 'absolute', top: 10, right: 10, zIndex: 1, px: 1, height: 22, borderRadius: 999, background: colors.ruby, color: '#fff', fontFamily: fonts.ui, fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', boxShadow: '0 0 14px rgba(185,54,67,.7)' }}>
                {badges[b.id]!.label}
              </Box>
            )}
            <Box sx={{ px: { xs: 2, md: 3 }, pt: { xs: 3, md: 4 } }}><BuildingArt id={b.id} /></Box>
            <Box sx={{ p: { xs: 1.5, md: 2 }, pt: 1 }}>
              <Typography sx={{ fontFamily: fonts.ui, fontSize: 9.5, letterSpacing: '.2em', textTransform: 'uppercase', color: colors.gold }}>{b.activity}</Typography>
              <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: { xs: 18, md: 22 }, color: colors.white, lineHeight: 1.15, mt: 0.25 }}>{b.name}</Typography>
              <Typography sx={{ display: { xs: 'none', sm: 'block' }, fontSize: 13, color: 'text.secondary', mt: 0.5 }}>{b.description}</Typography>
            </Box>
          </ButtonBase>
        </motion.div>
      ))}
    </Box>
  );
}
