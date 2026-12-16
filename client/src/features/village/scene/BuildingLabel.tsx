import { AnimatePresence, motion } from 'framer-motion';
import type { Building } from '@/types';
import type { Badge } from '@/hooks/useVillage';
import { colors, fonts } from '@/theme/tokens';

export function BuildingLabel({ building, active, badge }: { building: Building; active: boolean; badge?: Badge }) {
  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', width: 260, userSelect: 'none' }}>
      <AnimatePresence>
        {active && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            style={{ marginBottom: 8, padding: '12px 14px', borderRadius: 16, background: 'rgba(16,27,53,.9)', border: '1px solid rgba(216,174,97,.35)', boxShadow: '0 18px 40px -12px rgba(0,0,0,.7)', backdropFilter: 'blur(10px)', textAlign: 'left' }}
          >
            <div style={{ fontFamily: fonts.ui, fontSize: 10, letterSpacing: '.2em', textTransform: 'uppercase', color: colors.gold }}>{building.activity}</div>
            <div style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 1.45, color: colors.snow, marginTop: 4 }}>{building.description}</div>
            <div style={{ fontFamily: fonts.ui, fontSize: 11, fontWeight: 600, color: colors.goldSoft, marginTop: 8 }}>Click to enter →</div>
          </motion.div>
        )}
      </AnimatePresence>
      <span style={{ position: 'absolute', top: '100%', left: '50%', width: 1, height: 'var(--stem, 0px)', background: 'linear-gradient(180deg, rgba(233,207,152,.75), rgba(233,207,152,0))' }} />
      <div
        data-pill
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 8, padding: '7px 14px', borderRadius: 999,
          background: active ? colors.gold : 'rgba(13,21,42,.82)', color: active ? colors.night : colors.white,
          border: `1px solid ${active ? colors.goldSoft : 'rgba(216,174,97,.3)'}`,
          fontFamily: fonts.ui, fontWeight: 600, fontSize: 12.5, letterSpacing: '.01em', whiteSpace: 'nowrap',
          boxShadow: active ? '0 8px 26px -6px rgba(216,174,97,.7)' : '0 6px 18px -8px rgba(0,0,0,.6)',
          transition: 'all .25s cubic-bezier(.22,1,.36,1)',
        }}
      >
        {building.name}
        {badge && (
          <span title={badge.label} style={{ minWidth: 18, height: 18, padding: '0 5px', borderRadius: 999, background: colors.ruby, color: '#fff', fontSize: 10.5, display: 'inline-grid', placeItems: 'center', boxShadow: '0 2px 8px rgba(185,54,67,.5)' }}>
            {badge.count}
          </span>
        )}
      </div>
    </div>
  );
}
