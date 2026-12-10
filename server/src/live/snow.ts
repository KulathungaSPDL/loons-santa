import type { Server } from 'socket.io';
import { SF, SNOW, SNOW_BASES, hitsObstacle, inBase, resolveCircle, speedFor, type SnowEvent, type SnowState, type SnowStats, type SnowTick } from '@loons-santa/shared';
import { Room, type PlayerState } from './room.js';
import { HttpError } from '../middleware/error.js';

type Phase = SnowState['phase'];

interface Body {
  x: number; z: number; a: number;
  carrying: 0 | 1 | 2; // nothing / present / golden present
  frozenUntil: number;
  shieldUntil: number;
  lastThrow: number;
  lastMoveAt: number;
}
interface Ball { id: number; x: number; z: number; vx: number; vz: number; owner: string; team: number; dies: number }
interface Gift { id: number; x: number; z: number; gold: boolean }
interface BotBrain { nextThrow: number; stuckSince: number; detour: number; detourUntil: number; hunter: boolean; lastX: number; lastZ: number; wobble: number }

const r2 = (n: number) => Math.round(n * 100);
const dist2 = (ax: number, az: number, bx: number, bz: number) => (ax - bx) ** 2 + (az - bz) ** 2;

/**
 * Snowball Showdown. Grab presents in the middle, carry them to your team's sleigh. Snowballs freeze
 * rivals (and make them drop what they carry); touch a frozen teammate to thaw them. Carriers can't
 * throw, so teams win by escorting, defending and rescuing each other.
 */
export class SnowRoom extends Room {
  private _phase: Phase = 'lobby';
  private startsAt = 0;
  private endsAt = 0;
  private playStarted = 0;
  private lastGoldAt = 0;
  private bodies = new Map<string, Body>();
  private balls: Ball[] = [];
  private gifts: Gift[] = [];
  private events: SnowEvent[] = [];
  private stats = new Map<string, SnowStats>();
  private active = new Set<string>();
  private brains = new Map<string, BotBrain>();
  private slotMap = new Map<string, number>();
  private nextSlot = 1;
  private nextId = 1;
  private teamScores: [number, number] = [0, 0];
  private lastTick = 0;

  constructor(io: Server, code: string, hostId: string, public durationMs: number, private onFinish: (room: SnowRoom) => Promise<void>) {
    super(io, code, 'snow', 'teams', 2, hostId);
  }

  get phase() { return this._phase; }

  private slot(id: string) {
    let s = this.slotMap.get(id);
    if (!s) { s = this.nextSlot++; this.slotMap.set(id, s); }
    return s;
  }

  state(): SnowState {
    for (const id of this.players.keys()) this.slot(id);
    const base = { ...this.base(), game: 'snow' as const, durationMs: this.durationMs, slots: Object.fromEntries(this.slotMap), teamScores: this.teamScores };
    switch (this._phase) {
      case 'lobby': return { ...base, phase: 'lobby' };
      case 'countdown': return { ...base, phase: 'countdown', startsAt: this.startsAt };
      case 'playing': return { ...base, phase: 'playing', endsAt: this.endsAt };
      default: return { ...base, phase: 'final', pointsAwarded: this.awarded, stats: Object.fromEntries(this.stats), mvp: this.mvp() };
    }
  }

  // ——— Lifecycle ———

  start() {
    if (this._phase !== 'lobby') throw new HttpError(409, 'STARTED', 'The game has already started.');
    this.balanceTeams();
    const sizes = [0, 1].map((t) => [...this.players.values()].filter((p) => p.team === t).length);
    if (sizes.some((s) => s === 0)) throw new HttpError(400, 'NEED_TEAMS', 'Both teams need at least one player. Add a few bots to practise!');
    this.clearTimers();
    this.bodies.clear(); this.balls = []; this.gifts = []; this.events = [];
    this.stats.clear(); this.active.clear(); this.brains.clear();
    this.teamScores = [0, 0];
    for (const p of this.players.values()) { p.score = 0; this.spawn(p); }
    this.broadcastPending = false;
    this.topUpGifts();
    this._phase = 'countdown';
    this.startsAt = Date.now() + SNOW.countdownMs;
    this.broadcast();
    this.emitTick(); // so everyone sees the field during the countdown
    this.after(SNOW.countdownMs, () => {
      this._phase = 'playing';
      this.playStarted = this.lastGoldAt = this.lastTick = Date.now();
      this.endsAt = this.playStarted + this.durationMs;
      this.broadcast();
      this.every(SNOW.tickMs, () => this.tick());
      this.after(this.durationMs, () => this.finish());
    });
  }

