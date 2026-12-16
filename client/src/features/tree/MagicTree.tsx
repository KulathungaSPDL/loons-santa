import { memo } from 'react';
import { seeded } from '@/utils/random';
import { TREE_CX, TREE_H, TREE_TIERS, TREE_W, type Tier } from './slots';

const LIGHTS = ['#FFD27A', '#FF5A66', '#FFF4D6', '#6FE3C1', '#7DB8FF'];
const NEEDLES = ['#3F8F78', '#2B6F5D', '#0B2A25'];
const f = (n: number) => n.toFixed(1);

/** Lower edge of a tier: it curves towards the viewer, so the tree reads as round. */
const edgeY = (t: Tier, x: number) => t.bottom + 30 * (1 - ((x - TREE_CX) / t.half) ** 2);

/** Everything is computed once: the drawing never changes, only CSS animates it. */
const ART = (() => {
  const rnd = seeded(47);
  const lights: { x: number; y: number; c: number; r: number; g: number }[] = [];
  const tiers = TREE_TIERS.map((t, ti) => {
    const n = 6 + ti * 2;
    const step = (t.half * 2) / n;
    const tips = Array.from({ length: n + 1 }, (_, k) => {
      const x = TREE_CX - t.half + k * step;
      const inner = k > 0 && k < n;
      return { x: x + (inner ? (rnd() - 0.5) * step * 0.35 : 0), y: edgeY(t, x) + (inner ? rnd() * 12 : 0) };
    });

    // Outline: apex → left side → pointed, drooping boughs → right side.
    const first = tips[0];
    let d = `M${TREE_CX} ${t.top}C${f(TREE_CX - t.half * 0.22)} ${f(t.top + (t.bottom - t.top) * 0.5)} ${f(TREE_CX - t.half * 0.6)} ${f(t.bottom - 34)} ${f(first.x)} ${f(first.y)}`;
    for (let k = 1; k <= n; k++) {
      const a = tips[k - 1];
      const b = tips[k];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 - 20;
      d += `Q${f(a.x + step * 0.2)} ${f(my + 3)} ${f(mx)} ${f(my)}Q${f(b.x - step * 0.2)} ${f(my + 3)} ${f(b.x)} ${f(b.y)}`;
    }
    d += `C${f(TREE_CX + t.half * 0.6)} ${f(t.bottom - 34)} ${f(TREE_CX + t.half * 0.22)} ${f(t.top + (t.bottom - t.top) * 0.5)} ${TREE_CX} ${t.top}z`;

    // Needle sprays fanning out from the trunk, batched into one path per shade.
    const needles = NEEDLES.map(() => '');
    for (let i = 0; i < 90 + ti * 60; i++) {
      const v = 0.3 + rnd() * 0.68;
      const u = rnd() * 2 - 1;
      const y = t.top + (t.bottom - t.top) * v;
      const x = TREE_CX + u * t.half * v ** 1.5 * 0.92;
      const len = 9 + rnd() * 11;
      const ang = Math.PI / 2 - u * 0.95 + (rnd() - 0.5) * 0.5;
      needles[i % NEEDLES.length] += `M${f(x)} ${f(y)}l${f(Math.cos(ang) * len)} ${f(Math.sin(ang) * len)}`;
    }

    // Snow resting on the bough tips.
    let snow = '';
    tips.forEach((p, k) => {
      const w = step * (0.36 + rnd() * 0.2);
      const h = 9 + rnd() * 8;
      const x = k === 0 ? p.x + w * 0.8 : k === n ? p.x - w * 0.8 : p.x;
      const y = p.y - 7;
      snow += `M${f(x - w)} ${f(y - 6)}C${f(x - w * 0.8)} ${f(y - 8 - h * 0.7)} ${f(x - w * 0.3)} ${f(y - 8 - h)} ${f(x)} ${f(y - 6 - h)}S${f(x + w * 0.85)} ${f(y - 8 - h * 0.6)} ${f(x + w)} ${f(y - 6)}Q${f(x + w * 0.7)} ${f(y + 1)} ${f(x + w * 0.45)} ${f(y - 4)}Q${f(x + w * 0.15)} ${f(y + 8)} ${f(x - w * 0.12)} ${f(y - 2)}Q${f(x - w * 0.5)} ${f(y + 4)} ${f(x - w)} ${f(y - 6)}z`;
    });

    // Each tier is draped with a string of lights, or a satin ribbon on two of them.
    const ribbon = ti === 2 || ti === 5;
    const y0 = t.bottom - 48;
    const reach = t.half * ((y0 - t.top) / (t.bottom - t.top)) ** 1.5 * 0.98;
    const count = ribbon ? 0 : 5 + ti * 2;
    for (let i = 0; i < count; i++) {
      const u = (i / (count - 1)) * 2 - 1;
      lights.push({ x: TREE_CX + u * reach, y: y0 + 30 * (1 - u * u), c: (i + ti * 2) % LIGHTS.length, r: 3.4 + rnd() * 1.4, g: (i + ti) % 5 });
    }
    // The ribbon runs past the edge and is clipped to the tier, so it seems to wrap around the back.
    const end = ribbon ? reach * 1.3 : reach;
    const drape = `M${f(TREE_CX - end)} ${f(y0 - (ribbon ? 22 : 0))}Q${TREE_CX} ${f(y0 + (ribbon ? 46 : 60))} ${f(TREE_CX + end)} ${f(y0 - (ribbon ? 22 : 0))}`;
    return { d, needles, snow, drape, ribbon };
  });

  const sparkles = Array.from({ length: 26 }, () => {
    const a = rnd() * Math.PI * 2;
    const k = 0.75 + rnd() * 0.25;
    return { x: TREE_CX + Math.cos(a) * 385 * k, y: 470 + Math.sin(a) * 420 * k, s: 3 + rnd() * 6, d: rnd() * 3.2 };
  });
  return { tiers, lights, sparkles };
})();

