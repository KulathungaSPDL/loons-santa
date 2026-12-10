import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';

interface Flake { x: number; y: number; r: number; vy: number; vx: number; phase: number; depth: number }

/**
 * Canvas snowfall with three depth layers. One canvas, one rAF loop,
 * density scales with viewport area, pauses when the tab is hidden.
 */
export function Snowfall({ density = 1, zIndex = 5, burst = false }: { density?: number; zIndex?: number; burst?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const burstRef = useRef(burst);
  burstRef.current = burst;

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    let w = 0, h = 0, raf = 0, flakes: Flake[] = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const make = (y?: number): Flake => {
      const depth = Math.random();
      return {
        x: Math.random() * w,
        y: y ?? Math.random() * h,
        r: 0.6 + depth * 2.6,
        vy: 0.25 + depth * 1.1,
        vx: (Math.random() - 0.5) * 0.3,
        phase: Math.random() * Math.PI * 2,
        depth,
      };
    };

    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(260, (w * h) / 9000) * density * (reduced ? 0.4 : 1));
      flakes = Array.from({ length: count }, () => make());
    };
    resize();
    window.addEventListener('resize', resize);

    let t = 0;
    const draw = () => {
      t += 0.01;
      ctx.clearRect(0, 0, w, h);
      const speed = burstRef.current ? 4 : 1;
      for (const f of flakes) {
        if (!reduced) {
          f.y += f.vy * speed;
          f.x += f.vx + Math.sin(t * 1.5 + f.phase) * 0.35 * (0.4 + f.depth);
          if (f.y > h + 5) Object.assign(f, make(-5));
          if (f.x > w + 5) f.x = -5; else if (f.x < -5) f.x = w + 5;
        }
        ctx.beginPath();
        ctx.fillStyle = `rgba(255, 250, 240, ${0.35 + f.depth * 0.6})`;
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!reduced) raf = requestAnimationFrame(draw);
    };
    draw();

    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduced) raf = requestAnimationFrame(draw);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [density, reduced]);

  return <canvas ref={ref} aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex }} />;
}