  /** Host's "skip ahead" ends the match now. */
  skip() { if (this._phase === 'playing') this.finish(); }

  private finish() {
    if (this._phase === 'final') return;
    this.clearTimers();
    this._phase = 'final';
    for (const p of this.players.values()) p.score = this.scoreOf(p.id);
    this.broadcast();
    this.onFinish(this).then(() => this.broadcast()).catch(() => {});
  }

  reset() {
    this.clearTimers();
    this._phase = 'lobby';
    this.awarded = false;
    this.teamScores = [0, 0];
    this.bodies.clear(); this.balls = []; this.gifts = [];
    this.stats.clear();
    for (const p of this.players.values()) p.score = 0;
    this.broadcast();
  }

  // ——— Player input ———

  /** The browser moves its own elf instantly; the server checks speed and walls before accepting. */
  move(userId: string, x: number, z: number, a: number) {
    if (this._phase !== 'playing' || !Number.isFinite(x) || !Number.isFinite(z)) return;
    const b = this.bodyOf(userId);
    if (!b) return;
    const now = Date.now();
    if (b.frozenUntil > now) return;
    const dt = Math.min(0.25, (now - b.lastMoveAt) / 1000);
    b.lastMoveAt = now;
    const max = speedFor(b.carrying) * dt * 1.3 + 0.15;
    let dx = x - b.x, dz = z - b.z;
    const d = Math.hypot(dx, dz);
    if (d > max) { dx = (dx / d) * max; dz = (dz / d) * max; }
    [b.x, b.z] = resolveCircle(b.x + dx, b.z + dz);
    if (Number.isFinite(a)) b.a = a;
    if (d > 0.05) this.active.add(userId);
  }

  throwBall(userId: string, ax: number, az: number) {
    if (this._phase !== 'playing') return;
    const p = this.players.get(userId);
    const b = this.bodyOf(userId);
    if (!p || !b || p.team === null) return;
    const now = Date.now();
    if (b.frozenUntil > now || b.carrying || now - b.lastThrow < SNOW.throwCooldownMs) return;
    const len = Math.hypot(ax, az);
    if (!(len > 0.01)) return;
    const dx = ax / len, dz = az / len;
    b.lastThrow = now;
    b.a = Math.atan2(dx, dz);
    this.balls.push({ id: this.nextId++, x: b.x + dx * 0.8, z: b.z + dz * 0.8, vx: dx * SNOW.ballSpeed, vz: dz * SNOW.ballSpeed, owner: userId, team: p.team, dies: now + SNOW.ballLifeMs });
    this.active.add(userId);
  }

  // ——— Simulation ———

