/**
 * Snowball Showdown: a real-time 3D team game. The arena, movement rules and collision live here so
 * the server (authority) and the browser (instant local movement) agree exactly.
 */

export const SNOW = {
  /** Arena half-width (x) and half-depth (z). */
  hw: 30,
  hd: 20,
  playerR: 0.55,
  speed: 7,
  carrySpeed: 5.6,
  goldSpeed: 4.8,
  ballSpeed: 22,
  ballLifeMs: 720,
  ballR: 0.22,
  throwCooldownMs: 550,
  freezeMs: 3_000,
  shieldMs: 1_500,
  thawRange: 1.5,
  pickupRange: 1.25,
  tickMs: 50,
  countdownMs: 4_000,
  goldEveryMs: 40_000,
  goldValue: 3,
} as const;

/** Durations the host can pick (seconds). */
export const SNOW_DURATIONS = [90, 120, 180] as const;

export interface SnowBase { x: number; z: number; r: number }
export interface SnowWall { x: number; z: number; hw: number; hd: number }
export interface SnowTree { x: number; z: number; r: number }

/** Team 0 (red) defends the west sleigh, team 1 (green) the east. Mirror-symmetric, so it's fair. */
export const SNOW_BASES: readonly SnowBase[] = [
  { x: -25, z: 0, r: 4.5 },
  { x: 25, z: 0, r: 4.5 },
];

const mirror = <T extends { x: number; z: number }>(list: T[]): T[] => {
  const out: T[] = [];
  const seen = new Set<string>();
  for (const o of list) for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const m = { ...o, x: o.x * sx, z: o.z * sz };
    const key = `${m.x},${m.z}`;
    if (!seen.has(key)) { seen.add(key); out.push(m); }
  }
  return out;
};

/** Snow-fort walls (axis-aligned boxes). */
export const SNOW_WALLS: readonly SnowWall[] = [
  ...mirror([{ x: 0, z: 6, hw: 3.2, hd: 0.6 }]),
  ...mirror([{ x: 9, z: 0, hw: 0.6, hd: 3.4 }]),
  ...mirror([{ x: 16, z: 11, hw: 2.6, hd: 0.6 }]),
  ...mirror([{ x: 18, z: 4.2, hw: 0.6, hd: 1.5 }]),
  ...mirror([{ x: 5, z: 14.5, hw: 0.6, hd: 2.2 }]),
];

/** Pine trees (circles). */
export const SNOW_TREES: readonly SnowTree[] = [
  ...mirror([{ x: 8, z: 12, r: 1.1 }]),
  ...mirror([{ x: 22, z: 15, r: 1.2 }]),
  ...mirror([{ x: 0, z: 16, r: 1.2 }]),
  ...mirror([{ x: 13.5, z: 5, r: 0.9 }]),
  ...mirror([{ x: 27, z: 9, r: 1 }]),
];

/** Pushes a circle out of walls, trees and the arena edge. */
export function resolveCircle(x: number, z: number, r: number = SNOW.playerR): [number, number] {
  for (let pass = 0; pass < 2; pass++) {
    for (const w of SNOW_WALLS) {
      const cx = Math.max(w.x - w.hw, Math.min(x, w.x + w.hw));
      const cz = Math.max(w.z - w.hd, Math.min(z, w.z + w.hd));
      let dx = x - cx, dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        x = cx + (dx / d) * r; z = cz + (dz / d) * r;
      } else {
        // Centre inside the box: leave by the nearest face.
        const pushes = [[w.x - w.hw - r - x, 0], [w.x + w.hw + r - x, 0], [0, w.z - w.hd - r - z], [0, w.z + w.hd + r - z]];
        pushes.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
        dx = pushes[0][0]; dz = pushes[0][1];
        x += dx; z += dz;
      }
    }
    for (const t of SNOW_TREES) {
      const dx = x - t.x, dz = z - t.z;
      const min = t.r + r;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min) {
        const d = Math.sqrt(d2) || 1e-3;
        x = t.x + (dx / d) * min; z = t.z + (dz / d) * min;
      }
    }
    x = Math.max(-SNOW.hw + r, Math.min(SNOW.hw - r, x));
    z = Math.max(-SNOW.hd + r, Math.min(SNOW.hd - r, z));
  }
  return [x, z];
}

/** True if a point (a snowball) is inside an obstacle. */
export function hitsObstacle(x: number, z: number): boolean {
  if (Math.abs(x) > SNOW.hw || Math.abs(z) > SNOW.hd) return true;
  for (const w of SNOW_WALLS) if (Math.abs(x - w.x) <= w.hw + SNOW.ballR && Math.abs(z - w.z) <= w.hd + SNOW.ballR) return true;
  for (const t of SNOW_TREES) if ((x - t.x) ** 2 + (z - t.z) ** 2 <= (t.r * 0.8) ** 2) return true;
  return false;
}

export function inBase(team: number, x: number, z: number) {
  const b = SNOW_BASES[team];
  return !!b && (x - b.x) ** 2 + (z - b.z) ** 2 <= b.r * b.r;
}

export function speedFor(carrying: 0 | 1 | 2) {
  return carrying === 2 ? SNOW.goldSpeed : carrying === 1 ? SNOW.carrySpeed : SNOW.speed;
}

// ——— Network messages ———

/** Player flag bits in a tick. */
export const SF = { carry: 1, gold: 2, frozen: 4, shield: 8 } as const;

export type SnowEvent =
  | { k: 'hit'; a: number; b: number }
  | { k: 'splat'; x: number; z: number }
  | { k: 'deliver'; a: number; v: number; team: number }
  | { k: 'thaw'; a: number; b: number }
  | { k: 'pick'; a: number; gold: boolean }
  | { k: 'drop'; a: number }
  | { k: 'gold' };

/**
 * 20× a second while playing. Numbers are flattened and ×100 to keep packets small for 60 players.
 * p: [slot, x, z, angle, flags]…  b: [id, x, z]…  g: [id, x, z, gold]…
 */
export interface SnowTick { p: number[]; b: number[]; g: number[]; s: [number, number]; e: SnowEvent[] }

export interface SnowStats { gifts: number; hits: number; thaws: number; frozen: number }
