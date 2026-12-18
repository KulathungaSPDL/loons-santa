import type { KartBody, KartEvent, KartSurface, KartTick } from '@loons-santa/shared';

export interface KartSnap { x: number; z: number; a: number; f: number; /** laps ×1000 */ prog: number }
export interface Snap { at: number; karts: Map<number, KartSnap>; gifts: Set<number> }

/**
 * Holds the last two server snapshots and interpolates between them, so 20 Hz updates render
 * smoothly at 60+ fps. Lives outside React: the 3D scene reads it every frame without re-rendering.
 */
export class KartNet {
  prev: Snap | null = null;
  cur: Snap | null = null;
  private listeners = new Set<(events: KartEvent[], snap: Snap) => void>();

  push(t: KartTick) {
    const karts = new Map<number, KartSnap>();
    for (let i = 0; i < t.p.length; i += 6) karts.set(t.p[i], { x: t.p[i + 1] / 100, z: t.p[i + 2] / 100, a: t.p[i + 3] / 100, f: t.p[i + 4], prog: t.p[i + 5] });
    this.prev = this.cur;
    this.cur = { at: performance.now(), karts, gifts: new Set(t.g) };
    if (t.e.length) for (const l of this.listeners) l(t.e, this.cur);
  }

  onEvents(fn: (events: KartEvent[], snap: Snap) => void) {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  /** 0…1 progress from the previous snapshot to the current one. */
  alpha(now = performance.now()) {
    if (!this.prev || !this.cur) return 1;
    const span = Math.max(30, Math.min(150, this.cur.at - this.prev.at));
    return Math.min(1, (now - this.cur.at) / span);
  }

  kart(slot: number, alpha: number): KartSnap | null {
    const c = this.cur?.karts.get(slot);
    if (!c) return null;
    const p = this.prev?.karts.get(slot);
    if (!p) return c;
    return { x: p.x + (c.x - p.x) * alpha, z: p.z + (c.z - p.z) * alpha, a: angleLerp(p.a, c.a, alpha), f: c.f, prog: c.prog };
  }

  reset() { this.prev = this.cur = null; }
}

export const angleLerp = (from: number, to: number, t: number) => {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return from + d * t;
};

// ——— Shared input + local state (mutated by the HUD and the scene, never re-rendered) ———

export interface KartInput {
  keys: Set<string>;
  /** Touch: steering -1…1, gas held, brake held. */
  touchSteer: number;
  touchGas: boolean;
  touchBrake: boolean;
  hit: boolean;
}

export interface KartLocal {
  body: KartBody;
  ready: boolean;
  lastSent: number;
  surface: KartSurface;
  speed: number;
  /** Slot of the nearest rival in hitting range, or 0. */
  target: number;
  lastHit: number;
  wrongWay: boolean;
  /** Bumps each time the kart hits something (for camera shake and sounds). */
  bonk: number;
  steer: number;
  /** My progress from the server, laps ×1000 (for the next-gate highlight and the HUD). */
  prog: number;
  /** My tick flags from the server. */
  f: number;
}

export const newInput = (): KartInput => ({ keys: new Set(), touchSteer: 0, touchGas: false, touchBrake: false, hit: false });
export const newLocal = (): KartLocal => ({
  body: { x: 0, z: 0, a: 0, vx: 0, vz: 0, hint: -1, spinUntil: 0, boostUntil: 0 },
  ready: false, lastSent: 0, surface: 'road', speed: 0, target: 0, lastHit: -1e9, wrongWay: false, bonk: 0, steer: 0, prog: 0, f: 0,
});