  private tick() {
    const now = Date.now();
    const dt = Math.min(0.1, (now - this.lastTick) / 1000);
    this.lastTick = now;

    for (const p of this.players.values()) if (!this.bodies.has(p.id)) this.spawn(p); // late joiners
    this.thinkBots(now, dt);
    this.moveBalls(now, dt);

    const list = [...this.players.values()].filter((p) => p.team !== null);
    for (const p of list) {
      const b = this.bodies.get(p.id)!;
      if (b.frozenUntil && b.frozenUntil <= now) { b.frozenUntil = 0; b.shieldUntil = now + SNOW.shieldMs; }
    }

    // Thaw: a free teammate touching a frozen one.
    for (const p of list) {
      const b = this.bodies.get(p.id)!;
      if (b.frozenUntil <= now) continue;
      const saver = list.find((q) => q.id !== p.id && q.team === p.team && q.connected && this.bodies.get(q.id)!.frozenUntil <= now && dist2(b.x, b.z, this.bodies.get(q.id)!.x, this.bodies.get(q.id)!.z) <= SNOW.thawRange ** 2);
      if (!saver) continue;
      b.frozenUntil = 0;
      b.shieldUntil = now + SNOW.shieldMs;
      this.stat(saver.id).thaws++;
      this.active.add(saver.id);
      this.events.push({ k: 'thaw', a: this.slot(saver.id), b: this.slot(p.id) });
    }

    // Pick up and deliver presents.
    for (const p of list) {
      const b = this.bodies.get(p.id)!;
      if (b.frozenUntil > now || !p.connected) continue;
      if (!b.carrying) {
        const i = this.gifts.findIndex((g) => dist2(g.x, g.z, b.x, b.z) <= SNOW.pickupRange ** 2);
        if (i >= 0) {
          const [g] = this.gifts.splice(i, 1);
          b.carrying = g.gold ? 2 : 1;
          this.events.push({ k: 'pick', a: this.slot(p.id), gold: g.gold });
        }
      } else if (inBase(p.team!, b.x, b.z)) {
        const value = b.carrying === 2 ? SNOW.goldValue : 1;
        b.carrying = 0;
        this.teamScores[p.team!] += value;
        this.stat(p.id).gifts += value;
        this.events.push({ k: 'deliver', a: this.slot(p.id), v: value, team: p.team! });
        this.broadcastSoon();
      }
    }

    // A golden present appears in the middle every 40 s (if there isn't one already).
    if (now - this.lastGoldAt >= SNOW.goldEveryMs && !this.goldInPlay()) {
      this.lastGoldAt = now;
      this.gifts.push({ id: this.nextId++, x: 0, z: 0, gold: true });
      this.events.push({ k: 'gold' });
    }
    this.topUpGifts();

    this.emitTick();
  }

  private moveBalls(now: number, dt: number) {
    const keep: Ball[] = [];
    outer: for (const ball of this.balls) {
      for (let s = 0; s < 2; s++) {
        ball.x += ball.vx * dt / 2;
        ball.z += ball.vz * dt / 2;
        if (hitsObstacle(ball.x, ball.z)) { this.events.push({ k: 'splat', x: r2(ball.x), z: r2(ball.z) }); continue outer; }
        for (const p of this.players.values()) {
          if (p.team === null || p.team === ball.team) continue;
          const b = this.bodies.get(p.id);
          if (!b || b.frozenUntil > now || b.shieldUntil > now || inBase(p.team, b.x, b.z)) continue;
          if (dist2(ball.x, ball.z, b.x, b.z) > (SNOW.playerR + SNOW.ballR) ** 2) continue;
          // Hit! Freeze them; whatever they carried drops right there.
          b.frozenUntil = now + SNOW.freezeMs;
          if (b.carrying) {
            this.gifts.push({ id: this.nextId++, ...this.dropSpot(b.x, b.z), gold: b.carrying === 2 });
            b.carrying = 0;
            this.events.push({ k: 'drop', a: this.slot(p.id) });
          }
          this.stat(ball.owner).hits++;
          this.stat(p.id).frozen++;
          this.events.push({ k: 'hit', a: this.slot(ball.owner), b: this.slot(p.id) });
          continue outer;
        }
      }
      if (ball.dies <= now) { this.events.push({ k: 'splat', x: r2(ball.x), z: r2(ball.z) }); continue; }
      keep.push(ball);
    }
    this.balls = keep;
  }

  private emitTick() {
    const now = Date.now();
    const p: number[] = [];
    for (const [id, b] of this.bodies) {
      if (!this.players.get(id)?.connected) continue;
      const flags = (b.carrying ? SF.carry : 0) | (b.carrying === 2 ? SF.gold : 0) | (b.frozenUntil > now ? SF.frozen : 0) | (b.shieldUntil > now ? SF.shield : 0);
      p.push(this.slot(id), r2(b.x), r2(b.z), r2(b.a), flags);
    }
    const tick: SnowTick = {
      p,
      b: this.balls.flatMap((x) => [x.id, r2(x.x), r2(x.z)]),
      g: this.gifts.flatMap((g) => [g.id, r2(g.x), r2(g.z), g.gold ? 1 : 0]),
      s: this.teamScores,
      e: this.events,
    };
    this.events = [];
    this.io.to(this.code).emit('snow:tick', tick);
  }

  private broadcastPending = false;
  /** Score changes refresh the full state, at most twice a second. */
  private broadcastSoon() {
    if (this.broadcastPending) return;
    this.broadcastPending = true;
    this.after(500, () => { this.broadcastPending = false; for (const p of this.players.values()) p.score = this.scoreOf(p.id); this.broadcast(); });
  }

