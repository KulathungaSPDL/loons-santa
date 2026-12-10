import { seeded } from '@/utils/random';

/* ---------- Pine tree ---------- */
export function Pine({ x, y, s = 1, color = '#12302C', snow = true }: { x: number; y: number; s?: number; color?: string; snow?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-4" y="-12" width="8" height="14" fill="#2A1E18" />
      <path d="M0-120 34-58H18L44-14H-44l26-44H-34z" fill={color} />
      {snow && <path d="M0-120 14-95c-5 4-9 1-14 5-5-4-9-1-14-5zM-18-58c10 5 26 5 36 0l6 9c-14 7-34 7-48 0zM-30-22c18 7 42 7 60 0l8 8H-38z" fill="#E7EEF7" opacity=".85" />}
    </g>
  );
}

/* ---------- Cottage ---------- */
interface HouseProps { x: number; y: number; w: number; h: number; wall: string; roof: string; s?: number; smoke?: boolean; flicker?: boolean; wreath?: boolean }
export function House({ x, y, w, h, wall, roof, s = 1, smoke = false, flicker = false, wreath = false }: HouseProps) {
  const roofH = w * 0.55;
  const winW = w * 0.18;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* chimney + smoke */}
      <rect x={w * 0.62} y={-h - roofH * 0.9} width={w * 0.12} height={roofH * 0.6} fill="#5B3A2E" />
      <rect x={w * 0.6} y={-h - roofH * 0.95} width={w * 0.16} height="8" rx="3" fill="#EEF3F9" />
      {smoke && (
        <g fill="#C9D3E3">
          <circle className="ls-smoke" cx={w * 0.68} cy={-h - roofH} r="9" style={{ animationDelay: '0s' }} />
          <circle className="ls-smoke" cx={w * 0.68} cy={-h - roofH} r="11" style={{ animationDelay: '2s' }} />
          <circle className="ls-smoke" cx={w * 0.68} cy={-h - roofH} r="8" style={{ animationDelay: '4s' }} />
        </g>
      )}
      {/* walls */}
      <rect x="0" y={-h} width={w} height={h} fill={wall} />
      <rect x="0" y={-h} width={w} height={h} fill="url(#wallShade)" />
      {/* roof */}
      <path d={`M${-w * 0.1} ${-h + 4}L${w / 2} ${-h - roofH}L${w * 1.1} ${-h + 4}z`} fill={roof} />
      <path d={`M${-w * 0.12} ${-h + 6}L${w / 2} ${-h - roofH - 4}L${w * 1.12} ${-h + 6}l-6 6c-8-2-10 8-18 4s-10 6-18 2-12 6-20 2L${w / 2} ${-h - roofH + 12}L${-w * 0.02} ${-h + 8}c-6 6-10 2-14 4z`} fill="#EEF3F9" />
      {/* windows */}
      <g className={flicker ? 'ls-flicker' : undefined}>
        <rect x={w * 0.14} y={-h * 0.72} width={winW} height={winW * 1.2} rx="2" fill="#FFC86B" />
        <rect x={w * 0.68} y={-h * 0.72} width={winW} height={winW * 1.2} rx="2" fill="#FFC86B" />
        <path d={`M${w * 0.14 + winW / 2} ${-h * 0.72}v${winW * 1.2}M${w * 0.14} ${-h * 0.72 + winW * 0.6}h${winW}M${w * 0.68 + winW / 2} ${-h * 0.72}v${winW * 1.2}M${w * 0.68} ${-h * 0.72 + winW * 0.6}h${winW}`} stroke="#6B3E22" strokeWidth="2" />
        <circle cx={w / 2} cy={-h - roofH * 0.38} r={w * 0.07} fill="#FFD98F" />
      </g>
      {/* door */}
      <path d={`M${w * 0.4} 0V${-h * 0.5}a${w * 0.1} ${w * 0.1} 0 0 1 ${w * 0.2} 0V0z`} fill="#4A2C20" />
      {wreath && <circle cx={w / 2} cy={-h * 0.4} r={w * 0.05} fill="none" stroke="#2E6B5E" strokeWidth="4" />}
      <rect x={-6} y="-4" width={w + 12} height="8" rx="4" fill="#EEF3F9" />
    </g>
  );
}

