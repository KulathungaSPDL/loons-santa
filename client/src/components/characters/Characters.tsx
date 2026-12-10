/**
 * The Loons Santa character family. Shared rules: big round heads (~45% of
 * height), dot eyes with a white highlight, rosy cheeks, soft top-lit
 * gradients, no outlines. viewBox is always 0 0 120 160, feet on y=156.
 */
import type { SVGProps } from 'react';

type CharProps = SVGProps<SVGSVGElement> & { size?: number; animated?: boolean };

const Eye = ({ cx, cy }: { cx: number; cy: number }) => (
  <g>
    <ellipse cx={cx} cy={cy} rx="3.6" ry="4.4" fill="#1B1A2E" />
    <circle cx={cx + 1.2} cy={cy - 1.6} r="1.3" fill="#fff" />
  </g>
);
const Cheek = ({ cx, cy }: { cx: number; cy: number }) => <ellipse cx={cx} cy={cy} rx="5" ry="3.2" fill="#F08A8A" opacity=".55" />;
const Shadow = () => <ellipse cx="60" cy="156" rx="34" ry="5" fill="#000" opacity=".25" />;

export function Elf({ size = 120, animated = true, ...rest }: CharProps) {
  return (
    <svg width={size} height={rest.width ? undefined : (size * 160) / 120} viewBox="0 0 120 160" {...rest}>
      <defs>
        <linearGradient id="elf-suit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3C8C6E" /><stop offset="1" stopColor="#1F5A48" /></linearGradient>
        <radialGradient id="elf-skin" cx=".4" cy=".35" r=".7"><stop offset="0" stopColor="#FFE3CC" /><stop offset="1" stopColor="#F2BE9A" /></radialGradient>
      </defs>
      <Shadow />
      <g className={animated ? 'ls-bob' : undefined}>
        {/* legs */}
        <rect x="46" y="128" width="10" height="20" rx="4" fill="#B93643" />
        <rect x="64" y="128" width="10" height="20" rx="4" fill="#F5EBD6" />
        <path d="M42 150c0-5 4-6 14-6v8H44c-2 0-2-1-2-2z" fill="#3A2A22" />
        <path d="M78 150c0-5-4-6-14-6v8h12c2 0 2-1 2-2z" fill="#3A2A22" />
        {/* body */}
        <path d="M36 132c0-24 10-38 24-38s24 14 24 38c0 4-3 6-6 6H42c-3 0-6-2-6-6z" fill="url(#elf-suit)" />
        <path d="M38 126h44v6H38z" fill="#2A2018" />
        <rect x="55" y="124" width="10" height="10" rx="2" fill="#D8AE61" />
        <path d="M48 96l12 14 12-14" fill="none" stroke="#B93643" strokeWidth="5" strokeLinejoin="round" />
        {/* arms */}
        <path d="M38 104c-8 6-12 14-12 20" stroke="url(#elf-suit)" strokeWidth="9" strokeLinecap="round" fill="none" />
        <circle cx="26" cy="126" r="5.5" fill="url(#elf-skin)" />
        <g className={animated ? 'ls-wave' : undefined}>
          <path d="M82 104c8-4 13-12 15-22" stroke="url(#elf-suit)" strokeWidth="9" strokeLinecap="round" fill="none" />
          <circle cx="97" cy="80" r="5.5" fill="url(#elf-skin)" />
        </g>
        {/* head */}
        <path d="M26 62c-8-6-12-2-10 4 2 5 8 8 14 8z" fill="#F2BE9A" />
        <path d="M94 62c8-6 12-2 10 4-2 5-8 8-14 8z" fill="#F2BE9A" />
        <circle cx="60" cy="66" r="30" fill="url(#elf-skin)" />
        <Eye cx={50} cy={66} />
        <Eye cx={70} cy={66} />
        <Cheek cx={42} cy={76} />
        <Cheek cx={78} cy={76} />
        <path d="M53 80c4 4 10 4 14 0" stroke="#7A3B2E" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        {/* hat */}
        <path d="M30 52c4-22 18-36 40-38 6 10 10 22 10 36z" fill="#B93643" />
        <path d="M70 14c10 2 18 8 22 18" stroke="#B93643" strokeWidth="8" strokeLinecap="round" fill="none" />
        <circle cx="93" cy="34" r="6" fill="#F5EBD6" />
        <rect x="27" y="46" width="66" height="10" rx="5" fill="#F5EBD6" />
      </g>
    </svg>
  );
}

