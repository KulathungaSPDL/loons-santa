import type { Server } from 'socket.io';
import {
  KART, KART_GIFTS, KART_SCORE, KART_TRACK, KF,
  kartClearLat, kartCollide, kartLocate, kartStep,
  type KartBody, type KartEvent, type KartResult, type KartState, type KartStats, type KartTick,
} from '@loons-santa/shared';
import { Room, type LiveUser, type PlayerState } from './room.js';
import { HttpError } from '../middleware/error.js';

type Phase = KartState['phase'];

interface Racer extends KartBody {
  /** Progress in track samples since the start line (negative on the grid). Only moves in small steps. */
  p: number;
  /** Best progress so far: gates and laps count from this. */
  best: number;
  lastMoveAt: number;
  lastHit: number;
  /** ms from the start, once finished. */
  finishMs: number | null;
}
interface Gift { x: number; z: number; backAt: number }
interface BotBrain { lane: number; power: number; nextHit: number; wobble: number }

const N = KART.samples;
const STEP = N / KART.checkpoints;
const r2 = (n: number) => Math.round(n * 100);

/**
 * Elf Kart Rally. Everyone races laps of a winding valley track. Gates must be passed in order (so
 * shortcuts don't count), gifts and hits score points, and the first across the line wins.
 * Each browser drives its own kart; the server checks every move and keeps score.
 */
export class KartRoom extends Room {
  private _phase: Phase = 'lobby';
  private startsAt = 0;
  private startedAt = 0;
  private endsAt = 0;
  private racers = new Map<string, Racer>();
  private gifts: Gift[] = [];
  private events: KartEvent[] = [];
  private stats = new Map<string, KartStats>();
  private scores = new Map<string, number>();
  private order: string[] = [];
  private results: KartResult[] = [];
  private active = new Set<string>();
  private brains = new Map<string, BotBrain>();
  private slotMap = new Map<string, number>();
  private nextSlot = 1;
  private lastTick = 0;
  /** One driving tab per player: the newest one. Two tabs sending moves would fight over the same kart. */
  private drivers = new Map<string, string>();

  constructor(io: Server, code: string, hostId: string, public laps: number, private onFinish: (room: KartRoom) => Promise<void>) {
    super(io, code, 'kart', 'solo', 0, hostId);
  }

  get phase() { return this._phase; }

  private slot(id: string) {
    let s = this.slotMap.get(id);
    if (!s) { s = this.nextSlot++; this.slotMap.set(id, s); }
    return s;
  }

  state(): KartState {
    for (const id of this.players.keys()) this.slot(id);
    const base = { ...this.base(), game: 'kart' as const, laps: this.laps, slots: Object.fromEntries(this.slotMap), drivers: Object.fromEntries(this.drivers) };
    switch (this._phase) {
      case 'lobby': return { ...base, phase: 'lobby' };
      case 'countdown': return { ...base, phase: 'countdown', startsAt: this.startsAt };
      case 'racing': return { ...base, phase: 'racing', startedAt: this.startedAt, endsAt: this.endsAt, order: this.order };
      default: return { ...base, phase: 'final', pointsAwarded: this.awarded, results: this.results, stats: Object.fromEntries(this.stats) };
    }
  }

  join(user: LiveUser, socketId: string) {
    super.join(user, socketId);
    this.drivers.set(user.id, socketId);
  }

  disconnect(userId: string, socketId: string) {
    super.disconnect(userId, socketId);
    if (this.drivers.get(userId) !== socketId) return;
    const next = [...(this.players.get(userId)?.sockets ?? [])].pop();
    if (next) this.drivers.set(userId, next); else this.drivers.delete(userId);
  }

  leave(userId: string) {
    super.leave(userId);
    this.drivers.delete(userId);
  }

  // ——— Lifecycle ———

