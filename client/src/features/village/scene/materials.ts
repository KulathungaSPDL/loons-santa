import * as THREE from 'three';

/** Shared materials: created once, reused by every building. */
const std = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...extra });

export const M = {
  snow: std('#EEF3F9', { roughness: 1 }),
  snowShade: std('#C9D6E8', { roughness: 1 }),
  wood: std('#5B3A2E'),
  woodLight: std('#8A5A3C'),
  stone: std('#8E97AB'),
  dark: std('#1C2338'),
  gold: std('#D8AE61', { metalness: 0.6, roughness: 0.35 }),
  ruby: std('#B93643'),
  pine: std('#173C37'),
  pineLight: std('#21524A'),
  cream: std('#F5EBD6'),
  star: std('#F2C869', { metalness: 0.35, roughness: 0.3, emissive: '#FFB83D', emissiveIntensity: 0.85 }),
  window: new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFC46B').multiplyScalar(1.6), toneMapped: false }),
  windowWarm: new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFD98F').multiplyScalar(1.8), toneMapped: false }),
  bulbWhite: new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFF6DA').multiplyScalar(2), toneMapped: false }),
  bulbRed: new THREE.MeshBasicMaterial({ color: new THREE.Color('#FF4D5E').multiplyScalar(1.6), toneMapped: false }),
  bulbGold: new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFCF6B').multiplyScalar(1.8), toneMapped: false }),
  neonPink: new THREE.MeshBasicMaterial({ color: new THREE.Color('#FF6FB5').multiplyScalar(1.5), toneMapped: false }),
  neonCyan: new THREE.MeshBasicMaterial({ color: new THREE.Color('#6FE3FF').multiplyScalar(1.5), toneMapped: false }),
};

export const colorMat = (() => {
  const cache = new Map<string, THREE.MeshStandardMaterial>();
  return (color: string) => {
    if (!cache.has(color)) cache.set(color, std(color));
    return cache.get(color)!;
  };
})();

/** Soft radial sprite texture used for cheap "bloom" halos. */
export const glowTexture = (() => {
  let tex: THREE.Texture | null = null;
  return () => {
    if (tex) return tex;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.25, 'rgba(255,255,255,.45)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
})();

/** Triangular-prism roof geometry (ridge along X). */
export function roofGeometry(width: number, depth: number, height: number) {
  const shape = new THREE.Shape();
  shape.moveTo(-depth / 2, 0);
  shape.lineTo(0, height);
  shape.lineTo(depth / 2, 0);
  shape.lineTo(-depth / 2, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

export function starGeometry(outer = 0.6, inner = 0.26, depth = 0.18) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 });
  geo.center();
  return geo;
}
