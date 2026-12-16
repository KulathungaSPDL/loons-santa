import { memo } from 'react';
import { SAB, SAB_CHIMNEYS, SAB_CORRIDORS, SAB_ROOMS, SAB_STATIONS, type SabRoomDef } from '@loons-santa/shared';

/** The static workshop art, drawn in world units (1 unit ≈ one elf step). */
export const WorldMap = memo(function WorldMap() {
  return (
    <g>
      <defs>
        <pattern id="wSnow" width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="#0E1A3A" />
          <circle cx="1" cy="1.5" r=".18" fill="#fff" opacity=".5" /><circle cx="4" cy="4.2" r=".12" fill="#fff" opacity=".4" /><circle cx="2.6" cy="3.4" r=".1" fill="#BFE9FF" opacity=".5" />
        </pattern>
        <pattern id="wPlanks" width="4" height="1.6" patternUnits="userSpaceOnUse">
          <rect width="4" height="1.6" fill="none" />
          <line x1="0" y1="1.55" x2="4" y2="1.55" stroke="#000" strokeOpacity=".22" strokeWidth=".08" />
          <line x1="2.4" y1="0" x2="2.4" y2="1.6" stroke="#000" strokeOpacity=".15" strokeWidth=".06" />
        </pattern>
        <pattern id="wTiles" width="2" height="2" patternUnits="userSpaceOnUse">
          <rect width="1" height="1" fill="#fff" opacity=".07" /><rect x="1" y="1" width="1" height="1" fill="#fff" opacity=".07" />
        </pattern>
        <radialGradient id="wLamp"><stop offset="0" stopColor="#FFD27A" stopOpacity=".35" /><stop offset="1" stopColor="#FFD27A" stopOpacity="0" /></radialGradient>
      </defs>
      {/* the snowy night outside */}
      <rect x={-30} y={-30} width={SAB.w + 60} height={SAB.h + 60} fill="url(#wSnow)" />
      {Array.from({ length: 40 }, (_, k) => { const x = (k * 37) % (SAB.w + 40) - 20, y = (k * 53) % (SAB.h + 40) - 20; return <path key={k} d={`M${x} ${y} l1.2 2.6 l-2.4 0 Z`} fill="#14305A" opacity=".8" />; })}

      {/* walls: a dark outline under every floor */}
      {[...SAB_ROOMS, ...SAB_CORRIDORS].map((q, i) => <rect key={`w${i}`} x={q.x - 0.7} y={q.y - 0.7} width={q.w + 1.4} height={q.h + 1.4} rx={0.8} fill="#1A0F0A" />)}
      {/* corridor floors */}
      {SAB_CORRIDORS.map((q, i) => (
        <g key={`c${i}`}>
          <rect x={q.x} y={q.y} width={q.w} height={q.h} fill="#5A3428" />
          <rect x={q.x} y={q.y} width={q.w} height={q.h} fill="url(#wPlanks)" />
          {q.w > q.h
            ? <line x1={q.x + 1} y1={q.y + q.h / 2} x2={q.x + q.w - 1} y2={q.y + q.h / 2} stroke="#B93643" strokeWidth={1.6} strokeOpacity=".55" />
            : <line x1={q.x + q.w / 2} y1={q.y + 1} x2={q.x + q.w / 2} y2={q.y + q.h - 1} stroke="#B93643" strokeWidth={1.6} strokeOpacity=".55" />}
          {/* string lights */}
          {Array.from({ length: Math.floor(Math.max(q.w, q.h) / 2.5) }, (_, k) => {
            const along = 1.2 + k * 2.5;
            const [x, y] = q.w > q.h ? [q.x + along, q.y + 0.35] : [q.x + 0.35, q.y + along];
            return <circle key={k} cx={x} cy={y} r={0.28} fill={['#FF4D5E', '#FFD27A', '#5EEAD4', '#86EFAC'][k % 4]} className="ls-twinkle" style={{ animationDelay: `${(k % 5) * 0.3}s` }} />;
          })}
        </g>
      ))}
      {/* rooms */}
      {SAB_ROOMS.map((q) => <RoomArt key={q.id} q={q} />)}
      {/* chimneys */}
      {SAB_CHIMNEYS.map((c) => (
        <g key={c.id} transform={`translate(${c.x} ${c.y})`}>
          <rect x={-1.3} y={-1.3} width={2.6} height={2.6} rx={0.3} fill="#8A3A2A" stroke="#3A1A10" strokeWidth={0.2} />
          {[-0.65, 0.65].map((dy) => <line key={dy} x1={-1.3} y1={dy} x2={1.3} y2={dy} stroke="#3A1A10" strokeWidth={0.1} />)}
          <rect x={-0.8} y={-0.8} width={1.6} height={1.6} fill="#0A0604" />
        </g>
      ))}
      {/* stations */}
      {SAB_STATIONS.map((s) => (
        <g key={s.id} transform={`translate(${s.x} ${s.y})`}>
          {s.kind === 'bell' ? (
            <g>
              <circle r={2.6} fill="#5A1A1A" stroke="#D8AE61" strokeWidth={0.3} />
              <circle r={1.9} fill="#B93643" stroke="#7A1420" strokeWidth={0.2} />
              <text y={0.75} textAnchor="middle" fontSize={2.2}>🔔</text>
            </g>
          ) : (
            <g>
              <rect x={-1.5} y={-1.2} width={3} height={2.4} rx={0.5} fill={s.kind === 'fuse' || s.kind === 'valve' ? '#3A3F55' : '#6B4A2E'} stroke="#1A0F0A" strokeWidth={0.2} />
              <text y={0.7} textAnchor="middle" fontSize={1.9}>{s.icon}</text>
            </g>
          )}
        </g>
      ))}
    </g>
  );
});