  // ——— Helpers ———

  private bodyOf(id: string) {
    const p = this.players.get(id);
    if (!p || p.team === null) return null;
    if (!this.bodies.has(id)) this.spawn(p);
    return this.bodies.get(id)!;
  }

  private spawn(p: PlayerState) {
    if (p.team === null) return;
    const base = SNOW_BASES[p.team];
    const ang = Math.random() * Math.PI * 2, rad = Math.random() * (base.r - 1.2);
    const [x, z] = resolveCircle(base.x + Math.cos(ang) * rad, base.z + Math.sin(ang) * rad);
    this.bodies.set(p.id, { x, z, a: p.team === 0 ? Math.PI / 2 : -Math.PI / 2, carrying: 0, frozenUntil: 0, shieldUntil: 0, lastThrow: 0, lastMoveAt: Date.now() });
  }

  private giftTarget() {
    const n = [...this.players.values()].filter((p) => p.connected).length;
    return Math.max(4, Math.min(14, 3 + Math.floor(n / 3)));
  }
  private carriedCount() { let n = 0; for (const b of this.bodies.values()) if (b.carrying === 1) n++; return n; }
  private goldInPlay() { return this.gifts.some((g) => g.gold) || [...this.bodies.values()].some((b) => b.carrying === 2); }

  /** Keeps the field stocked (regular presents on the ground or being carried). */
  private topUpGifts() {
    const missing = this.giftTarget() - this.gifts.filter((g) => !g.gold).length - this.carriedCount();
    for (let i = 0; i < missing; i++) this.spawnGift(false);
  }

  private spawnGift(gold: boolean) {
    for (let i = 0; i < 40; i++) {
      const x = (Math.random() * 2 - 1) * 13, z = (Math.random() * 2 - 1) * 16.5;
      const [rx, rz] = resolveCircle(x, z, 0.8);
      if (Math.abs(rx - x) > 0.01 || Math.abs(rz - z) > 0.01) continue; // inside a wall or tree
      if (this.gifts.some((g) => dist2(g.x, g.z, x, z) < 4)) continue;
      this.gifts.push({ id: this.nextId++, x, z, gold });
      return;
    }
  }

  private dropSpot(x: number, z: number) {
    const [dx, dz] = resolveCircle(x + (Math.random() - 0.5) * 0.6, z + (Math.random() - 0.5) * 0.6, 0.5);
    return { x: dx, z: dz };
  }

  private stat(id: string) {
    let s = this.stats.get(id);
    if (!s) { s = { gifts: 0, hits: 0, thaws: 0, frozen: 0 }; this.stats.set(id, s); }
    return s;
  }

  scoreOf(id: string) {
    const s = this.stats.get(id);
    return s ? s.gifts * 10 + s.hits * 2 + s.thaws * 3 : 0;
  }

  private mvp(): Record<number, string | null> {
    const out: Record<number, string | null> = {};
    for (const t of [0, 1]) {
      const best = [...this.players.values()].filter((p) => p.team === t).sort((a, b) => this.scoreOf(b.id) - this.scoreOf(a.id))[0];
      out[t] = best && this.scoreOf(best.id) > 0 ? best.id : null;
    }
    return out;
  }

  get winningTeam(): number | null {
    return this.teamScores[0] === this.teamScores[1] ? null : this.teamScores[0] > this.teamScores[1] ? 0 : 1;
  }

  /** Winners 40, others 15 (a draw pays 25), +10 for each team's MVP. Only people who actually played. */
  rewards(): Map<string, number> {
    const out = new Map<string, number>();
    const mvps = new Set(Object.values(this.mvp()).filter(Boolean) as string[]);
    const win = this.winningTeam;
    for (const p of this.players.values()) {
      if (p.bot || !this.active.has(p.id)) continue;
      out.set(p.id, (win === null ? 25 : p.team === win ? 40 : 15) + (mvps.has(p.id) ? 10 : 0));
    }
    return out;
  }

  // ——— Practice bots ———

  private clearLine(ax: number, az: number, bx: number, bz: number) {
    const d = Math.hypot(bx - ax, bz - az);
    for (let s = 0.8; s < d - 0.5; s += 0.6) if (hitsObstacle(ax + ((bx - ax) / d) * s, az + ((bz - az) / d) * s)) return false;
    return true;
  }

