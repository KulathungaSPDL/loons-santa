import type { BuildingId } from '@/types';

/** 2D illustrated versions of the village buildings (200×160), shared by cards, mini previews and destination pages. */
export function BuildingArt({ id, width = '100%' }: { id: BuildingId; width?: number | string }) {
  return (
    <svg viewBox="0 0 200 160" width={width} style={{ display: 'block', overflow: 'visible' }} aria-hidden>
      <defs>
        <radialGradient id={`ba-glow-${id}`} cx=".5" cy=".7" r=".6">
          <stop offset="0" stopColor="#FFC86B" stopOpacity=".45" />
          <stop offset="1" stopColor="#FFC86B" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="100" cy="112" rx="96" ry="60" fill={`url(#ba-glow-${id})`} />
      <ellipse cx="100" cy="146" rx="84" ry="10" fill="#E9EFF7" />
      {ART[id]}
    </svg>
  );
}

const win = (x: number, y: number, w = 16, h = 20) => (
  <g key={`${x}-${y}`}>
    <rect x={x - 2} y={y - 2} width={w + 4} height={h + 4} rx="2" fill="#4A2C20" />
    <rect x={x} y={y} width={w} height={h} rx="1" fill="#FFC86B" />
    <path d={`M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}`} stroke="#6B3E22" strokeWidth="1.5" />
  </g>
);