function RoomArt({ q }: { q: SabRoomDef }) {
  const { x, y, w, h } = q;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={q.floor} />
      <rect x={x} y={y} width={w} height={h} fill={q.id === 'kitchen' || q.id === 'boiler' ? 'url(#wTiles)' : 'url(#wPlanks)'} />
      {/* top wall band */}
      <rect x={x} y={y} width={w} height={1.2} fill="#2A1810" opacity=".55" />
      <circle cx={x + w / 2} cy={y + h / 2} r={Math.min(w, h) * 0.55} fill="url(#wLamp)" />
      <text x={x + 1.2} y={y + 2.9} fontSize={1.5} fontWeight={800} fill="#fff" opacity=".5" fontFamily="Inter, sans-serif" letterSpacing=".1">{q.name.toUpperCase()}</text>
      <Furniture q={q} />
    </g>
  );
}

function Furniture({ q }: { q: SabRoomDef }) {
  const { x, y, w, h } = q;
  switch (q.id) {
    case 'toy': return (
      <g>
        {/* conveyor belt */}
        <rect x={x + 4} y={y + h - 4} width={w - 8} height={2.2} fill="#2A2A33" />
        {Array.from({ length: 9 }, (_, k) => <rect key={k} x={x + 4.5 + k * 2} y={y + h - 3.6} width={1.2} height={1.4} rx={0.2} fill={['#E5484D', '#3FAE7A', '#4F8FE3', '#F5B841'][k % 4]} />)}
        <rect x={x + w - 8} y={y + 3} width={5} height={3} rx={0.4} fill="#8A5A32" />
        <text x={x + w - 5.5} y={y + 5.2} textAnchor="middle" fontSize={1.8}>🧸</text>
        <text x={x + 5} y={y + 14} fontSize={1.8}>🚂</text>
      </g>
    );
    case 'wrap': return (
      <g>
        <rect x={x + 8} y={y + 6} width={8} height={3.5} rx={0.4} fill="#8A5A32" />
        {[0, 1, 2].map((k) => <rect key={k} x={x + 8.5 + k * 2.6} y={y + 6.6} width={2} height={2.2} fill={['#F472B6', '#5EEAD4', '#FFD27A'][k]} />)}
        {Array.from({ length: 6 }, (_, k) => <text key={k} x={x + w - 3.5 - (k % 3) * 1.6} y={y + 4.5 + Math.floor(k / 3) * 1.8} fontSize={1.6}>🎁</text>)}
      </g>
    );
    case 'mail': return (
      <g>
        <rect x={x + 1} y={y + 1.4} width={w - 2} height={1.6} fill="#5A3A22" />
        {Array.from({ length: 10 }, (_, k) => <rect key={k} x={x + 1.5 + k * 1.8} y={y + 1.6} width={1.2} height={1.1} fill="#F7E7C2" />)}
        {[0, 1, 2].map((k) => <text key={k} x={x + 9 + k * 2.4} y={y + h - 2} fontSize={2}>💌</text>)}
      </g>
    );
    case 'hangar': return (
      <g>
        {/* Santa's sleigh */}
        <g transform={`translate(${x + w / 2 - 1} ${y + h / 2 + 2})`}>
          <path d="M-4 -2 Q-4.5 3 -2 3 L 3 3 Q 5 3 4.5 -1 L 2 -2 Z" fill="#B93643" stroke="#3A0A10" strokeWidth={0.25} />
          <path d="M-5 4 L 5 4 Q 6 4 6 2.6" stroke="#D8AE61" strokeWidth={0.4} fill="none" />
          <text x={-1.5} y={-1} fontSize={2}>🎁</text>
        </g>
        <rect x={x + 1} y={y + h - 3} width={w - 2} height={1.2} fill="#F5B841" opacity=".35" />
      </g>
    );
    case 'storage': return (
      <g>
        {[[2, 6], [5, 6], [2, 9], [11, 11]].map(([dx, dy], k) => <g key={k}><rect x={x + dx} y={y + dy} width={2.6} height={2.6} fill="#8A6A3A" stroke="#4A3A1A" strokeWidth={0.15} /><line x1={x + dx} y1={y + dy} x2={x + dx + 2.6} y2={y + dy + 2.6} stroke="#4A3A1A" strokeWidth={0.12} /></g>)}
      </g>
    );
    case 'hall': return (
      <g>
        {/* rug + tree + long table */}
        <ellipse cx={x + w / 2} cy={y + h / 2} rx={8} ry={5} fill="#B93643" opacity=".45" />
        <g transform={`translate(${x + 4.5} ${y + 5})`}>
          <path d="M0 -3.6 L 2.6 1.6 L -2.6 1.6 Z" fill="#1E6A3A" /><path d="M0 -2 L 3 3 L -3 3 Z" fill="#1E6A3A" />
          <rect x={-0.4} y={3} width={0.8} height={0.8} fill="#5A3A22" />
          <text y={-3.2} textAnchor="middle" fontSize={1.2}>⭐</text>
          {[[-1, 0.5], [1.2, 1.6], [-1.6, 2.4], [0.4, -0.8]].map(([dx, dy], k) => <circle key={k} cx={dx} cy={dy} r={0.3} fill={['#FF4D5E', '#FFD27A', '#5EEAD4', '#F472B6'][k]} />)}
        </g>
        <rect x={x + w - 9} y={y + 3} width={6} height={1.8} fill="#6B6B78" />
        <text x={x + w - 6} y={y + 4.4} textAnchor="middle" fontSize={1.3}>🔥</text>
      </g>
    );
    case 'kitchen': return (
      <g>
        <rect x={x + 1} y={y + 1.4} width={w - 2} height={2.2} fill="#D0C4B0" />
        {[0, 1, 2].map((k) => <g key={k}><rect x={x + 8 + k * 4} y={y + 1.6} width={3} height={1.8} fill="#3A3A44" /><circle cx={x + 9.5 + k * 4} cy={y + 2.5} r={0.5} fill="#FB923C" /></g>)}
        <rect x={x + 8} y={y + 9} width={8} height={3} rx={0.4} fill="#8A5A32" />
        {Array.from({ length: 6 }, (_, k) => <text key={k} x={x + 8.6 + k * 1.2} y={y + 11} fontSize={1}>🍪</text>)}
      </g>
    );
    case 'boiler': return (
      <g>
        <circle cx={x + w / 2 + 2} cy={y + h / 2} r={3.6} fill="#6B6B78" stroke="#2A2A33" strokeWidth={0.3} />
        <circle cx={x + w / 2 + 2} cy={y + h / 2} r={1.4} fill="#FB923C" opacity=".8" className="ls-glow" />
        <path d={`M${x + 1} ${y + 4} H ${x + w - 1} M ${x + w - 3} ${y + 4} V ${y + h - 1}`} stroke="#8A8A98" strokeWidth={0.6} fill="none" />
      </g>
    );
    case 'stables': return (
      <g>
        {[0, 1, 2, 3].map((k) => <g key={k}><rect x={x + 2 + k * 6} y={y + 1.4} width={5} height={5} fill="#7A5A2A" stroke="#3A2A10" strokeWidth={0.2} /><text x={x + 4.5 + k * 6} y={y + 5} textAnchor="middle" fontSize={2.4}>🦌</text></g>)}
        {[0, 1, 2].map((k) => <ellipse key={k} cx={x + 6 + k * 6} cy={y + h - 3} rx={1.6} ry={0.9} fill="#E8C46B" />)}
      </g>
    );
    default: return null;
  }
}