function Present({ x, y, w, h, color, ribbon }: { x: number; y: number; w: number; h: number; color: string; ribbon: string }) {
  const c = w / 2;
  return (
    <g transform={`translate(${x} ${y - h})`}>
      <ellipse cx={c} cy={h + 1} rx={w * 0.6} ry="7" fill="#5C7196" opacity=".4" />
      <rect y="10" width={w} height={h - 10} rx="4" fill={color} />
      <rect x={w * 0.62} y="10" width={w * 0.38} height={h - 10} rx="4" fill="#000" opacity=".16" />
      <rect x={c - 6} y="10" width="12" height={h - 10} fill={ribbon} />
      <rect x="-4" width={w + 8} height="16" rx="4" fill={color} />
      <rect x="-4" y="11" width={w + 8} height="5" rx="2" fill="#000" opacity=".14" />
      <rect x={c - 6} width="12" height="16" fill={ribbon} />
      <path d={`M${c} 0C${c - 8} -22 ${c - 30} -20 ${c - 24} -7C${c - 20} 0 ${c - 8} 0 ${c} 0C${c + 8} -22 ${c + 30} -20 ${c + 24} -7C${c + 20} 0 ${c + 8} 0 ${c} 0z`} fill={ribbon} stroke="#000" strokeOpacity=".12" />
      <circle cx={c} cy="-2" r="5" fill={ribbon} stroke="#000" strokeOpacity=".15" />
    </g>
  );
}