const ART: Record<BuildingId, React.ReactNode> = {
  'santa-room': (
    <g>
      <rect x="128" y="34" width="14" height="30" fill="#5B3A2E" /><rect x="125" y="31" width="20" height="6" rx="2" fill="#EEF3F9" />
      <rect x="44" y="72" width="112" height="74" fill="#B93643" />
      <path d="M34 76 100 26l66 50z" fill="#EEF3F9" />
      <path d="M34 76l66-50 66 50-6 4c-8-4-12 6-20 2s-10 6-18 2-12 6-22 2-10 6-18 2-12 6-20 2z" fill="#DDE6F2" />
      {win(56, 92)}{win(128, 92)}
      <path d="M88 146v-30a12 12 0 0 1 24 0v30z" fill="#4A2C20" />
      <circle cx="100" cy="104" r="7" fill="none" stroke="#2E6B5E" strokeWidth="4" /><circle cx="100" cy="110" r="2.5" fill="#B93643" />
      {[...Array(9)].map((_, i) => <circle key={i} cx={46 + i * 13.5} cy={78 + (i % 2) * 2} r="2.6" fill={i % 2 ? '#FF4D5E' : '#FFCF6B'} />)}
      <circle cx="100" cy="56" r="7" fill="#FFD98F" />
    </g>
  ),
  games: (
    <g>
      <rect x="36" y="56" width="128" height="90" rx="4" fill="#5B3FA0" />
      <rect x="32" y="50" width="136" height="10" rx="4" fill="#EEF3F9" />
      <path d="M68 146v-34a32 32 0 0 1 64 0v34z" fill="#1C2338" />
      <path d="M76 146v-32a24 24 0 0 1 48 0v32z" fill="#FFC86B" />
      {[...Array(11)].map((_, i) => { const a = Math.PI * (i / 10); return <circle key={i} cx={100 + Math.cos(a) * 38} cy={114 - Math.sin(a) * 38} r="3" fill={i % 2 ? '#FF6FB5' : '#FFCF6B'} />; })}
      {[0, 1, 2, 3, 4].map((i) => <rect key={`l${i}`} x="40" y={66 + i * 16} width="10" height="16" fill={i % 2 ? '#B93643' : '#F5EBD6'} />)}
      {[0, 1, 2, 3, 4].map((i) => <rect key={`r${i}`} x="150" y={66 + i * 16} width="10" height="16" fill={i % 2 ? '#B93643' : '#F5EBD6'} />)}
      <rect x="40" y="62" width="120" height="3" fill="#6FE3FF" />
      <path d="M100 14l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#FFCF6B" /><rect x="98" y="34" width="4" height="16" fill="#1C2338" />
    </g>
  ),
  'wish-wall': (
    <g>
      <rect x="40" y="62" width="120" height="74" fill="#8A5A3C" />
      <path d="M40 62a60 40 0 0 1 120 0z" fill="#8A5A3C" />
      <rect x="34" y="60" width="10" height="86" fill="#5B3A2E" /><rect x="156" y="60" width="10" height="86" fill="#5B3A2E" />
      {['#F5EBD6', '#FFD98F', '#F4A7B0', '#A7E0CF', '#B9C8F5', '#FFFFFF'].flatMap((c, i) => [0, 1, 2].map((r) => (
        <rect key={`${i}-${r}`} x={50 + i * 17} y={72 + r * 20} width="13" height="14" fill={c} transform={`rotate(${((i + r) % 3) * 4 - 4} ${56 + i * 17} ${79 + r * 20})`} />
      )))}
      <rect x="72" y="34" width="56" height="12" rx="2" fill="#D8AE61" />
      <path d="M86 30c4-14 24-14 28 0" fill="#EEF3F9" />
      <g><rect x="18" y="96" width="4" height="50" fill="#1C2338" /><rect x="14" y="88" width="12" height="10" rx="2" fill="#FFD98F" /></g>
      <g><rect x="178" y="96" width="4" height="50" fill="#1C2338" /><rect x="174" y="88" width="12" height="10" rx="2" fill="#FFD98F" /></g>
    </g>
  ),
  'photo-studio': (
    <g>
      <rect x="40" y="62" width="120" height="84" fill="#2B4C7E" />
      <rect x="34" y="50" width="132" height="16" fill="#1C2338" /><rect x="32" y="46" width="136" height="6" rx="3" fill="#EEF3F9" />
      <rect x="76" y="22" width="48" height="28" rx="4" fill="#1C2338" /><circle cx="100" cy="36" r="9" fill="#D8AE61" /><circle cx="100" cy="36" r="5" fill="#6FE3FF" />
      <rect x="112" y="16" width="10" height="6" fill="#FFF6DA" />
      <circle cx="84" cy="102" r="26" fill="#D8AE61" /><circle cx="84" cy="102" r="21" fill="#FFC86B" /><circle cx="84" cy="102" r="8" fill="none" stroke="#1C2338" strokeWidth="3" />
      <rect x="124" y="104" width="26" height="42" fill="#D8AE61" /><rect x="128" y="108" width="18" height="38" fill="#4A2C20" />
      {[...Array(8)].map((_, i) => <rect key={i} x={42 + i * 15} y="66" width="15" height="8" fill={i % 2 ? '#1C2338' : '#F5EBD6'} />)}
    </g>
  ),
  awards: (
    <g>
      <rect x="56" y="70" width="88" height="76" fill="#E4DCCB" />
      {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={58 + i * 15} y="62" width="9" height="10" fill="#E4DCCB" />)}
      {[[36, 74, '#B93643'], [148, 74, '#B93643']].map(([x, y, c]) => (
        <g key={x as number}><rect x={x as number} y={y as number} width="18" height="72" fill="#D6CCB8" /><path d={`M${(x as number) - 4} ${y}l13-26 13 26z`} fill={c as string} /><rect x={(x as number) + 6} y={(y as number) + 20} width="6" height="12" fill="#FFC86B" /></g>
      ))}
      <rect x="86" y="40" width="28" height="34" fill="#D6CCB8" /><path d="M82 42l18-32 18 32z" fill="#D8AE61" />
      <path d="M100 4l3 5-3 5-3-5z" fill="#FFCF6B" />
      <path d="M86 146v-24a14 14 0 0 1 28 0v24z" fill="#4A2C20" />
      <rect x="80" y="96" width="40" height="8" fill="#D8AE61" />
      {win(64, 82, 10, 16)}{win(126, 82, 10, 16)}
      <path d="M45 48v-10l12 4z" fill="#D8AE61" /><path d="M157 48v-10l12 4z" fill="#D8AE61" />
    </g>
  ),
  stadium: (
    <g>
      <ellipse cx="100" cy="118" rx="84" ry="32" fill="#8E2532" />
      <ellipse cx="100" cy="110" rx="84" ry="30" fill="#B93643" />
      <ellipse cx="100" cy="110" rx="70" ry="22" fill="#C9D6E8" />
      <ellipse cx="100" cy="110" rx="52" ry="15" fill="none" stroke="#8A6A50" strokeWidth="9" />
      <path d="M16 110c0 18 38 32 84 32s84-14 84-32" stroke="#F5EBD6" strokeWidth="3" fill="none" />
      {[[22, 70], [178, 70], [44, 54], [156, 54]].map(([x, y]) => (
        <g key={x}><rect x={x - 2} y={y} width="4" height={110 - y} fill="#1C2338" /><rect x={x - 8} y={y - 6} width="16" height="8" rx="2" fill="#FFF6DA" /></g>
      ))}
      <g transform="translate(118 104)"><rect width="16" height="8" rx="2" fill="#B93643" /><rect x="14" y="-6" width="10" height="10" rx="2" fill="#7A5236" /><circle cx="25" cy="-2" r="2" fill="#FF4D5E" /></g>
    </g>
  ),
  'gift-shop': (
    <g>
      <rect x="40" y="76" width="120" height="70" fill="#C46A2F" />
      <rect x="36" y="70" width="128" height="8" rx="3" fill="#EEF3F9" />
      {[...Array(10)].map((_, i) => <path key={i} d={`M${40 + i * 12} 86h12l-2 14h-8z`} fill={i % 2 ? '#B93643' : '#F5EBD6'} />)}
      <rect x="50" y="106" width="50" height="34" fill="#FFD98F" />
      <rect x="116" y="104" width="28" height="42" fill="#4A2C20" />
      <g><rect x="52" y="30" width="44" height="40" fill="#B93643" /><rect x="70" y="30" width="8" height="40" fill="#D8AE61" /><rect x="52" y="46" width="44" height="8" fill="#D8AE61" /></g>
      <g><rect x="100" y="42" width="34" height="28" fill="#2E6B5E" /><rect x="114" y="42" width="6" height="28" fill="#F5EBD6" /></g>
      <g><rect x="62" y="8" width="26" height="22" fill="#D8AE61" /><rect x="72" y="8" width="6" height="22" fill="#B93643" /></g>
      <path d="M75 8c-8-10 2-12 0 0 6-10 14-6 0 0" stroke="#B93643" strokeWidth="3" fill="none" />
    </g>
  ),
  'christmas-tree': (
    <g>
      <rect x="94" y="128" width="12" height="16" fill="#4A2F22" />
      <path d="M100 20l50 110H50z" fill="#173C37" />
      <path d="M100 20l34 76H66z" fill="#21524A" />
      <path d="M62 110q38 18 76-8M72 84q28 14 56-6M82 58q18 10 36-4" stroke="#D8AE61" strokeWidth="2.5" fill="none" strokeDasharray="1 5" strokeLinecap="round" />
      {[[80, 100, '#FF4D5E'], [118, 92, '#FFCF6B'], [96, 72, '#7FE0C2'], [110, 116, '#FF4D5E'], [86, 122, '#FFF6DA'], [126, 120, '#FFCF6B'], [104, 50, '#FF4D5E']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r="4" fill={c as string} className="ls-twinkle" style={{ animationDelay: `${i * 0.4}s` }} />
      ))}
      <path d="M100 4l4 9 10 1-8 6 3 10-9-5-9 5 3-10-8-6 10-1z" fill="#FFCF6B" />
      <rect x="58" y="130" width="20" height="16" fill="#B93643" /><rect x="122" y="132" width="18" height="14" fill="#D8AE61" />
    </g>
  ),
};