/** An elf seen from the front, about 2.5 units tall; feet at (0, 0). */
export function ElfSprite({ color, ghost, walk = 0 }: { color: string; ghost?: boolean; walk?: number }) {
  if (ghost) return (
    <g opacity={0.6}>
      <path d="M-1 -1.6 Q -1 -3.4 0 -3.4 Q 1 -3.4 1 -1.6 L 1 0.2 Q 0.66 -0.2 0.33 0.2 Q 0 -0.2 -0.33 0.2 Q -0.66 -0.2 -1 0.2 Z" fill="#EAF4FF" stroke="#9FB0D6" strokeWidth={0.08} />
      <circle cx={-0.35} cy={-2.3} r={0.14} fill="#1A1022" /><circle cx={0.35} cy={-2.3} r={0.14} fill="#1A1022" />
      <path d="M-0.9 -3.1 L 0 -4.3 L 0.9 -3.1 Z" fill={color} opacity={0.7} />
    </g>
  );
  const step = Math.sin(walk) * 0.18;
  return (
    <g>
      <ellipse cx={0} cy={0.05} rx={0.9} ry={0.28} fill="#000" opacity={0.35} />
      <rect x={-0.5 + step} y={-0.7} width={0.36} height={0.7} fill="#1E3A2A" /><rect x={0.14 - step} y={-0.7} width={0.36} height={0.7} fill="#1E3A2A" />
      <path d="M-0.9 -0.6 L -0.65 -2 L 0.65 -2 L 0.9 -0.6 Z" fill={color} stroke="#1A1022" strokeWidth={0.08} />
      <rect x={-0.7} y={-1.3} width={1.4} height={0.18} fill="#2A1A10" />
      <path d="M-0.65 -2 q0.65 0.4 1.3 0 q-0.65 -0.18 -1.3 0 Z" fill="#fff" />
      <path d="M-0.8 -2.75 l-0.4 -0.25 l0.25 0.5 Z M0.8 -2.75 l0.4 -0.25 l-0.25 0.5 Z" fill="#F2C9A0" />
      <circle cx={0} cy={-2.7} r={0.75} fill="#F7D6B4" stroke="#1A1022" strokeWidth={0.08} />
      <circle cx={-0.27} cy={-2.75} r={0.1} fill="#1A1022" /><circle cx={0.27} cy={-2.75} r={0.1} fill="#1A1022" />
      <circle cx={-0.45} cy={-2.5} r={0.13} fill="#FF9A9A" opacity={0.6} /><circle cx={0.45} cy={-2.5} r={0.13} fill="#FF9A9A" opacity={0.6} />
      <path d="M-0.8 -3.15 Q -0.3 -4.6 1.0 -4.4 Q 0.3 -4.1 0.75 -3.2 Z" fill={color} stroke="#1A1022" strokeWidth={0.08} />
      <rect x={-0.85} y={-3.35} width={1.7} height={0.36} rx={0.18} fill="#fff" />
      <circle cx={1.02} cy={-4.4} r={0.24} fill="#F5B841" />
    </g>
  );
}

/** A frozen elf: the elf inside a block of ice. */
export function StatueSprite({ color }: { color: string }) {
  return (
    <g>
      <ElfSprite color={color} />
      <rect x={-1.25} y={-4.9} width={2.5} height={5.2} rx={0.35} fill="#BFE9FF" opacity={0.55} stroke="#E9FAFF" strokeWidth={0.12} />
      <path d="M-0.9 -4.4 L -0.3 -3.2 M0.6 -1.4 L 1 -0.6" stroke="#fff" strokeWidth={0.1} />
      <rect x={-1.05} y={-4.7} width={0.35} height={2} fill="#fff" opacity={0.6} />
      <text y={1.2} textAnchor="middle" fontSize={0.9}>❄️</text>
    </g>
  );
}