  private thinkBots(now: number, dt: number) {
    const everyone = [...this.players.values()].filter((p) => p.team !== null && p.connected);
    for (const bot of everyone) {
      if (!bot.bot) continue;
      const b = this.bodies.get(bot.id);
      if (!b || b.frozenUntil > now) continue;
      let brain = this.brains.get(bot.id);
      if (!brain) { brain = { nextThrow: now + 800 + Math.random() * 1200, stuckSince: 0, detour: 0, detourUntil: 0, hunter: Math.random() < 0.35, lastX: b.x, lastZ: b.z, wobble: Math.random() * 10 }; this.brains.set(bot.id, brain); }
      const team = bot.team!;
      const enemies = everyone.filter((q) => q.team !== team).map((q) => ({ q, b: this.bodies.get(q.id)! })).filter((e) => e.b && e.b.frozenUntil <= now);

      // Throw at the nearest visible rival (with a little lead and some human-like error).
      if (!b.carrying && now >= brain.nextThrow) {
        const target = enemies
          .filter((e) => e.b.shieldUntil <= now && !inBase(e.q.team!, e.b.x, e.b.z) && dist2(e.b.x, e.b.z, b.x, b.z) < 13 ** 2)
          .sort((m, n) => dist2(m.b.x, m.b.z, b.x, b.z) - dist2(n.b.x, n.b.z, b.x, b.z))
          .find((e) => this.clearLine(b.x, b.z, e.b.x, e.b.z));
        if (target) {
          const ang = Math.atan2(target.b.x - b.x, target.b.z - b.z) + (Math.random() - 0.5) * 0.35;
          this.throwBall(bot.id, Math.sin(ang), Math.cos(ang));
          brain.nextThrow = now + 900 + Math.random() * 900;
        } else brain.nextThrow = now + 250;
      }

      // Where to go: home with a present, rescue a frozen friend, chase a carrier, or fetch a present.
      let tx: number, tz: number;
      const home = SNOW_BASES[team];
      const frozenFriend = everyone.filter((q) => q.team === team && q.id !== bot.id && this.bodies.get(q.id)!.frozenUntil > now).map((q) => this.bodies.get(q.id)!).find((f) => dist2(f.x, f.z, b.x, b.z) < 9 ** 2);
      const carrier = enemies.filter((e) => e.b.carrying).sort((m, n) => dist2(m.b.x, m.b.z, b.x, b.z) - dist2(n.b.x, n.b.z, b.x, b.z))[0];
      const gift = [...this.gifts].sort((m, n) => (dist2(m.x, m.z, b.x, b.z) - (m.gold ? 60 : 0)) - (dist2(n.x, n.z, b.x, b.z) - (n.gold ? 60 : 0)))[0];
      if (b.carrying) { tx = home.x; tz = home.z; }
      else if (frozenFriend) { tx = frozenFriend.x; tz = frozenFriend.z; }
      else if (carrier && (brain.hunter || !gift)) { tx = carrier.b.x; tz = carrier.b.z; }
      else if (gift) { tx = gift.x; tz = gift.z; }
      else { tx = 0; tz = Math.sin(now / 2000 + brain.wobble) * 8; }

      let ang = Math.atan2(tx - b.x, tz - b.z) + Math.sin(now / 600 + brain.wobble) * 0.25;
      if (now < brain.detourUntil) ang += brain.detour;
      const step = speedFor(b.carrying) * dt * 0.92;
      if (Math.hypot(tx - b.x, tz - b.z) > 0.3) {
        [b.x, b.z] = resolveCircle(b.x + Math.sin(ang) * step, b.z + Math.cos(ang) * step);
        b.a = ang;
      }
      // Stuck on a wall? Sidestep for a moment.
      const moved = Math.hypot(b.x - brain.lastX, b.z - brain.lastZ);
      brain.lastX = b.x; brain.lastZ = b.z;
      if (moved < step * 0.3) {
        if (!brain.stuckSince) brain.stuckSince = now;
        else if (now - brain.stuckSince > 400) { brain.detour = (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 2); brain.detourUntil = now + 700; brain.stuckSince = 0; }
      } else brain.stuckSince = 0;
    }
  }
}
