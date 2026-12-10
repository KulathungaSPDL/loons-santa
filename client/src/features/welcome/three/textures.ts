import * as THREE from 'three';

/** Procedural textures (no network, no image files). Each is built once. */
const cache = new Map<string, THREE.Texture>();

function make(key: string, size: number, paint: (g: CanvasRenderingContext2D, s: number) => void) {
  if (cache.has(key)) return cache.get(key)!;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d')!, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

/** Soft round glow for halos, lamps, sparkles. */
export const glowTex = () =>
  make('glow', 128, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.2, 'rgba(255,255,255,.55)');
    r.addColorStop(0.5, 'rgba(255,255,255,.12)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });

/** Fluffy cloud puff: several overlapping soft blobs. */
export const cloudTex = () =>
  make('cloud', 256, (g, s) => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 26; i++) {
      const x = s * (0.25 + rnd() * 0.5), y = s * (0.35 + rnd() * 0.35), r = s * (0.12 + rnd() * 0.2);
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,255,255,.55)');
      grd.addColorStop(0.6, 'rgba(255,255,255,.18)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  });

/** Four-point twinkle star for the sparkle trail. */
export const sparkleTex = () =>
  make('sparkle', 128, (g, s) => {
    const c = s / 2;
    const r = g.createRadialGradient(c, c, 0, c, c, c);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.15, 'rgba(255,240,200,.8)');
    r.addColorStop(0.4, 'rgba(255,220,150,.15)');
    r.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(255,250,230,.9)';
    g.beginPath();
    g.moveTo(c, 4); g.lineTo(c + 5, c - 5); g.lineTo(s - 4, c); g.lineTo(c + 5, c + 5);
    g.lineTo(c, s - 4); g.lineTo(c - 5, c + 5); g.lineTo(4, c); g.lineTo(c - 5, c - 5);
    g.closePath();
    g.fill();
  });

/** Subtle sparkly snow surface. */
export const snowTex = () => {
  const t = make('snow', 256, (g, s) => {
    g.fillStyle = '#E8EEF8';
    g.fillRect(0, 0, s, s);
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 900; i++) {
      const v = 215 + rnd() * 40;
      g.fillStyle = `rgba(${v},${v + 5},255,${0.25 + rnd() * 0.4})`;
      g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(30, 30);
  return t;
};
