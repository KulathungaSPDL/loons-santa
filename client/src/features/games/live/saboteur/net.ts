import type { SabTick } from '@loons-santa/shared';

export interface ActorSnap { x: number; y: number; ghost: boolean; left: boolean; moving: boolean }
interface Snap { at: number; actors: Map<number, ActorSnap>; statues: Map<number, { x: number; y: number }> }

/** Keeps the last two server snapshots and interpolates, so 15 Hz updates draw smoothly at 60 fps. */
export class SabNet {
  prev: Snap | null = null;
  cur: Snap | null = null;
  statueKey = '';
  puffs: { x: number; y: number; at: number }[] = [];

  push(t: SabTick) {
    const actors = new Map<number, ActorSnap>();
    for (let i = 0; i < t.p.length; i += 4) actors.set(t.p[i], { x: t.p[i + 1] / 10, y: t.p[i + 2] / 10, ghost: !!(t.p[i + 3] & 1), left: !!(t.p[i + 3] & 2), moving: !!(t.p[i + 3] & 4) });
    const statues = new Map<number, { x: number; y: number }>();
    for (let i = 0; i < t.b.length; i += 3) statues.set(t.b[i], { x: t.b[i + 1] / 10, y: t.b[i + 2] / 10 });
    if (t.puff) this.puffs = [...this.puffs.slice(-4), { x: t.puff[0] / 10, y: t.puff[1] / 10, at: performance.now() }];
    this.prev = this.cur;
    this.cur = { at: performance.now(), actors, statues };
    this.statueKey = t.b.join(',');
  }

  alpha(now = performance.now()) {
    if (!this.prev || !this.cur) return 1;
    const span = Math.max(40, Math.min(160, this.cur.at - this.prev.at));
    return Math.min(1, (now - this.cur.at) / span);
  }

  actor(slot: number, a: number): ActorSnap | null {
    const c = this.cur?.actors.get(slot);
    if (!c) return null;
    const p = this.prev?.actors.get(slot);
    if (!p) return c;
    return { ...c, x: p.x + (c.x - p.x) * a, y: p.y + (c.y - p.y) * a };
  }

  reset() { this.prev = this.cur = null; this.statueKey = ''; }
}

export interface SabInput { keys: Set<string>; joy: { x: number; y: number } }
export interface SabLocal { x: number; y: number; left: boolean; moving: boolean; ready: boolean; lastSent: number }
