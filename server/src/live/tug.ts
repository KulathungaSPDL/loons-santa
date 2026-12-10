import type { Server } from 'socket.io';
import type { TugRound, TugState, TugTick } from '@loons-santa/shared';
import { Room } from './room.js';
import { HttpError } from '../middleware/error.js';

const COUNTDOWN_MS = 3_500;
const ROUND_MS = 30_000;
const ROUND_END_MS = 5_000;
const TICK_MS = 100;
const ROUNDS_TO_WIN = 2; // best of 3
const MAX_TAPS_PER_SEC = 15; // above a human's limit: auto-clickers gain nothing
const PULL_PER_TAP = 2.2;
const TEAMWORK_SHARE = 0.8;
const TEAMWORK_BONUS = 1.25;

type Phase = TugState['phase'];

/**
 * Team tug of war. Each tick, a team's force = taps per member (so team size doesn't decide it),
 * boosted ×1.25 when ≥80% of the team pulled in the last second: teamwork literally wins.
 */
export class TugRoom extends Room {
  private _phase: Phase = 'lobby';
  private round = 0;
  private rounds: TugRound[] = [];
  private wins: [number, number] = [0, 0];
  private rope = 0;
  private startsAt = 0;
  private endsAt = 0;
  private tickTaps = new Map<string, number>(); // taps this tick
  private secondTaps = new Map<string, number[]>(); // timestamps (rate limit + teamwork)
  private roundTaps = new Map<string, number>();
  private totalTaps = new Map<string, number>();

  constructor(io: Server, code: string, hostId: string, private onFinish: (room: TugRoom) => Promise<void>) {
    super(io, code, 'tug', 'teams', 2, hostId);
  }

  get phase() { return this._phase; }

  state(): TugState {
    const base = { ...this.base(), game: 'tug' as const, round: this.round, rounds: this.rounds, wins: this.wins };
    switch (this._phase) {
      case 'lobby': return { ...base, phase: 'lobby' };
      case 'countdown': return { ...base, phase: 'countdown', startsAt: this.startsAt };
      case 'pulling': return { ...base, phase: 'pulling', endsAt: this.endsAt };
      case 'roundEnd': return { ...base, phase: 'roundEnd', endsAt: this.endsAt };
      default: return { ...base, phase: 'final', pointsAwarded: this.awarded };
    }
  }

  start() {
    if (this._phase !== 'lobby') throw new HttpError(409, 'STARTED', 'The game has already started.');
    this.balanceTeams();
    const sizes = [0, 1].map((t) => [...this.players.values()].filter((p) => p.team === t).length);
    if (sizes.some((s) => s === 0)) throw new HttpError(400, 'NEED_TEAMS', 'Both teams need at least one player.');
    this.round = 0;
    this.rounds = [];
    this.wins = [0, 0];
    this.totalTaps.clear();
    for (const p of this.players.values()) p.score = 0;
    this.startRound();
  }

  skip() { if (this._phase === 'roundEnd') this.nextOrFinish(); }

  private startRound() {
    this.clearTimers();
    this.round++;
    this.rope = 0;
    this.roundTaps.clear();
    this.tickTaps.clear();
    this.secondTaps.clear();
    this._phase = 'countdown';
    this.startsAt = Date.now() + COUNTDOWN_MS;
    this.broadcast();
    this.after(COUNTDOWN_MS, () => {
      this._phase = 'pulling';
      this.endsAt = Date.now() + ROUND_MS;
      this.broadcast();
      this.every(TICK_MS, () => this.tick());
      this.after(ROUND_MS, () => this.endRound());
    });
  }

  pull(userId: string, n: number) {
    if (this._phase !== 'pulling') return;
    const p = this.players.get(userId);
    if (!p || p.team === null) return;
    const now = Date.now();
    const recent = (this.secondTaps.get(userId) ?? []).filter((t) => now - t < 1000);
    const allowed = Math.max(0, Math.min(Math.floor(n), MAX_TAPS_PER_SEC - recent.length));
    for (let i = 0; i < allowed; i++) recent.push(now);
    this.secondTaps.set(userId, recent);
    if (!allowed) return;
    this.tickTaps.set(userId, (this.tickTaps.get(userId) ?? 0) + allowed);
    this.roundTaps.set(userId, (this.roundTaps.get(userId) ?? 0) + allowed);
    this.totalTaps.set(userId, (this.totalTaps.get(userId) ?? 0) + allowed);
  }

