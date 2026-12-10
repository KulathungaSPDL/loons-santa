import { seeded } from '@/utils/random';

const BULB_COLORS = ['#FF5A66', '#FFD27A', '#FFFFFF', '#7FE0C2', '#FFB04A'];

/** Shared silhouette so other features (the Magic Tree) can place things on the needles. */
export const TREE_TIERS = [
  { top: 120, bottom: 300, half: 120 },
  { top: 210, bottom: 440, half: 175 },
  { top: 320, bottom: 590, half: 230 },
  { top: 450, bottom: 750, half: 285 },
];

/** The giant illuminated Loons tree. 600×860 design space. `decorations={false}` leaves room for real ornaments. */
export function GiantTree({ lit = true, decorations = true }: { lit?: boolean; decorations?: boolean }) {
  const rnd = seeded(11);
  const tiers = TREE_TIERS;
  const bulbs: { x: number; y: number; c: string; d: number; r: number }[] = [];
  tiers.forEach((t, ti) => {
    const rows = 3;
    for (let r = 0; r < rows; r++) {
      const y = t.top + 50 + ((t.bottom - t.top - 60) * (r + 0.5)) / rows;
      const half = (t.half * (y - t.top + 40)) / (t.bottom - t.top + 40);
      const n = 4 + ti * 2 + r;
      for (let i = 0; i < n; i++) {
        const x = 300 - half * 0.85 + (half * 1.7 * (i + 0.5)) / n + (rnd() - 0.5) * 10;
        bulbs.push({ x, y: y + Math.sin((x - 300) / 60) * 10, c: BULB_COLORS[(i + r + ti) % BULB_COLORS.length], d: rnd() * 3, r: 5 + rnd() * 3 });
      }
    }
  });
  const ornaments = Array.from({ length: 14 }, (_, i) => {
    const t = tiers[i % 4];
    const y = t.top + 80 + rnd() * (t.bottom - t.top - 100);
    const half = (t.half * (y - t.top + 40)) / (t.bottom - t.top + 40);
    return { x: 300 + (rnd() - 0.5) * half * 1.4, y, c: i % 3 === 0 ? '#B93643' : i % 3 === 1 ? '#D8AE61' : '#3A7BD5' };
  });

  return (
    <svg viewBox="0 0 600 860" width="100%" height="100%" aria-hidden style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id="gt-needle" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1F5A4E" />
          <stop offset=".5" stopColor="#173C37" />
          <stop offset="1" stopColor="#0D2522" />
        </linearGradient>
        <radialGradient id="gt-aura" cx=".5" cy=".55" r=".5">
          <stop offset="0" stopColor="#FFC86B" stopOpacity=".35" />
          <stop offset="1" stopColor="#FFC86B" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="gt-star" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#FFF6D8" />
          <stop offset=".5" stopColor="#F3D58C" />
          <stop offset="1" stopColor="#D8AE61" />
        </radialGradient>
        <filter id="gt-blur" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="6" /></filter>
        <filter id="gt-blur2" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="22" /></filter>
      </defs>

      {lit && <ellipse cx="300" cy="460" rx="330" ry="420" fill="url(#gt-aura)" className="ls-glow" />}

      {/* trunk + base */}
      <rect x="276" y="740" width="48" height="70" fill="#4A2F22" />
      <ellipse cx="300" cy="820" rx="220" ry="26" fill="#E9EFF7" />
      {/* presents */}
      <g>
        <rect x="150" y="770" width="64" height="52" rx="4" fill="#B93643" /><rect x="178" y="770" width="8" height="52" fill="#D8AE61" /><rect x="150" y="790" width="64" height="8" fill="#D8AE61" />
        <rect x="370" y="780" width="56" height="44" rx="4" fill="#2E6B5E" /><rect x="394" y="780" width="8" height="44" fill="#F5EBD6" />
        <rect x="222" y="790" width="40" height="34" rx="3" fill="#D8AE61" /><rect x="238" y="790" width="7" height="34" fill="#B93643" />
        <rect x="430" y="796" width="44" height="30" rx="3" fill="#3A4F80" /><rect x="448" y="796" width="7" height="30" fill="#D8AE61" />
        <path d="M182 770c-10-14 4-18 0 0 8-16 18-8 0 0" stroke="#D8AE61" strokeWidth="3" fill="none" />
      </g>

      {/* tiers (back to front) */}
      {tiers.slice().reverse().map((t, i) => (
        <g key={i}>
          <path
            d={`M300 ${t.top} C ${300 + t.half * 0.3} ${t.top + 60}, ${300 + t.half * 0.7} ${t.bottom - 80}, ${300 + t.half} ${t.bottom} Q ${300 + t.half * 0.5} ${t.bottom + 22} 300 ${t.bottom + 10} Q ${300 - t.half * 0.5} ${t.bottom + 22} ${300 - t.half} ${t.bottom} C ${300 - t.half * 0.7} ${t.bottom - 80}, ${300 - t.half * 0.3} ${t.top + 60}, 300 ${t.top}z`}
            fill="url(#gt-needle)"
          />
          {/* snow on tier edge */}
          <path d={`M${300 - t.half} ${t.bottom} Q ${300 - t.half * 0.5} ${t.bottom + 22} 300 ${t.bottom + 10} Q ${300 + t.half * 0.5} ${t.bottom + 22} ${300 + t.half} ${t.bottom} Q ${300 + t.half * 0.55} ${t.bottom + 4} 300 ${t.bottom - 6} Q ${300 - t.half * 0.55} ${t.bottom + 4} ${300 - t.half} ${t.bottom}z`} fill="#EEF3F9" opacity=".9" />
        </g>
      ))}

      {/* garlands */}
      {tiers.map((t, i) => (
        <path key={i} d={`M${300 - t.half * 0.7} ${t.bottom - 70} Q 300 ${t.bottom - 20} ${300 + t.half * 0.7} ${t.bottom - 100}`} stroke="#D8AE61" strokeWidth="3" fill="none" strokeDasharray="1 7" strokeLinecap="round" opacity=".9" />
      ))}

      {/* ornaments */}
      {decorations && ornaments.map((o, i) => (
        <g key={i}>
          <circle cx={o.x} cy={o.y} r="11" fill={o.c} />
          <circle cx={o.x - 3} cy={o.y - 4} r="3.5" fill="#fff" opacity=".55" />
          <rect x={o.x - 3} y={o.y - 15} width="6" height="5" rx="1" fill="#D8AE61" />
        </g>
      ))}

      {/* lights: blurred halo layer + crisp bulbs */}
      {lit && (
        <g filter="url(#gt-blur)">
          {bulbs.map((b, i) => <circle key={i} cx={b.x} cy={b.y} r={b.r * 1.8} fill={b.c} opacity=".7" className="ls-twinkle" style={{ animationDelay: `${b.d}s` }} />)}
        </g>
      )}
      {bulbs.map((b, i) => <circle key={i} cx={b.x} cy={b.y} r={b.r * 0.6} fill={lit ? '#FFFDF2' : '#555'} />)}

      {/* star */}
      <g transform="translate(300 96)">
        <circle r="60" fill="#FFE7A8" opacity=".45" filter="url(#gt-blur2)" className="ls-glow" />
        <g className="ls-spin-slow" opacity=".7">
          {Array.from({ length: 12 }).map((_, i) => (
            <rect key={i} x="-1" y="-90" width="2" height="44" fill="#FFF1C4" opacity=".55" transform={`rotate(${i * 30})`} />
          ))}
        </g>
        <path d="M0-46l12 28 30 3-23 20 7 30L0 19l-26 16 7-30-23-20 30-3z" fill="url(#gt-star)" stroke="#FFF6D8" strokeWidth="2" />
      </g>
    </svg>
  );
}