export function Snowman({ size = 120, animated = true, ...rest }: CharProps) {
  return (
    <svg width={size} height={rest.width ? undefined : (size * 160) / 120} viewBox="0 0 120 160" {...rest}>
      <defs>
        <radialGradient id="sm-snow" cx=".38" cy=".3" r=".75"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".7" stopColor="#EAF0F7" /><stop offset="1" stopColor="#B9C7DA" /></radialGradient>
      </defs>
      <Shadow />
      <g className={animated ? 'ls-float' : undefined}>
        <circle cx="60" cy="122" r="34" fill="url(#sm-snow)" />
        <circle cx="60" cy="76" r="25" fill="url(#sm-snow)" />
        <circle cx="60" cy="112" r="3" fill="#2A2A3A" />
        <circle cx="60" cy="126" r="3" fill="#2A2A3A" />
        {/* scarf */}
        <path d="M36 92c14 7 34 7 48 0v9c-14 6-34 6-48 0z" fill="#B93643" />
        <path d="M72 98l6 22h-10l-4-20z" fill="#8E2532" />
        <path d="M44 94l4 6M54 96l3 6M66 96l-2 6" stroke="#F5EBD6" strokeWidth="2" opacity=".7" />
        {/* arms */}
        <path d="M30 100L10 84M16 89l-6-2M18 91l-2-7" stroke="#6B4A2F" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M90 100l20-18M104 87l6-1M102 89l1-7" stroke="#6B4A2F" strokeWidth="3.4" strokeLinecap="round" />
        {/* face */}
        <Eye cx={51} cy={72} />
        <Eye cx={69} cy={72} />
        <Cheek cx={45} cy={82} />
        <Cheek cx={75} cy={82} />
        <path d="M60 78l14 4-14 3z" fill="#E8762D" />
        <path d="M52 87c4 3 12 3 16 0" stroke="#2A2A3A" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        {/* hat */}
        <rect x="38" y="50" width="44" height="7" rx="3.5" fill="#1C2338" />
        <rect x="45" y="24" width="30" height="30" rx="4" fill="#1C2338" />
        <rect x="45" y="44" width="30" height="6" fill="#D8AE61" />
        <circle cx="74" cy="44" r="5" fill="#2E6B5E" /><circle cx="78" cy="40" r="2.4" fill="#B93643" />
      </g>
    </svg>
  );
}

export function Penguin({ size = 120, animated = true, ...rest }: CharProps) {
  return (
    <svg width={size} height={rest.width ? undefined : (size * 160) / 120} viewBox="0 0 120 160" {...rest}>
      <defs>
        <linearGradient id="pg-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2C3654" /><stop offset="1" stopColor="#171D33" /></linearGradient>
        <radialGradient id="pg-belly" cx=".45" cy=".35" r=".75"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#DCE3EE" /></radialGradient>
      </defs>
      <Shadow />
      <g className={animated ? 'ls-bob' : undefined}>
        <ellipse cx="46" cy="150" rx="11" ry="5" fill="#E8962D" />
        <ellipse cx="74" cy="150" rx="11" ry="5" fill="#E8962D" />
        <path d="M60 40c26 0 38 30 38 66 0 28-16 42-38 42s-38-14-38-42c0-36 12-66 38-66z" fill="url(#pg-body)" />
        <path d="M60 70c16 0 24 18 24 40 0 20-10 30-24 30s-24-10-24-30c0-22 8-40 24-40z" fill="url(#pg-belly)" />
        <path d="M24 92c-10 10-12 24-8 30 6-2 10-12 12-22z" fill="url(#pg-body)" />
        <path d="M96 92c10 10 12 24 8 30-6-2-10-12-12-22z" fill="url(#pg-body)" />
        <path d="M40 64c4-10 36-10 40 0-2 12-10 18-20 18s-18-6-20-18z" fill="url(#pg-belly)" />
        <Eye cx={50} cy={64} />
        <Eye cx={70} cy={64} />
        <Cheek cx={44} cy={74} />
        <Cheek cx={76} cy={74} />
        <path d="M54 72h12l-6 7z" fill="#E8962D" />
        {/* scarf */}
        <path d="M34 86c16 6 36 6 52 0v8c-16 6-36 6-52 0z" fill="#D8AE61" />
        <path d="M76 92l4 18h-8l-2-16z" fill="#B88E44" />
        {/* earmuffs */}
        <path d="M30 56c2-26 58-26 60 0" stroke="#B93643" strokeWidth="4" fill="none" />
        <circle cx="30" cy="60" r="8" fill="#F5EBD6" />
        <circle cx="90" cy="60" r="8" fill="#F5EBD6" />
      </g>
    </svg>
  );
}