  /** Each practice bot pulls at its own steady pace (~5–7 taps/s): beatable by a keen human. */
  private botPace = new Map<string, number>();
  private botTaps(now: number) {
    for (const b of this.bots) {
      if (!this.botPace.has(b.id)) this.botPace.set(b.id, 0.5 + Math.random() * 0.2);
      if (Math.random() < this.botPace.get(b.id)!) {
        this.tickTaps.set(b.id, (this.tickTaps.get(b.id) ?? 0) + 1);
        this.roundTaps.set(b.id, (this.roundTaps.get(b.id) ?? 0) + 1);
        this.totalTaps.set(b.id, (this.totalTaps.get(b.id) ?? 0) + 1);
        const recent = (this.secondTaps.get(b.id) ?? []).filter((t) => now - t < 1000);
        recent.push(now);
        this.secondTaps.set(b.id, recent);
      }
    }
  }

  private tick() {
    const now = Date.now();
    this.botTaps(now);
    const power: [number, number] = [0, 0];
    const teamwork: [boolean, boolean] = [false, false];
    for (const t of [0, 1] as const) {
      const members = [...this.players.values()].filter((p) => p.team === t && p.connected);
      if (!members.length) continue;
      const taps = members.reduce((s, p) => s + (this.tickTaps.get(p.id) ?? 0), 0);
      const active = members.filter((p) => (this.secondTaps.get(p.id) ?? []).some((ts) => now - ts < 1000)).length;
      teamwork[t] = members.length > 1 && active / members.length >= TEAMWORK_SHARE;
      power[t] = (taps / members.length) * (teamwork[t] ? TEAMWORK_BONUS : 1);
    }
    // Team 0 pulls toward -100, team 1 toward +100.
    this.rope = Math.max(-100, Math.min(100, this.rope + (power[1] - power[0]) * PULL_PER_TAP));
    const pullers: Record<string, number> = {};
    for (const [id, n] of this.tickTaps) pullers[id] = n;
    this.tickTaps.clear();
    this.io.to(this.code).emit('tug:tick', { rope: this.rope, power: [power[0] * 10, power[1] * 10], teamwork, pullers } satisfies TugTick);
    if (Math.abs(this.rope) >= 100) this.endRound();
  }

  private endRound() {
    if (this._phase !== 'pulling') return;
    this.clearTimers();
    const winner = this.rope < 0 ? 0 : this.rope > 0 ? 1 : null;
    if (winner !== null) this.wins[winner]++;
    const mvp: TugRound['mvp'] = {};
    for (const t of [0, 1]) {
      const best = [...this.players.values()].filter((p) => p.team === t).map((p) => ({ id: p.id, name: p.name, taps: this.roundTaps.get(p.id) ?? 0 })).sort((a, b) => b.taps - a.taps)[0];
      mvp[t] = best && best.taps > 0 ? best : null;
    }
    this.rounds.push({ winner, mvp });
    for (const p of this.players.values()) p.score = this.totalTaps.get(p.id) ?? 0;
    this._phase = 'roundEnd';
    this.endsAt = Date.now() + ROUND_END_MS;
    this.broadcast();
    this.after(ROUND_END_MS, () => this.nextOrFinish());
  }

  private nextOrFinish() {
    if (this.wins[0] >= ROUNDS_TO_WIN || this.wins[1] >= ROUNDS_TO_WIN || this.round >= 5) return this.finish();
    this.startRound();
  }

  private finish() {
    this.clearTimers();
    this._phase = 'final';
    this.broadcast();
    this.onFinish(this).then(() => this.broadcast()).catch(() => {});
  }

  reset() {
    this.clearTimers();
    this._phase = 'lobby';
    this.awarded = false;
    this.round = 0;
    this.rounds = [];
    this.wins = [0, 0];
    this.rope = 0;
    for (const p of this.players.values()) p.score = 0;
    this.broadcast();
  }

  get winningTeam(): number | null {
    return this.wins[0] === this.wins[1] ? null : this.wins[0] > this.wins[1] ? 0 : 1;
  }

  /** Winners 40, others 15 for taking part (min. 10 taps), +10 for any round MVP. */
  rewards(): Map<string, number> {
    const out = new Map<string, number>();
    const mvps = new Set(this.rounds.flatMap((r) => Object.values(r.mvp).filter(Boolean).map((m) => m!.id)));
    for (const p of this.players.values()) {
      if (p.bot || (this.totalTaps.get(p.id) ?? 0) < 10) continue; // bots never earn points
      out.set(p.id, (p.team === this.winningTeam ? 40 : 15) + (mvps.has(p.id) ? 10 : 0));
    }
    return out;
  }
}
