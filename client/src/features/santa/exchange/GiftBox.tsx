import { motion, type TargetAndTransition } from 'framer-motion';

/**
 * Big illustrated gift box (240×240) with a separate lid so the lid can
 * shake, burst off and spin away during the reveal.
 */
export function GiftBox({ lid = {}, glow = 1, size = 240 }: { lid?: TargetAndTransition; glow?: number; size?: number }) {
  return (
    <svg viewBox="0 0 240 260" width={size} height={size * (260 / 240)} aria-hidden style={{ overflow: 'visible', display: 'block' }}>
      <defs>
        <linearGradient id="gb-box" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8E1424" />
          <stop offset=".45" stopColor="#C8243A" />
          <stop offset="1" stopColor="#7A101F" />
        </linearGradient>
        <linearGradient id="gb-lid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E0384E" />
          <stop offset="1" stopColor="#A61A2D" />
        </linearGradient>
        <linearGradient id="gb-gold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9E7638" />
          <stop offset=".4" stopColor="#F6E2B3" />
          <stop offset=".6" stopColor="#D8AE61" />
          <stop offset="1" stopColor="#8A652E" />
        </linearGradient>
        <radialGradient id="gb-light" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#FFF3C8" stopOpacity=".95" />
          <stop offset=".4" stopColor="#FFD27A" stopOpacity=".45" />
          <stop offset="1" stopColor="#FFD27A" stopOpacity="0" />
        </radialGradient>
        <pattern id="gb-dots" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="11" cy="11" r="3" fill="#FFFFFF" opacity=".16" />
        </pattern>
      </defs>
      {/* light leaking from inside the box */}
      <motion.ellipse cx="120" cy="118" rx="150" ry="110" fill="url(#gb-light)" animate={{ opacity: [0.35 * glow, 0.6 * glow, 0.35 * glow] }} transition={{ duration: 2.4, repeat: Infinity }} />
      {/* shadow */}
      <ellipse cx="120" cy="250" rx="92" ry="10" fill="#000" opacity=".35" />
      {/* box body */}
      <rect x="38" y="112" width="164" height="136" rx="10" fill="url(#gb-box)" />
      <rect x="38" y="112" width="164" height="136" rx="10" fill="url(#gb-dots)" />
      <rect x="108" y="112" width="24" height="136" fill="url(#gb-gold)" />
      <rect x="38" y="112" width="164" height="12" fill="#000" opacity=".18" />
      {/* lid + bow */}
      <motion.g style={{ originX: '120px', originY: '112px' }} animate={lid}>
        <rect x="28" y="84" width="184" height="36" rx="8" fill="url(#gb-lid)" />
        <rect x="28" y="84" width="184" height="36" rx="8" fill="url(#gb-dots)" />
        <rect x="106" y="84" width="28" height="36" fill="url(#gb-gold)" />
        <path d="M120 84c-12-30-58-44-58-16 0 18 34 18 58 16z" fill="url(#gb-gold)" stroke="#8A652E" strokeWidth="2" />
        <path d="M120 84c12-30 58-44 58-16 0 18-34 18-58 16z" fill="url(#gb-gold)" stroke="#8A652E" strokeWidth="2" />
        <path d="M92 76c8 2 18 6 28 8M148 76c-8 2-18 6-28 8" stroke="#8A652E" strokeWidth="2" fill="none" opacity=".6" />
        <circle cx="120" cy="84" r="11" fill="url(#gb-gold)" stroke="#8A652E" strokeWidth="2" />
        <path d="M112 92l-10 26M128 92l10 26" stroke="url(#gb-gold)" strokeWidth="7" strokeLinecap="round" />
      </motion.g>
    </svg>
  );
}