/** The company tree: snowy layered boughs, lights, ribbon, star and presents. People's ornaments go on top. */
export const MagicTree = memo(function MagicTree() {
  return (
    <svg viewBox={`0 0 ${TREE_W} ${TREE_H}`} width="100%" height="100%" aria-hidden style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <linearGradient id="mt-needle" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1C5447" />
          <stop offset=".38" stopColor="#2F7A66" />
          <stop offset=".7" stopColor="#1A4F44" />
          <stop offset="1" stopColor="#0C2C27" />
        </linearGradient>
        <linearGradient id="mt-depth" x1="0" y1="0" x2="0" y2="1">
          <stop offset=".25" stopColor="#04140F" stopOpacity=".72" />
          <stop offset=".8" stopColor="#04140F" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="mt-ribbon" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8E2532" />
          <stop offset=".4" stopColor="#E2586A" />
          <stop offset=".65" stopColor="#B93643" />
          <stop offset="1" stopColor="#7A1E2A" />
        </linearGradient>
        <linearGradient id="mt-snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#B9CCE6" />
        </linearGradient>
        <linearGradient id="mt-trunk" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6B4630" />
          <stop offset="1" stopColor="#2E1B12" />
        </linearGradient>
        <radialGradient id="mt-aura">
          <stop offset="0" stopColor="#FFC86B" stopOpacity=".42" />
          <stop offset=".55" stopColor="#E9A552" stopOpacity=".14" />
          <stop offset="1" stopColor="#FFC86B" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="mt-halo">
          <stop offset="0" stopColor="#FFF3C9" stopOpacity=".95" />
          <stop offset=".3" stopColor="#FFDF94" stopOpacity=".45" />
          <stop offset="1" stopColor="#FFDF94" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="mt-star" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFBEA" />
          <stop offset=".5" stopColor="#FFD97F" />
          <stop offset="1" stopColor="#C98F35" />
        </linearGradient>
        {ART.tiers.map((t, i) => t.ribbon && <clipPath key={i} id={`mt-tier${i}`}><path d={t.d} /></clipPath>)}
        {LIGHTS.map((c, i) => (
          <radialGradient key={c} id={`mt-l${i}`}>
            <stop offset="0" stopColor={c} stopOpacity=".95" />
            <stop offset=".35" stopColor={c} stopOpacity=".4" />
            <stop offset="1" stopColor={c} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>

      <ellipse cx={TREE_CX} cy="520" rx="470" ry="520" fill="url(#mt-aura)" className="ls-glow" />

      {/* snowy ground, trunk */}
      <ellipse cx={TREE_CX} cy="930" rx="385" ry="46" fill="url(#mt-snow)" opacity=".95" />
      <ellipse cx={TREE_CX} cy="922" rx="330" ry="34" fill="url(#mt-halo)" className="ls-glow" />
      <path d="M366 830h68l10 92q-44 14-88 0z" fill="url(#mt-trunk)" />

      {/* boughs, bottom tier first so each one overlaps the tier below */}
      {ART.tiers.map((_, i) => ART.tiers.length - 1 - i).map((i) => {
        const t = ART.tiers[i];
        return (
          <g key={i}>
            <path d={t.d} fill="#031411" opacity=".38" transform="translate(0 13)" />
            <path d={t.d} fill="url(#mt-needle)" />
            <path d={t.d} fill="url(#mt-depth)" />
            {t.needles.map((n, k) => <path key={k} d={n} stroke={NEEDLES[k]} strokeWidth="2" strokeLinecap="round" opacity={k === 2 ? 0.6 : 0.75} fill="none" />)}
            {t.ribbon ? (
              <g fill="none" clipPath={`url(#mt-tier${i})`}>
                <path d={t.drape} stroke="#03110E" strokeWidth="20" opacity=".35" transform="translate(0 6)" />
                <path d={t.drape} stroke="#E7C27A" strokeWidth="19" />
                <path d={t.drape} stroke="url(#mt-ribbon)" strokeWidth="14" />
              </g>
            ) : <path d={t.drape} stroke="#071C18" strokeWidth="1.8" fill="none" opacity=".8" />}
            <path d={t.snow} fill="url(#mt-snow)" opacity=".95" />
          </g>
        );
      })}

      {/* lights: five groups twinkle out of step (only five animations for the whole tree) */}
      {[0, 1, 2, 3, 4].map((g) => (
        <g key={g} className="ls-twinkle" style={{ animationDelay: `${-g * 0.64}s` }}>
          {ART.lights.filter((l) => l.g === g).map((l, i) => <circle key={i} cx={l.x} cy={l.y} r={l.r * 6} fill={`url(#mt-l${l.c})`} />)}
        </g>
      ))}
      {ART.lights.map((l, i) => <circle key={i} cx={l.x} cy={l.y} r={l.r} fill="#FFFDF2" stroke={LIGHTS[l.c]} strokeWidth="1.6" />)}

      {/* presents */}
      <Present x={138} y={934} w={92} h={74} color="#B93643" ribbon="#F0CE86" />
      <Present x={574} y={936} w={84} h={84} color="#3B5BA5" ribbon="#F5EBD6" />
      <Present x={500} y={946} w={68} h={50} color="#D8AE61" ribbon="#B93643" />
      <Present x={236} y={948} w={74} h={54} color="#2E7A67" ribbon="#F0CE86" />
      <Present x={452} y={954} w={42} h={36} color="#7A4E9E" ribbon="#F5EBD6" />

      {/* star */}
      <g transform={`translate(${TREE_CX} 92)`}>
        <circle r="135" fill="url(#mt-halo)" className="ls-glow" />
        <g className="ls-spin-slow">
          {Array.from({ length: 16 }, (_, i) => (
            <path key={i} d={`M-2.4 -58L0 ${i % 2 ? -98 : -128}L2.4 -58z`} fill="#FFF1C4" opacity={i % 2 ? 0.4 : 0.65} transform={`rotate(${i * 22.5})`} />
          ))}
        </g>
        <path d="M0-58L15-20 56-18 24 8 35 47 0 25-35 47-24 8-56-18-15-20z" fill="url(#mt-star)" stroke="#FFF6D8" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M0-58L0 0 15-20zM56-18L0 0 24 8zM35 47L0 0 0 25zM-35 47L0 0-24 8zM-56-18L0 0-15-20z" fill="#fff" opacity=".32" />
      </g>

      {ART.sparkles.map((s, i) => (
        <path key={i} className="ls-twinkle" style={{ animationDelay: `${-s.d}s` }} fill="#FFE9B5"
          d={`M${f(s.x)} ${f(s.y - s.s)}Q${f(s.x)} ${f(s.y)} ${f(s.x + s.s)} ${f(s.y)}Q${f(s.x)} ${f(s.y)} ${f(s.x)} ${f(s.y + s.s)}Q${f(s.x)} ${f(s.y)} ${f(s.x - s.s)} ${f(s.y)}Q${f(s.x)} ${f(s.y)} ${f(s.x)} ${f(s.y - s.s)}z`} />
      ))}
    </svg>
  );
});