/** Glow halos for windows — rendered once, blurred as one group for performance. */
export function WindowGlow({ x, y, w, h, s = 1 }: { x: number; y: number; w: number; h: number; s?: number }) {
  const winW = w * 0.18;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={w * 0.08} y={-h * 0.8} width={winW * 1.7} height={winW * 2} rx="8" />
      <rect x={w * 0.62} y={-h * 0.8} width={winW * 1.7} height={winW * 2} rx="8" />
      <rect x={w * 0.35} y={-h * 0.5} width={w * 0.3} height={h * 0.5} rx="8" opacity=".4" />
    </g>
  );
}

/* ---------- Stars ---------- */
export function StarField({ count = 140, seed = 7 }: { count?: number; seed?: number }) {
  const rnd = seeded(seed);
  const stars = Array.from({ length: count }, () => ({ x: rnd() * 1920, y: rnd() * 640, r: rnd() * 1.6 + 0.4, d: rnd() * 4, o: rnd() * 0.6 + 0.4 }));
  return (
    <g fill="#FFF8E7">
      {stars.map((st, i) => (
        <circle key={i} cx={st.x} cy={st.y} r={st.r} opacity={st.o} className={i % 3 === 0 ? 'ls-twinkle' : undefined} style={i % 3 === 0 ? { animationDelay: `${st.d}s` } : undefined} />
      ))}
      {[[320, 120], [880, 70], [1180, 210], [610, 260]].map(([x, y], i) => (
        <g key={`b${i}`} transform={`translate(${x} ${y})`} className="ls-twinkle" style={{ animationDelay: `${i * 0.8}s` }}>
          <path d="M0-9L1.5-1.5 9 0 1.5 1.5 0 9-1.5 1.5-9 0-1.5-1.5z" fill="#FFF4D6" />
        </g>
      ))}
    </g>
  );
}

/* ---------- Village layout (back + front rows) ---------- */
export const BACK_HOUSES: HouseProps[] = [
  { x: 40, y: 880, w: 110, h: 80, wall: '#3B4A6B', roof: '#22304D' },
  { x: 230, y: 870, w: 90, h: 70, wall: '#5A3A44', roof: '#2E2338', smoke: true },
  { x: 560, y: 885, w: 120, h: 86, wall: '#2F5550', roof: '#1E3433' },
  { x: 790, y: 876, w: 96, h: 74, wall: '#6B4A3A', roof: '#3A2A26', smoke: true },
  { x: 1050, y: 884, w: 104, h: 80, wall: '#3B4A6B', roof: '#22304D', flicker: true },
  { x: 1600, y: 880, w: 110, h: 84, wall: '#5A3A44', roof: '#2E2338' },
  { x: 1790, y: 874, w: 96, h: 72, wall: '#2F5550', roof: '#1E3433', smoke: true },
];
export const FRONT_HOUSES: HouseProps[] = [
  { x: -30, y: 990, w: 170, h: 120, wall: '#8E2532', roof: '#3A1A22', smoke: true, wreath: true },
  { x: 330, y: 1000, w: 150, h: 104, wall: '#2F5550', roof: '#1A2E2C', flicker: true },
  { x: 700, y: 1010, w: 140, h: 100, wall: '#7A5236', roof: '#3A2A1E', smoke: true, wreath: true },
  { x: 1560, y: 1004, w: 160, h: 112, wall: '#3B4A6B', roof: '#1C2742', flicker: true, smoke: true },
  { x: 1800, y: 994, w: 150, h: 108, wall: '#8E2532', roof: '#3A1A22', wreath: true },
];