  start() {
    if (this._phase !== 'lobby') throw new HttpError(409, 'STARTED', 'The race has already started.');
    if (this.players.size < 1) throw new HttpError(400, 'EMPTY', 'Nobody is here to race.');
    this.clearTimers();
    this.broadcastPending = false;
    this.racers.clear(); this.events = []; this.stats.clear(); this.scores.clear();
    this.order = []; this.results = []; this.active.clear(); this.brains.clear();
    this.gifts = KART_GIFTS.map((g) => ({ ...g, backAt: 0 }));
    // Grid: rows of four behind the line, real people first.
    const grid = [...this.players.values()].sort((a, b) => Number(!!a.bot) - Number(!!b.bot) || Math.random() - 0.5);
    grid.forEach((p, i) => { p.score = 0; this.spawn(p, i); });
    this._phase = 'countdown';
    this.startsAt = Date.now() + KART.countdownMs;
    this.broadcast();
    this.emitTick(); // everyone sees the grid during the countdown
    this.after(KART.countdownMs, () => {
      this._phase = 'racing';
      this.startedAt = this.lastTick = Date.now();
      this.endsAt = this.startedAt + this.laps * 70_000 + 45_000;
      for (const r of this.racers.values()) r.lastMoveAt = this.startedAt;
      this.broadcast();
      this.every(KART.tickMs, () => this.tick());
    });
  }

  /** Host's "skip ahead" ends the race now. */
  skip() { if (this._phase === 'racing') this.finish(); }

  private finish() {
    if (this._phase === 'final') return;
    this.clearTimers();
    this._phase = 'final';
    const ranked = [...this.racers.entries()].sort(([, a], [, b]) => {
      if (a.finishMs !== null || b.finishMs !== null) return (a.finishMs ?? Infinity) - (b.finishMs ?? Infinity);
      return b.best - a.best;
    });
    this.results = ranked.map(([id, r], i) => ({ id, place: i + 1, finishMs: r.finishMs, laps: Math.max(0, Math.min(this.laps, Math.floor(r.best / N))) }));
    for (const p of this.players.values()) p.score = this.scores.get(p.id) ?? 0;
    this.broadcast();
    this.onFinish(this).then(() => this.broadcast()).catch(() => {});
  }

  reset() {
    this.clearTimers();
    this.broadcastPending = false;
    this._phase = 'lobby';
    this.awarded = false;
    this.racers.clear(); this.stats.clear(); this.scores.clear();
    this.order = []; this.results = [];
    for (const p of this.players.values()) p.score = 0;
    this.broadcast();
  }

  // ——— Player input ———

  /** The browser drives its own kart; the server checks speed, obstacles and the barrier before accepting. */
  move(userId: string, socketId: string, x: number, z: number, a: number) {
    if (this._phase !== 'racing' || !Number.isFinite(x) || !Number.isFinite(z)) return;
    if (this.drivers.get(userId) !== socketId) return; // another tab of this player is driving
    const r = this.racerOf(userId);
    if (!r) return;
    const now = Date.now();
    const dt = Math.min(0.25, (now - r.lastMoveAt) / 1000);
    r.lastMoveAt = now;
    let max = KART.maxSpeed * KART.boostFactor * dt * 1.25 + 0.4;
    if (r.spinUntil > now - 300) max += KART.hitImpulse * dt; // knocked sideways by a hit
    let dx = x - r.x, dz = z - r.z;
    const d = Math.hypot(dx, dz);
    if (d > max) { dx = (dx / d) * max; dz = (dz / d) * max; }
    r.x += dx; r.z += dz;
    r.vx = 0; r.vz = 0;
    kartCollide(r);
    if (Number.isFinite(a)) r.a = a;
    if (d > 0.05) this.active.add(userId);
    this.advance(userId, r, now);
  }

