import type { SnowEvent, SnowTick } from '@loons-santa/shared';

export interface PlayerSnap { x: number; z: number; a: number; f: number }
export interface GiftSnap { id: number; x: number; z: number; gold: boolean }
export interface Snap { at: number; players: Map<number, PlayerSnap>; balls: Map<number, { x: number; z: number }>; gifts: GiftSnap[]; s: [number, number] }

/**
 * Holds the last two server snapshots and interpolates between them, so 20 Hz updates render
 * smoothly at 60+ fps. Lives outside React: the 3D scene reads it every frame without re-rendering.
 */
export class SnowNet {
  prev: Snap | null = null;
  cur: Snap | null = null;
  private listeners = new Set<(events: SnowEvent[], snap: Snap) => void>();

  push(t: SnowTick) {
    const players = new Map<number, PlayerSnap>();
    for (let i = 0; i < t.p.length; i += 5) players.set(t.p[i], { x: t.p[i + 1] / 100, z: t.p[i + 2] / 100, a: t.p[i + 3] / 100, f: t.p[i + 4] });
    const balls = new Map<number, { x: number; z: number }>();
    for (let i = 0; i < t.b.length; i += 3) balls.set(t.b[i], { x: t.b[i + 1] / 100, z: t.b[i + 2] / 100 });
    const gifts: GiftSnap[] = [];
    for (let i = 0; i < t.g.length; i += 4) gifts.push({ id: t.g[i], x: t.g[i + 1] / 100, z: t.g[i + 2] / 100, gold: t.g[i + 3] === 1 });
    this.prev = this.cur;
    this.cur = { at: performance.now(), players, balls, gifts, s: t.s };
    if (t.e.length) for (const l of this.listeners) l(t.e, this.cur);
  }

  onEvents(fn: (events: SnowEvent[], snap: Snap) => void) {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  /** 0…1 progress from the previous snapshot to the current one. */
  alpha(now = performance.now()) {
    if (!this.prev || !this.cur) return 1;
    const span = Math.max(30, Math.min(150, this.cur.at - this.prev.at));
    return Math.min(1, (now - this.cur.at) / span);
  }

  player(slot: number, alpha: number): PlayerSnap | null {
    const c = this.cur?.players.get(slot);
    if (!c) return null;
    const p = this.prev?.players.get(slot);
    if (!p) return c;
    return { x: p.x + (c.x - p.x) * alpha, z: p.z + (c.z - p.z) * alpha, a: c.a, f: c.f };
  }

  ball(id: number, alpha: number) {
    const c = this.cur?.balls.get(id);
    if (!c) return null;
    const p = this.prev?.balls.get(id);
    return p ? { x: p.x + (c.x - p.x) * alpha, z: p.z + (c.z - p.z) * alpha } : c;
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

export interface SnowInput {
  keys: Set<string>;
  joy: { x: number; z: number };
  /** A throw request: at a ground point, or 'auto' (aim at the nearest rival). */
  throwAt: { x: number; z: number } | 'auto' | null;
  aim: { x: number; z: number } | null;
}
export interface SnowLocal { x: number; z: number; a: number; ready: boolean; lastThrow: number; lastSent: number; sentX: number; sentZ: number; f: number }

export const newInput = (): SnowInput => ({ keys: new Set(), joy: { x: 0, z: 0 }, throwAt: null, aim: null });
export const newLocal = (): SnowLocal => ({ x: 0, z: 0, a: 0, ready: false, lastThrow: 0, lastSent: 0, sentX: 0, sentZ: 0, f: 0 });

