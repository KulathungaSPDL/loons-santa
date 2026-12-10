import { motion } from 'framer-motion';
import type { Envelope as EnvelopeKind } from '@loons-santa/shared';

export const ENVELOPE_STYLE: Record<EnvelopeKind, { name: string; paper: string; edge: string; seal: string; trim: string }> = {
  GOLD: { name: 'Golden letter', paper: '#E7C98A', edge: '#C9A160', seal: '#B93643', trim: '#FFF3D6' },
  RUBY: { name: 'Holly red', paper: '#B93643', edge: '#8E2532', seal: '#D8AE61', trim: '#F5EBD6' },
  PINE: { name: 'Pine forest', paper: '#21524A', edge: '#173C37', seal: '#D8AE61', trim: '#E9EFF7' },
  SNOW: { name: 'Fresh snow', paper: '#EEF3FA', edge: '#C7D3E6', seal: '#B93643', trim: '#5FB6D9' },
};

/** Envelope illustration, 200×130. `open` lifts the flap. */
export function Envelope({ kind, open = false, width = 200 }: { kind: EnvelopeKind; open?: boolean; width?: number | string }) {
  const s = ENVELOPE_STYLE[kind];
  return (
    <svg viewBox={open ? '0 -70 200 200' : '0 0 200 130'} width={width} aria-hidden style={{ display: 'block', overflow: 'visible' }}>
      {/* back */}
      <rect x="0" y="0" width="200" height="130" rx="10" fill={s.edge} />
      {/* flap (back side when open) */}
      <motion.path
        d="M0 10 Q0 0 10 0 H190 Q200 0 200 10 L108 72 Q100 78 92 72 Z"
        fill={s.paper}
        stroke={s.edge}
        strokeWidth="1"
        initial={false}
        animate={{ scaleY: open ? -1 : 1 }}
        transition={{ duration: 0.55, ease: [0.65, 0, 0.35, 1] }}
        style={{ originX: '100px', originY: '0px', transformBox: 'view-box' }}
      />
      {/* front pocket */}
      <path d="M0 22 L92 84 Q100 89 108 84 L200 22 V120 Q200 130 190 130 H10 Q0 130 0 120 Z" fill={s.paper} />
      <path d="M0 120 L78 70 M200 120 L122 70" stroke={s.edge} strokeWidth="1.5" opacity=".6" />
      {/* decorative trim */}
      <path d="M12 118 H188" stroke={s.trim} strokeWidth="1.5" strokeDasharray="2 5" strokeLinecap="round" opacity=".7" />
      {/* wax seal (hidden once open) */}
      <motion.g initial={false} animate={{ opacity: open ? 0 : 1, scale: open ? 0.6 : 1 }} transition={{ duration: 0.25 }} style={{ originX: '100px', originY: '74px', transformBox: 'view-box' }}>
        <circle cx="100" cy="74" r="15" fill={s.seal} />
        <circle cx="100" cy="74" r="11" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.2" />
        <path d="M100 66l2.3 5 5.4.5-4 3.6 1.2 5.3-4.9-2.8-4.9 2.8 1.2-5.3-4-3.6 5.4-.5z" fill="#fff" opacity=".75" />
      </motion.g>
    </svg>
  );
}