  /** Bump the nearest rival within range: they spin out. */
  hit(userId: string, socketId?: string) {
    if (this._phase !== 'racing') return;
    if (socketId && this.drivers.get(userId) !== socketId) return;
    const r = this.racers.get(userId);
    const now = Date.now();
    if (!r || r.finishMs !== null || r.spinUntil > now || now - r.lastHit < KART.hitCooldownMs) return;
    let target: [string, Racer] | null = null, bestD = KART.hitRange ** 2;
    for (const [id, o] of this.racers) {
      if (id === userId || o.finishMs !== null || o.spinUntil > now || !this.players.get(id)?.connected) continue;
      const d = (o.x - r.x) ** 2 + (o.z - r.z) ** 2;
      if (d <= bestD) { bestD = d; target = [id, o]; }
    }
    if (!target) return;
    const [vid, v] = target;
    r.lastHit = now;
    v.spinUntil = now + KART.spinMs;
    let dx = v.x - r.x, dz = v.z - r.z;
    const len = Math.hypot(dx, dz);
    if (len > 0.01) { dx /= len; dz /= len; } else { dx = Math.sin(r.a); dz = Math.cos(r.a); }
    if (this.players.get(vid)?.bot) { v.vx += dx * KART.hitImpulse; v.vz += dz * KART.hitImpulse; }
    this.stat(userId).hits++;
    this.stat(vid).spun++;
    this.addScore(userId, KART_SCORE.hit);
    this.events.push({ k: 'hit', a: this.slot(userId), b: this.slot(vid), dx: r2(dx), dz: r2(dz) });
    this.active.add(userId);
  }

  // ——— Simulation ———

  private tick() {
    const now = Date.now();
    const dt = Math.min(0.5, (now - this.lastTick) / 1000);
    this.lastTick = now;

    for (const p of this.players.values()) if (!this.racers.has(p.id)) this.spawn(p, this.racers.size); // late joiners
    this.driveBots(now, dt);

    // Gifts.
    for (const [id, r] of this.racers) {
      if (!this.players.get(id)?.connected) continue;
      this.gifts.forEach((g, i) => {
        if (g.backAt > now || (g.x - r.x) ** 2 + (g.z - r.z) ** 2 > KART.giftRange ** 2) return;
        g.backAt = now + KART.giftRespawnMs;
        this.stat(id).gifts++;
        this.addScore(id, KART_SCORE.gift);
        this.events.push({ k: 'gift', a: this.slot(id), id: i });
      });
    }

    // End: time's up, or everyone still here has finished.
    const racing = [...this.racers.entries()].filter(([id]) => this.players.get(id)?.connected);
    if (racing.length && racing.every(([, r]) => r.finishMs !== null)) this.endsAt = Math.min(this.endsAt, now + 2_500);
    this.emitTick();
    if (now >= this.endsAt) this.finish();
  }

  /** Moves progress forward or back in small steps, then counts gates, laps and the finish. */
  private advance(id: string, r: Racer, now: number) {
    const cur = ((Math.round(r.p) % N) + N) % N;
    let delta = r.hint - cur;
    if (delta > N / 2) delta -= N;
    if (delta < -N / 2) delta += N;
    if (Math.abs(delta) > 60) return; // a jump: ignore it rather than count a shortcut
    r.p += delta;
    if (r.p <= r.best) return;
    const before = r.best;
    r.best = r.p;
    if (r.finishMs !== null) return;
    for (let m = Math.floor(before / STEP) + 1; m <= Math.floor(r.best / STEP); m++) {
      if (m < 1) continue;
      this.stat(id).gates++;
      this.addScore(id, KART_SCORE.gate);
      this.events.push({ k: 'gate', a: this.slot(id) });
      if (m % KART.checkpoints !== 0) continue;
      const lap = m / KART.checkpoints;
      if (lap < this.laps) { this.events.push({ k: 'lap', a: this.slot(id), lap: lap + 1 }); continue; }
      r.finishMs = now - this.startedAt;
      this.order.push(id);
      const place = this.order.length;
      this.addScore(id, KART_SCORE.place[place - 1] ?? KART_SCORE.finish);
      this.events.push({ k: 'finish', a: this.slot(id), place, ms: r.finishMs });
      if (place === 1) this.endsAt = Math.min(this.endsAt, now + KART.finishGraceMs);
      this.broadcast();
      break;
    }
  }

  private emitTick() {
    const now = Date.now();
    const p: number[] = [];
    for (const [id, r] of this.racers) {
      if (!this.players.get(id)?.connected) continue;
      const flags = (r.spinUntil > now ? KF.spin : 0) | (r.boostUntil > now ? KF.boost : 0) | (r.finishMs !== null ? KF.finished : 0);
      p.push(this.slot(id), r2(r.x), r2(r.z), r2(r.a), flags, Math.round((r.best / N) * 1000));
    }
    const g: number[] = [];
    this.gifts.forEach((x, i) => { if (x.backAt <= now) g.push(i); });
    const tick: KartTick = { p, g, e: this.events };
    this.events = [];
    this.io.to(this.code).emit('kart:tick', tick);
  }

