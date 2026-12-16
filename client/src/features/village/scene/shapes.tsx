/** Smooth procedural geometry shared by the village scene. */
import { extend } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const RoundedGeometry = extend(RoundedBoxGeometry);

/** Drop-in for <boxGeometry>: softly rounded edges that catch the light. */
export function RoundedBox({ args: [w, h, d] }: { args: [number, number, number] }) {
  return <RoundedGeometry args={[w, h, d, 3, Math.min(0.07, Math.min(w, h, d) * 0.3)]} />;
}

/** Gable roof with a thick, rounded blanket of snow (ridge along X). */
export function snowRoofGeometry(width: number, depth: number, height: number) {
  const bevel = Math.min(width, depth, height) * 0.09;
  const s = new THREE.Shape();
  s.moveTo(-depth / 2 + bevel, bevel);
  s.quadraticCurveTo(-depth * 0.2, height * 0.5, -depth * 0.06, height * 0.93);
  s.quadraticCurveTo(0, height, depth * 0.06, height * 0.93);
  s.quadraticCurveTo(depth * 0.2, height * 0.5, depth / 2 - bevel, bevel);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, curveSegments: 8, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4 });
  geo.translate(0, 0, -width / 2 + bevel);
  geo.rotateY(Math.PI / 2);
  return geo;
}

export interface FirTier { y: number; r: number; h: number }

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Radius of a fir tier at distance t (0 = tip, 1 = bough ends). */
const firProfile = (t: number) => t ** 1.25;

/**
 * A fir tree: layered skirts with rippled, drooping boughs, tinted per vertex from
 * deep green near the trunk to snow on the bough tips. One geometry, one draw call.
 */
export function firGeometry(tiers: FirTier[], { segments = 72, rings = 10, boughs = 11, snow = 0.7 } = {}) {
  const deep = new THREE.Color('#123B32');
  const lush = new THREE.Color('#2C7360');
  const white = new THREE.Color('#EAF1FB');
  const c = new THREE.Color();
  const parts = tiers.map((tier, ti) => {
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= rings; j++) {
      const t = j / rings;
      for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const wave = 0.5 + 0.5 * Math.cos(a * boughs + ti * 1.9);
        const r = tier.r * firProfile(t) * (1 - 0.13 * (1 - wave) * t * t);
        const y = tier.y + tier.h / 2 - tier.h * t - tier.h * 0.07 * wave * t ** 4;
        pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
        c.copy(deep).lerp(lush, smooth(0.15, 0.85, t) * (0.55 + 0.45 * wave));
        c.lerp(white, smooth(0.78, 1.04, t + wave * 0.1) * snow * (0.45 + 0.55 * wave));
        col.push(c.r, c.g, c.b);
      }
    }
    // close the underside
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pos.push(Math.cos(a) * tier.r * 0.3, tier.y - tier.h * 0.36, Math.sin(a) * tier.r * 0.3);
      col.push(0.006, 0.024, 0.019);
    }
    const row = segments + 1;
    for (let j = 0; j <= rings; j++) {
      for (let i = 0; i < segments; i++) {
        const k = j * row + i;
        idx.push(k, k + 1, k + row, k + 1, k + row + 1, k + row);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
  return mergeGeometries(parts)!;
}

const FOREST_FIR: FirTier[] = [
  { y: 1.0, r: 1.05, h: 1.5 },
  { y: 1.75, r: 0.84, h: 1.35 },
  { y: 2.45, r: 0.6, h: 1.2 },
  { y: 3.05, r: 0.36, h: 0.95 },
];

/** Lighter fir for instanced forests (about 3.5 units tall, standing on y = 0). */
export const forestFirGeometry = () => firGeometry(FOREST_FIR, { segments: 28, rings: 5, boughs: 7, snow: 0.5 });

/** Outer radius of a fir at height y, for hanging lights and garlands on it. */
export const firRadiusAt = (tiers: FirTier[], y: number) =>
  tiers.reduce((best, t) => {
    const k = (t.y + t.h / 2 - y) / t.h;
    return k >= 0 && k <= 1 ? Math.max(best, t.r * firProfile(k)) : best;
  }, 0);

/** Snow level: perfectly flat under the village, rolling into soft hills beyond it. */
export function groundY(x: number, z: number) {
  const r = Math.hypot(x, z);
  const k = smooth(23, 46, r);
  return k * ((r - 23) * 0.1 + Math.sin(x * 0.11) * Math.cos(z * 0.09) * 1.5 + Math.sin(x * 0.05 + z * 0.07) * 1.1);
}

/** A continuous ring of snow-capped mountains, shaped by layered waves. */
export function ridgeGeometry(radius: number, height: number, phase: number, rock: string, cap: string) {
  const seg = 360;
  const rows = 16;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const rockC = new THREE.Color(rock);
  const capC = new THREE.Color(cap);
  const c = new THREE.Color();
  // Whole-number frequencies, so the ring joins up without a seam.
  const peak = (a: number) => {
    const ridge = (n: number, p: number) => 1 - Math.abs(Math.sin((a * n) / 2 + p));
    return 0.3 + 0.42 * ridge(14, phase) ** 1.5 + 0.2 * ridge(32, phase * 2.3) + 0.08 * ridge(74, phase * 3.1);
  };
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const crag = Math.sin(a * 60 + v * 9 + phase) * 0.5 + Math.sin(a * 118 - v * 14) * 0.3;
      const r = radius + v * height * 0.75 + crag * 2.2 * Math.sin(v * Math.PI);
      const y = height * peak(a) * v;
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      c.copy(rockC).lerp(capC, smooth(0.34, 0.6, y / height + crag * 0.07));
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < seg; i++) {
      const k = j * (seg + 1) + i;
      idx.push(k, k + seg + 1, k + 1, k + 1, k + seg + 1, k + seg + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