export function Bear({ size = 120, animated = true, ...rest }: CharProps) {
  return (
    <svg width={size} height={rest.width ? undefined : (size * 160) / 120} viewBox="0 0 120 160" {...rest}>
      <defs>
        <radialGradient id="br-fur" cx=".4" cy=".3" r=".8"><stop offset="0" stopColor="#A8744A" /><stop offset="1" stopColor="#6E4428" /></radialGradient>
      </defs>
      <Shadow />
      <g className={animated ? 'ls-float' : undefined}>
        <ellipse cx="60" cy="122" rx="36" ry="32" fill="url(#br-fur)" />
        <ellipse cx="60" cy="128" rx="22" ry="20" fill="#E3C49E" />
        <ellipse cx="38" cy="148" rx="12" ry="8" fill="url(#br-fur)" />
        <ellipse cx="82" cy="148" rx="12" ry="8" fill="url(#br-fur)" />
        {/* mug of cocoa */}
        <rect x="50" y="108" width="20" height="18" rx="4" fill="#F5EBD6" />
        <path d="M70 112c6 0 6 10 0 10" stroke="#F5EBD6" strokeWidth="3" fill="none" />
        <rect x="52" y="108" width="16" height="4" rx="2" fill="#5A3420" />
        <ellipse cx="34" cy="116" rx="9" ry="12" fill="url(#br-fur)" transform="rotate(30 34 116)" />
        <ellipse cx="86" cy="116" rx="9" ry="12" fill="url(#br-fur)" transform="rotate(-30 86 116)" />
        <circle cx="34" cy="44" r="12" fill="url(#br-fur)" /><circle cx="34" cy="44" r="6" fill="#E3C49E" />
        <circle cx="86" cy="44" r="12" fill="url(#br-fur)" /><circle cx="86" cy="44" r="6" fill="#E3C49E" />
        <circle cx="60" cy="66" r="30" fill="url(#br-fur)" />
        <ellipse cx="60" cy="78" rx="14" ry="10" fill="#E3C49E" />
        <ellipse cx="60" cy="73" rx="5" ry="3.6" fill="#2A1A12" />
        <path d="M54 82c3 3 9 3 12 0" stroke="#2A1A12" strokeWidth="2" fill="none" strokeLinecap="round" />
        {/* sleepy eyes */}
        <path d="M44 62c3 3 7 3 10 0M66 62c3 3 7 3 10 0" stroke="#1B1A2E" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <Cheek cx={42} cy={74} />
        <Cheek cx={78} cy={74} />
        {/* santa hat */}
        <path d="M36 46c6-20 34-26 48-6z" fill="#B93643" />
        <rect x="34" y="40" width="52" height="9" rx="4.5" fill="#F5EBD6" />
      </g>
    </svg>
  );
}

/** Small Santa-in-sleigh with four reindeer, designed to read as a silhouette against the moon. */
export function SleighTeam({ width = 360, ...rest }: SVGProps<SVGSVGElement> & { width?: number }) {
  const deer = (x: number, d: number) => (
    <g transform={`translate(${x} ${d})`} key={x}>
      <path d="M0 18c6-6 18-6 26-2l6-10 4 2-4 10c4 2 4 6 2 8l-6 2 4 10h-4l-6-8-14 0-6 8h-4l4-10c-4-2-4-6-2-10z" fill="#3A2A22" />
      <path d="M33 6l2-6M33 6l5-3M35 2l3-2" stroke="#3A2A22" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  );
  return (
    <svg width={width} height={(width * 70) / 360} viewBox="0 0 360 70" {...rest}>
      <path d="M118 44C170 38 230 36 290 30" stroke="#D8AE61" strokeWidth="1" opacity=".6" />
      {deer(150, 14)}
      {deer(192, 10)}
      {deer(234, 6)}
      <g transform="translate(276 0)">
        {deer(0, 2)}
        <circle cx="36" cy="10" r="2.4" fill="#FF4D5E" className="ls-glow" />
      </g>
      {/* sleigh */}
      <path d="M40 30h64c6 0 8 8 4 14l-6 8H50c-12 0-20-8-18-18 2-4 4-4 8-4z" fill="#B93643" />
      <path d="M40 30h64" stroke="#D8AE61" strokeWidth="2.4" />
      <path d="M30 60h76c8 0 12-4 14-8" stroke="#D8AE61" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M48 52v8M96 52v8" stroke="#D8AE61" strokeWidth="2" />
      {/* santa */}
      <circle cx="74" cy="18" r="9" fill="#FFE3CC" />
      <path d="M62 30c0-10 6-14 12-14s12 4 12 14z" fill="#B93643" />
      <path d="M66 20c2 8 14 8 16 0 0 8-4 12-8 12s-8-4-8-12z" fill="#fff" />
      <path d="M64 13c2-10 16-12 22-2l6 4-4 2z" fill="#B93643" />
      <circle cx="92" cy="16" r="2.6" fill="#fff" />
      <path d="M86 24l10-8" stroke="#B93643" strokeWidth="4" strokeLinecap="round" />
      {/* gift sack */}
      <path d="M44 28c-4-12 4-20 12-18 8 2 10 10 6 18z" fill="#6B4A2F" />
      <rect x="48" y="16" width="8" height="8" rx="1.5" fill="#D8AE61" />
    </svg>
  );
}