  // ——— Helpers ———

  private racerOf(id: string) {
    const p = this.players.get(id);
    if (!p) return null;
    if (!this.racers.has(id)) this.spawn(p, this.racers.size);
    return this.racers.get(id)!;
  }

  /** Grid slot n: rows of four, 5 m apart, behind the start line. Late joiners start at the back. */
  private spawn(p: PlayerState, n: number) {
    const T = KART_TRACK;
    const row = Math.floor(n / 4), col = n % 4;
    const back = Math.round((4 + row * 5) / T.spacing);
    const i = (N - back) % N;
    const lat = [-4.5, -1.5, 1.5, 4.5][col];
    this.racers.set(p.id, {
      x: T.x[i] + T.nx[i] * lat, z: T.z[i] + T.nz[i] * lat, a: Math.atan2(T.tx[i], T.tz[i]), vx: 0, vz: 0,
      hint: i, spinUntil: 0, boostUntil: 0, p: i - N, best: i - N, lastMoveAt: Date.now(), lastHit: 0, finishMs: null,
    });
  }

  private stat(id: string) {
    let s = this.stats.get(id);
    if (!s) { s = { gates: 0, gifts: 0, hits: 0, spun: 0 }; this.stats.set(id, s); }
    return s;
  }

  private addScore(id: string, n: number) {
    this.scores.set(id, (this.scores.get(id) ?? 0) + n);
    this.broadcastSoon();
  }

  private broadcastPending = false;
  /** Score changes refresh the full state, at most twice a second. */
  private broadcastSoon() {
    if (this.broadcastPending) return;
    this.broadcastPending = true;
    this.after(500, () => {
      this.broadcastPending = false;
      for (const p of this.players.values()) p.score = this.scores.get(p.id) ?? 0;
      this.broadcast();
    });
  }

  /** Santa points: 1st 50, 2nd 35, 3rd 25, other finishers 15, everyone else who raced 10. */
  rewards(): Map<string, number> {
    const out = new Map<string, number>();
    for (const res of this.results) {
      const p = this.players.get(res.id);
      if (!p || p.bot || !this.active.has(res.id)) continue;
      out.set(res.id, res.finishMs === null ? 10 : ([50, 35, 25][res.place - 1] ?? 15));
    }
    return out;
  }

  // ——— Practice bots ———

  private driveBots(now: number, dt: number) {
    for (const [id, r] of this.racers) {
      const p = this.players.get(id);
      if (!p?.bot || !p.connected) continue;
      let brain = this.brains.get(id);
      if (!brain) { brain = { lane: (Math.random() - 0.5) * 8, power: 0.86 + Math.random() * 0.1, nextHit: now + 3_000 + Math.random() * 4_000, wobble: Math.random() * 10 }; this.brains.set(id, brain); }
      // Aim at a clear spot a little way down the track.
      const ti = (r.hint + 14) % N;
      const lat = kartClearLat(ti, brain.lane + Math.sin(now / 1_700 + brain.wobble) * 1.5);
      const tx = KART_TRACK.x[ti] + KART_TRACK.nx[ti] * lat, tz = KART_TRACK.z[ti] + KART_TRACK.nz[ti] * lat;
      let diff = Math.atan2(tx - r.x, tz - r.z) - r.a;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      // Right is a smaller heading, so steer against the difference.
      const controls = { throttle: Math.abs(diff) > 0.6 ? 0.3 : 1, steer: Math.max(-1, Math.min(1, -diff * 2.5)), power: brain.power };
      // Small steps: if the server falls behind, bots catch up instead of slowing down.
      const steps = Math.max(1, Math.ceil(dt / 0.05));
      for (let s = 0; s < steps; s++) kartStep(r, controls, dt / steps, now);
      this.advance(id, r, now);
      if (now >= brain.nextHit) {
        brain.nextHit = now + 4_000 + Math.random() * 4_000;
        if (Math.random() < 0.6) this.hit(id);
      }
    }
  }
}
