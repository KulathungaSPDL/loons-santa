import { useId } from 'react';
import type { OrnamentShape } from '@loons-santa/shared';
import { shade } from '@/utils/color';

/**
 * One ornament drawn in a 40×48 box: string loop + cap on top, body centred at (20, 28).
 * `size` is the width in px; pass 'fill' to stretch to the container width.
 */
export function OrnamentGlyph({ shape, color, size = 40 }: { shape: OrnamentShape; color: string; size?: number | 'fill' }) {
  const id = useId().replace(/:/g, '');
  const light = shade(color, 0.5);
  const dark = shade(color, -0.5);
  const fill = `url(#og-${id})`;
  return (
    <svg viewBox="0 0 40 48" width={size === 'fill' ? '100%' : size} height={size === 'fill' ? undefined : size * 1.2} aria-hidden style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <radialGradient id={`og-${id}`} cx=".36" cy=".3" r=".8">
          <stop offset="0" stopColor={light} />
          <stop offset=".5" stopColor={color} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
      </defs>
      {shape !== 'star' && shape !== 'snowflake' && (
        <>
          <circle cx="20" cy="4" r="2.6" fill="none" stroke="#D8AE61" strokeWidth="1.3" />
          <rect x="16" y="6.5" width="8" height="5" rx="1.2" fill="#D8AE61" />
        </>
      )}
      {shape === 'ball' && (
        <>
          <circle cx="20" cy="28" r="15" fill={fill} />
          <ellipse cx="15" cy="22" rx="5" ry="3.2" transform="rotate(-30 15 22)" fill="#fff" opacity=".38" />
          <path d="M6.5 30c8 3 19 3 27 0" stroke="#fff" strokeOpacity=".28" strokeWidth="1.2" fill="none" />
        </>
      )}
      {shape === 'bell' && (
        <>
          <path d="M20 11c-7 0-10 6-10.5 13-.4 6-3 9-4.5 11h30c-1.5-2-4.1-5-4.5-11C30 17 27 11 20 11z" fill={fill} />
          <circle cx="20" cy="38" r="3.4" fill="#D8AE61" />
          <path d="M14 18c1.5-2.5 3.5-3.5 5-3.8" stroke="#fff" strokeOpacity=".45" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </>
      )}
      {shape === 'heart' && (
        <>
          <path d="M20 42S5 32.5 5 22.5C5 17 9 13 13.5 13c3 0 5.2 1.6 6.5 3.8C21.3 14.6 23.5 13 26.5 13 31 13 35 17 35 22.5 35 32.5 20 42 20 42z" fill={fill} />
          <ellipse cx="12.5" cy="20" rx="3.2" ry="2.2" transform="rotate(-35 12.5 20)" fill="#fff" opacity=".4" />
        </>
      )}
      {shape === 'star' && (
        <>
          <path d="M20 4l2 8" stroke="#D8AE61" strokeWidth="1.2" />
          <path d="M20 10l5 10.3 11.3 1.6-8.2 8 2 11.2L20 35.8l-10.1 5.3 2-11.2-8.2-8 11.3-1.6z" fill={fill} stroke={light} strokeWidth=".8" strokeLinejoin="round" />
          <circle cx="16.5" cy="21" r="2" fill="#fff" opacity=".5" />
        </>
      )}
      {shape === 'snowflake' && (
        <g stroke={color} strokeWidth="2.6" strokeLinecap="round" fill="none">
          <path d="M20 4l0 7" stroke="#D8AE61" strokeWidth="1.2" />
          {[0, 60, 120].map((a) => (
            <g key={a} transform={`rotate(${a} 20 28)`}>
              <path d="M20 13v30" />
              <path d="M20 18l-3.5-3.5M20 18l3.5-3.5M20 38l-3.5 3.5M20 38l3.5 3.5" strokeWidth="2" />
            </g>
          ))}
          <circle cx="20" cy="28" r="3" fill={light} stroke="none" />
        </g>
      )}
    </svg>
  );
}
