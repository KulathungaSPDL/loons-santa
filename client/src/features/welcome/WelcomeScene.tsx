import { motion, useTransform, type MotionValue, useReducedMotion } from 'framer-motion';
import { BACK_HOUSES, FRONT_HOUSES, House, Pine, StarField, WindowGlow } from './sceneParts';
import { SleighTeam } from '@/components/characters/Characters';
import { seeded } from '@/utils/random';

interface Props {
  mx: MotionValue<number>;
  my: MotionValue<number>;
  /** Which edge stays visible when the frame is narrower than 16:9 (e.g. 'xMax' keeps the moon). */
  align?: 'xMin' | 'xMid' | 'xMax';
}

/** Layered, parallax night-village backdrop (1920×1080 design space, sliced to fill). */
export function WelcomeScene({ mx, my, align = 'xMid' }: Props) {
  const reduced = useReducedMotion();
  const layer = (depth: number) => ({
    x: useTransform(mx, (v) => v * -depth),
    y: useTransform(my, (v) => v * -depth * 0.4),
  });
  const l1 = layer(6), l2 = layer(14), l3 = layer(24), l4 = layer(36), l5 = layer(52);

  const rnd = seeded(3);
  const hillPines = Array.from({ length: 34 }, (_, i) => ({ x: i * 58 + rnd() * 30, s: 0.35 + rnd() * 0.25 }));
  const nearPines = [
    { x: 190, y: 1010, s: 1.1 }, { x: 520, y: 1020, s: 0.95 }, { x: 900, y: 1025, s: 0.8 },
    { x: 1500, y: 1020, s: 1 }, { x: 1760, y: 1030, s: 0.9 }, { x: 1960, y: 1010, s: 1.2 },
  ];

  return (
    <svg viewBox="0 0 1920 1080" preserveAspectRatio={`${align}YMax slice`} aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#060C1E" />
          <stop offset=".45" stopColor="#101B35" />
          <stop offset=".75" stopColor="#1C2D52" />
          <stop offset="1" stopColor="#3A3C5E" />
        </linearGradient>
        <radialGradient id="horizonGlow" cx=".72" cy=".9" r=".6">
          <stop offset="0" stopColor="#D8AE61" stopOpacity=".38" />
          <stop offset="1" stopColor="#D8AE61" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="moonGlow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#FFF4D6" stopOpacity=".55" />
          <stop offset=".35" stopColor="#F5EBD6" stopOpacity=".16" />
          <stop offset="1" stopColor="#F5EBD6" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="moon" cx=".4" cy=".38" r=".7">
          <stop offset="0" stopColor="#FFFDF5" />
          <stop offset=".7" stopColor="#F3E7C9" />
          <stop offset="1" stopColor="#D9C9A3" />
        </radialGradient>
        <linearGradient id="aurora1" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3FD1A4" stopOpacity="0" />
          <stop offset=".3" stopColor="#3FD1A4" stopOpacity=".35" />
          <stop offset=".7" stopColor="#5FB6D9" stopOpacity=".25" />
          <stop offset="1" stopColor="#5FB6D9" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="aurora2" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#D8AE61" stopOpacity="0" />
          <stop offset=".5" stopColor="#B98AE0" stopOpacity=".18" />
          <stop offset="1" stopColor="#D8AE61" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="mtn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2A3A63" /><stop offset="1" stopColor="#1A2645" /></linearGradient>
        <linearGradient id="hill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#B8C6DD" /><stop offset="1" stopColor="#6D7FA3" /></linearGradient>
        <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#DCE5F1" /><stop offset="1" stopColor="#9FB0CC" /></linearGradient>
        <linearGradient id="wallShade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".28" /></linearGradient>
        <filter id="blur18" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
        <filter id="blur40" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40" /></filter>
      </defs>

      {/* Sky */}
      <rect width="1920" height="1080" fill="url(#sky)" />
      <rect width="1920" height="1080" fill="url(#horizonGlow)" />

      {/* Aurora */}
      <motion.g style={l1} filter="url(#blur40)" opacity=".9">
        <path className="ls-aurora" d="M-100 300C300 160 600 380 960 240S1600 120 2020 260L2020 360C1600 230 1300 420 960 340S300 280-100 420z" fill="url(#aurora1)" />
        <path className="ls-aurora" style={{ animationDelay: '-6s' }} d="M-100 200C400 120 700 260 1100 170S1700 90 2020 160L2020 230C1700 160 1400 300 1100 250S400 210-100 290z" fill="url(#aurora2)" />
      </motion.g>

      {/* Stars + moon */}
      <motion.g style={l1}>
        <StarField />
        <circle cx="1690" cy="210" r="300" fill="url(#moonGlow)" />
        <circle cx="1690" cy="210" r="86" fill="url(#moon)" />
        <circle cx="1662" cy="190" r="14" fill="#E6D7B2" opacity=".5" />
        <circle cx="1716" cy="236" r="9" fill="#E6D7B2" opacity=".45" />
        <circle cx="1700" cy="170" r="6" fill="#E6D7B2" opacity=".4" />
      </motion.g>

      {/* Santa's sleigh crossing the sky */}
      {!reduced && (
        <motion.g
          initial={{ x: -520, y: 420 }}
          animate={{ x: [-520, 900, 2300], y: [420, 170, 260] }}
          transition={{ duration: 24, repeat: Infinity, repeatDelay: 5, ease: 'linear', times: [0, 0.55, 1] }}
        >
          <g opacity=".95">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <circle key={i} cx={30 - i * 26} cy={56 + i * 4} r={3 - i * 0.35} fill="#FFE7A8" opacity={0.9 - i * 0.12} className="ls-twinkle" style={{ animationDelay: `${i * 0.2}s` }} />
            ))}
            <g transform="translate(0 0)">
              <SleighTeamGroup />
            </g>
          </g>
        </motion.g>
      )}

      {/* Far mountains */}
      <motion.g style={l2}>
        <path d="M-60 780L160 560 300 660 470 480 640 640 820 530 1010 700 1200 520 1380 640 1560 470 1740 620 1980 520 1980 820-60 820z" fill="url(#mtn)" />
        <path d="M470 480l-50 56 26-6 24 22 22-26 30 10zM1200 520l-46 48 24-4 22 18 20-22 28 8zM1560 470l-52 54 28-6 22 22 24-24 30 8zM160 560l-40 42 22-4 18 16 18-18 24 6z" fill="#E3EAF5" opacity=".75" />
      </motion.g>

      {/* Snowy hills with pine forest */}
      <motion.g style={l3}>
        <path d="M-60 860C200 790 420 800 700 830S1200 780 1500 800 1900 820 1980 800V1080H-60z" fill="url(#hill)" />
        {hillPines.map((p, i) => (
          <Pine key={i} x={p.x} y={840 - Math.sin(p.x / 300) * 14} s={p.s} color="#1A3A44" snow={false} />
        ))}
        {/* Back row houses + their window glow */}
        <g fill="#FFB547" filter="url(#blur18)" opacity=".55">
          {BACK_HOUSES.map((h, i) => <WindowGlow key={i} {...h} />)}
        </g>
        {BACK_HOUSES.map((h, i) => <House key={i} {...h} />)}
      </motion.g>

      {/* Foreground snow bank, front houses, near pines */}
      <motion.g style={l4}>
        <path d="M-60 960C240 920 520 950 860 960S1500 930 1980 950V1080H-60z" fill="url(#ground)" />
        <g fill="#FFB547" filter="url(#blur18)" opacity=".6">
          {FRONT_HOUSES.map((h, i) => <WindowGlow key={i} {...h} />)}
        </g>
        {FRONT_HOUSES.map((h, i) => <House key={i} {...h} />)}
        {/* lamp posts */}
        {[260, 640, 1480, 1730].map((x) => (
          <g key={x} transform={`translate(${x} 1030)`}>
            <circle cx="0" cy="-92" r="36" fill="#FFC86B" opacity=".25" filter="url(#blur18)" />
            <rect x="-3" y="-86" width="6" height="86" fill="#1C2338" />
            <path d="M-12-86h24l-4-16h-16z" fill="#1C2338" />
            <rect x="-8" y="-100" width="16" height="12" rx="2" fill="#FFD98F" className="ls-glow" />
          </g>
        ))}
      </motion.g>

      <motion.g style={l5}>
        {nearPines.map((p, i) => <Pine key={i} x={p.x} y={p.y + 50} s={p.s} color="#0F2A27" />)}
        <path d="M-60 1040C300 1010 700 1040 1100 1030S1700 1010 1980 1030V1080H-60z" fill="#E9EFF7" />
      </motion.g>
    </svg>
  );
}

/** Embed the sleigh SVG as a nested <svg> so it composes inside the scene. */
function SleighTeamGroup() {
  return <SleighTeam width={380} x={0} y={0} />;
}
