import type { Server } from 'socket.io';
import {
  SAB, SAB_CHIMNEYS, SAB_SPAWN, SAB_TASK_STATIONS, sabMove, sabRoomAt, sabStation, sabWalkable,
  type SabChat, type SabEject, type SabMe, type SabMeeting, type SabRole, type SabSabotage, type SabState, type SabTick,
} from '@loons-santa/shared';
import { Room, type PlayerState } from './room.js';
import { HttpError } from '../middleware/error.js';

/*
 * Workshop Saboteur. Elves finish jobs around Santa's Workshop; hidden saboteurs freeze them
 * and sabotage the workshop. Statues can be reported, the bell calls a meeting, and the table
 * votes someone out into the blizzard.
 */

interface Agent {
  role: SabRole;
  ghost: boolean;
  x: number; y: number;
  left: boolean; moving: boolean;
  lastMoveAt: number;
  tasks: { station: string; done: boolean }[];
  freezeReadyAt: number;
  sabotageReadyAt: number;
  emergencyLeft: number;
  vote: string | null;
  lastChat: number;
}
interface Brain { path: [number, number][]; goal: string | null; waitUntil: number; nextThink: number }

const rand = (n: number) => Math.floor(Math.random() * n);
const shuffle = <T,>(xs: T[]) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const d2 = (ax: number, ay: number, bx: number, by: number) => (ax - bx) ** 2 + (ay - by) ** 2;
const VOTE_MS = 30_000;

// ——— Grid pathfinding for bots (1-unit cells) ———
const GW = SAB.w, GH = SAB.h;
const WALK: boolean[] = Array.from({ length: GW * GH }, (_, i) => sabWalkable((i % GW) + 0.5, Math.floor(i / GW) + 0.5));
function cellOf(x: number, y: number) {
  let cx = Math.max(0, Math.min(GW - 1, Math.floor(x))), cy = Math.max(0, Math.min(GH - 1, Math.floor(y)));
  if (WALK[cy * GW + cx]) return cy * GW + cx;
  // nearest walkable cell
  for (let r = 1; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const nx = cx + dx, ny = cy + dy;
    if (nx >= 0 && ny >= 0 && nx < GW && ny < GH && WALK[ny * GW + nx]) return ny * GW + nx;
  }
  return cy * GW + cx;
}
function findPath(fx: number, fy: number, tx: number, ty: number): [number, number][] {
  const start = cellOf(fx, fy), goal = cellOf(tx, ty);
  const prev = new Int32Array(GW * GH).fill(-1);
  prev[start] = start;
  const q = [start];
  for (let h = 0; h < q.length; h++) {
    const c = q[h];
    if (c === goal) break;
    const cx = c % GW, cy = Math.floor(c / GW);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const n = ny * GW + nx;
      if (prev[n] !== -1 || !WALK[n]) continue;
      if (dx && dy && (!WALK[cy * GW + nx] || !WALK[ny * GW + cx])) continue;
      prev[n] = c;
      q.push(n);
    }
  }
  if (prev[goal] === -1) return [];
  const out: [number, number][] = [];
  for (let c = goal; c !== start; c = prev[c]) out.push([(c % GW) + 0.5, Math.floor(c / GW) + 0.5]);
  out.reverse();
  // keep every 3rd waypoint (plus the last) for smoother walking
  return out.filter((_, i) => i % 3 === 2 || i === out.length - 1);
}

const ELF_LINES = ['I was doing jobs in the {room}.', 'Where was everyone just now?', 'I saw {name} near the {room}!', 'Skip if we’re not sure!', 'I finished the {task}. 100% elf here.', '{name}, what were you doing?', 'Let’s stick together next round.'];
const SAB_LINES = ['I was in the {room} the whole time.', '{name} is acting suspicious 👀', 'I saw {name} running out of the {room}!', 'Not me, I was baking cookies!', 'Vote {name}!'];

export class SaboteurRoom extends Room {
  private _phase: SabState['phase'] = 'lobby';
  private endsAt: number | null = null;
  private agents = new Map<string, Agent>();
  private statues = new Map<string, { x: number; y: number }>();
  private out = new Set<string>();
  private sabotage: SabSabotage | null = null;
  private meeting: SabMeeting | null = null;
  private eject: SabEject | null = null;
  private winner: SabState['winner'] = null;
  private winReason: string | null = null;
  private slotMap = new Map<string, number>();
  private nextSlot = 1;
  private brains = new Map<string, Brain>();
  private puff: [number, number] | null = null;
  private chatId = 1;
  private active = new Set<string>();
  private lastTick = 0;

  constructor(io: Server, code: string, hostId: string, readonly settings: SabState['settings'], private onFinish: (room: SaboteurRoom) => Promise<void>) {
    super(io, code, 'saboteur', 'solo', 0, hostId);
  }

  get phase() { return this._phase; }

  private slot(id: string) {
    let s = this.slotMap.get(id);
    if (!s) { s = this.nextSlot++; this.slotMap.set(id, s); }
    return s;
  }

  private tasksCount() {
    let done = 0, total = 0;
    for (const a of this.agents.values()) if (a.role === 'elf') for (const t of a.tasks) { total++; if (t.done) done++; }
    return { done, total };
  }

  state(): SabState {
    for (const id of this.players.keys()) this.slot(id);
    const { done, total } = this.tasksCount();
    return {
      ...this.base(), game: 'saboteur', phase: this._phase, endsAt: this.endsAt, slots: Object.fromEntries(this.slotMap), out: [...this.out],
      tasksDone: done, tasksTotal: total, sabotage: this.sabotage, meeting: this.meeting, eject: this.eject, settings: this.settings,
      winner: this.winner, winReason: this.winReason,
      roles: this._phase === 'final' ? Object.fromEntries([...this.agents].map(([id, a]) => [id, a.role])) : null,
      pointsAwarded: this.awarded,
    };
  }

  private me(id: string): SabMe | null {
    const a = this.agents.get(id);
    if (!a) return null;
    return {
      role: a.role, ghost: a.ghost, tasks: a.tasks, freezeReadyAt: a.freezeReadyAt, sabotageReadyAt: a.sabotageReadyAt, emergencyLeft: a.emergencyLeft,
      partners: a.role === 'saboteur' ? [...this.agents].filter(([pid, b]) => pid !== id && b.role === 'saboteur').map(([pid]) => pid) : [],
      myVote: a.vote,
    };
  }
  private sendMe(id: string) { const m = this.me(id); if (m) this.toPlayer(id, 'sab:me', m); }

  broadcast() {
    super.broadcast();
    for (const p of this.players.values()) if (!p.bot) this.sendMe(p.id);
  }

  // ——— Lifecycle ———

  start() {
    if (this._phase !== 'lobby') throw new HttpError(409, 'STARTED', 'The game has already started.');
    const players = [...this.players.values()].filter((p) => p.connected);
    if (players.length < 4) throw new HttpError(400, 'NEED_PLAYERS', 'Workshop Saboteur needs at least 4 players. Add practice bots to try it!');
    const sabCount = Math.min(this.settings.saboteurs, Math.max(1, Math.floor((players.length - 1) / 3)));
    const sabs = new Set(shuffle(players).slice(0, sabCount).map((p) => p.id));
    this.agents.clear(); this.statues.clear(); this.out.clear(); this.brains.clear(); this.active.clear();
    this.sabotage = null; this.meeting = null; this.eject = null; this.winner = null; this.winReason = null;
    const now = Date.now();
    players.forEach((p) => {
      const role: SabRole = sabs.has(p.id) ? 'saboteur' : 'elf';
      const tasks = shuffle(SAB_TASK_STATIONS.map((s) => s.id)).slice(0, this.settings.tasks).map((station) => ({ station, done: false }));
      this.agents.set(p.id, { role, ghost: false, x: 0, y: 0, left: false, moving: false, lastMoveAt: now, tasks, freezeReadyAt: 0, sabotageReadyAt: 0, emergencyLeft: SAB.emergencyPerPlayer, vote: null, lastChat: 0 });
      this.slot(p.id);
      p.score = 0;
    });
    this.spawnAll();
    this._phase = 'roles';
    this.endsAt = now + SAB.roleMs;
    this.broadcast();
    this.emitTick();
    this.after(SAB.roleMs, () => this.toPlay());
  }

  /** Late joiners watch as ghosts (no role effect on the game). */
  protected onPlayerAdded(p: PlayerState) {
    if (this._phase === 'lobby' || this._phase === 'final' || this.agents.has(p.id)) return;
    this.agents.set(p.id, { role: 'elf', ghost: true, x: SAB_SPAWN.x, y: SAB_SPAWN.y, left: false, moving: false, lastMoveAt: Date.now(), tasks: [], freezeReadyAt: 0, sabotageReadyAt: 0, emergencyLeft: 0, vote: null, lastChat: 0 });
    this.out.add(p.id);
  }

  private spawnAll() {
    const ids = [...this.agents.keys()];
    ids.forEach((id, i) => {
      const a = this.agents.get(id)!;
      const ang = (i / ids.length) * Math.PI * 2;
      let x = SAB_SPAWN.x + Math.cos(ang) * 4.5, y = SAB_SPAWN.y - 3 + Math.sin(ang) * 3.5;
      if (!sabWalkable(x, y)) { x = SAB_SPAWN.x; y = SAB_SPAWN.y; }
      a.x = x; a.y = y; a.moving = false; a.vote = null;
    });
    for (const b of this.brains.values()) { b.path = []; b.goal = null; b.waitUntil = Date.now() + 1500 + rand(2000); }
  }

  private toPlay() {
    this.clearTimers();
    this._phase = 'play';
    this.endsAt = null;
    this.meeting = null; this.eject = null;
    const now = Date.now();
    for (const a of this.agents.values()) if (a.role === 'saboteur') { a.freezeReadyAt = now + SAB.freezeCooldownMs * 0.6; a.sabotageReadyAt = now + 15_000; }
    this.lastTick = now;
    this.broadcast();
    this.every(SAB.tickMs, () => this.tick());
  }

  skip() {
    if (this._phase === 'roles') return this.toPlay();
    if (this._phase === 'meeting') return this.tally();
    if (this._phase === 'eject') return this.afterEject();
    if (this._phase === 'play') return this.end(null, 'The host ended the game early. No winner, no points.');
  }

  reset() {
    this.clearTimers();
    this._phase = 'lobby';
    this.awarded = false;
    this.endsAt = null;
    this.agents.clear(); this.statues.clear(); this.out.clear(); this.brains.clear();
    this.sabotage = null; this.meeting = null; this.eject = null; this.winner = null; this.winReason = null;
    for (const p of this.players.values()) p.score = 0;
    this.broadcast();
  }

  private end(winner: 'elves' | 'saboteurs' | null, reason: string) {
    if (this._phase === 'final') return;
    this.clearTimers();
    this.winner = winner;
    this.winReason = reason;
    this._phase = 'final';
    this.endsAt = null;
    for (const [id, a] of this.agents) { const p = this.players.get(id); if (p) p.score = winner && (a.role === 'saboteur') === (winner === 'saboteurs') ? 1 : 0; }
    this.broadcast();
    this.onFinish(this).then(() => this.broadcast()).catch(() => {});
  }

  /** Returns true if the game ended. */
  private checkWin(): boolean {
    const alive = [...this.agents.values()].filter((a) => !a.ghost);
    const sabs = alive.filter((a) => a.role === 'saboteur').length;
    const elves = alive.length - sabs;
    const { done, total } = this.tasksCount();
    if (sabs === 0) { this.end('elves', 'Every saboteur was thrown out into the blizzard!'); return true; }
    if (total > 0 && done >= total) { this.end('elves', 'The elves finished every job. The sleigh launches on time! 🛷'); return true; }
    if (sabs >= elves) { this.end('saboteurs', 'The saboteurs outnumber the elves. Christmas is cancelled! 😈'); return true; }
    return false;
  }

  // ——— Tick ———

  private tick() {
    if (this._phase !== 'play') return;
    const now = Date.now();
    const dt = Math.min(0.2, (now - this.lastTick) / 1000);
    this.lastTick = now;
    if (this.sabotage?.kind === 'boiler' && this.sabotage.endsAt && now >= this.sabotage.endsAt) { this.end('saboteurs', 'The boiler froze solid. The workshop shuts down! ❄️'); return; }
    this.botTick(now, dt);
    if (this._phase !== 'play') return;
    for (const a of this.agents.values()) if (now - a.lastMoveAt > 250) a.moving = false;
    this.emitTick();
  }

  private emitTick() {
    const p: number[] = [], b: number[] = [];
    for (const [id, a] of this.agents) p.push(this.slot(id), Math.round(a.x * 10), Math.round(a.y * 10), (a.ghost ? 1 : 0) | (a.left ? 2 : 0) | (a.moving ? 4 : 0));
    for (const [id, s] of this.statues) b.push(this.slot(id), Math.round(s.x * 10), Math.round(s.y * 10));
    const t: SabTick = { p, b };
    if (this.puff) { t.puff = this.puff; this.puff = null; }
    this.io.to(this.code).emit('sab:tick', t);
  }

  // ——— Player actions ———

  private agentOf(userId: string, needAlive = true) {
    const a = this.agents.get(userId);
    if (!a) throw new HttpError(403, 'NOT_PLAYING', 'You’re not in this game.');
    if (needAlive && a.ghost) throw new HttpError(403, 'GHOST', 'Ghosts can’t do that.');
    return a;
  }
  private near(a: Agent, x: number, y: number, range: number) { return d2(a.x, a.y, x, y) <= range * range; }

  move(userId: string, x: number, y: number, left: boolean) {
    if (this._phase !== 'play' || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const a = this.agents.get(userId);
    if (!a) return;
    const now = Date.now();
    const dt = Math.min(0.3, (now - a.lastMoveAt) / 1000);
    a.lastMoveAt = now;
    const max = (a.ghost ? SAB.ghostSpeed : SAB.speed) * dt * 1.35 + 0.2;
    let dx = x - a.x, dy = y - a.y;
    const d = Math.hypot(dx, dy);
    if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
    if (a.ghost) { a.x = Math.max(1, Math.min(SAB.w - 1, a.x + dx)); a.y = Math.max(1, Math.min(SAB.h - 1, a.y + dy)); }
    else [a.x, a.y] = sabMove(a.x, a.y, a.x + dx, a.y + dy);
    a.left = !!left;
    a.moving = d > 0.02;
    if (d > 0.05) this.active.add(userId);
  }

  task(userId: string, stationId: string) {
    if (this._phase !== 'play') throw new HttpError(409, 'NOT_NOW', 'Not right now.');
    const a = this.agentOf(userId, false);
    const st = sabStation(stationId);
    const t = a.tasks.find((x) => x.station === stationId);
    if (!st || !t) throw new HttpError(400, 'NOT_YOUR_TASK', 'That’s not one of your jobs.');
    if (!this.near(a, st.x, st.y, SAB.useRange + 0.8)) throw new HttpError(400, 'TOO_FAR', 'Walk closer to the station.');
    if (a.role === 'saboteur') return; // saboteurs only pretend
    if (t.done) return;
    t.done = true;
    this.active.add(userId);
    this.broadcast();
    this.checkWin();
  }

  freeze(userId: string, targetId: string) {
    if (this._phase !== 'play') throw new HttpError(409, 'NOT_NOW', 'Not right now.');
    const a = this.agentOf(userId);
    if (a.role !== 'saboteur') throw new HttpError(403, 'NOT_SABOTEUR', 'Only saboteurs can freeze.');
    const now = Date.now();
    if (now < a.freezeReadyAt) throw new HttpError(429, 'COOLDOWN', 'Your frost isn’t ready yet.');
    const t = this.agents.get(targetId);
    if (!t || t.ghost || t.role === 'saboteur') throw new HttpError(400, 'BAD_TARGET', 'You can’t freeze them.');
    if (!this.near(a, t.x, t.y, SAB.freezeRange + 0.6)) throw new HttpError(400, 'TOO_FAR', 'Get closer!');
    t.ghost = true;
    t.moving = false;
    this.statues.set(targetId, { x: t.x, y: t.y });
    a.freezeReadyAt = now + SAB.freezeCooldownMs;
    // the saboteur lands on the statue, like a pounce
    [a.x, a.y] = sabMove(a.x, a.y, t.x, t.y);
    this.active.add(userId);
    this.broadcast();
    this.checkWin();
  }

  report(userId: string) {
    if (this._phase !== 'play') throw new HttpError(409, 'NOT_NOW', 'Not right now.');
    const a = this.agentOf(userId);
    const found = [...this.statues].find(([, s]) => this.near(a, s.x, s.y, SAB.reportRange));
    if (!found) throw new HttpError(400, 'NOTHING', 'There’s nothing to report here.');
    this.startMeeting(userId, 'body', found[0]);
  }

  emergency(userId: string) {
    if (this._phase !== 'play') throw new HttpError(409, 'NOT_NOW', 'Not right now.');
    const a = this.agentOf(userId);
    const bell = sabStation('bell')!;
    if (!this.near(a, bell.x, bell.y, SAB.useRange + 0.8)) throw new HttpError(400, 'TOO_FAR', 'Walk to the bell in the Great Hall.');
    if (a.emergencyLeft <= 0) throw new HttpError(409, 'USED', 'You’ve already rung the bell this game.');
    if (this.sabotage?.kind === 'boiler') throw new HttpError(409, 'EMERGENCY', 'Fix the boiler first!');
    a.emergencyLeft--;
    this.startMeeting(userId, 'bell', null);
  }

  sabotageStart(userId: string, kind: 'lights' | 'boiler') {
    if (this._phase !== 'play') throw new HttpError(409, 'NOT_NOW', 'Not right now.');
    const a = this.agentOf(userId);
    if (a.role !== 'saboteur') throw new HttpError(403, 'NOT_SABOTEUR', 'Only saboteurs can sabotage.');
    const now = Date.now();
    if (now < a.sabotageReadyAt) throw new HttpError(429, 'COOLDOWN', 'Sabotage isn’t ready yet.');
    if (this.sabotage) throw new HttpError(409, 'BUSY', 'Something is already broken.');
    this.sabotage = { kind, endsAt: kind === 'boiler' ? now + SAB.boilerMs : null, fixed: [] };
    for (const x of this.agents.values()) if (x.role === 'saboteur') x.sabotageReadyAt = now + SAB.sabotageCooldownMs;
    this.active.add(userId);
    this.broadcast();
  }

  fix(userId: string, stationId: string) {
    if (this._phase !== 'play' || !this.sabotage) throw new HttpError(409, 'NOT_NOW', 'Nothing to fix.');
    const a = this.agentOf(userId);
    const st = sabStation(stationId);
    if (!st) return;
    if (!this.near(a, st.x, st.y, SAB.useRange + 0.8)) throw new HttpError(400, 'TOO_FAR', 'Walk closer.');
    if (this.sabotage.kind === 'lights' && st.kind === 'fuse') this.sabotage = null;
    else if (this.sabotage.kind === 'boiler' && st.kind === 'valve') {
      if (!this.sabotage.fixed.includes(stationId)) this.sabotage.fixed.push(stationId);
      if (this.sabotage.fixed.length >= 2) this.sabotage = null;
    } else throw new HttpError(400, 'WRONG_PLACE', 'That won’t fix it.');
    this.active.add(userId);
    this.broadcast();
  }

  chimney(userId: string) {
    if (this._phase !== 'play') throw new HttpError(409, 'NOT_NOW', 'Not right now.');
    const a = this.agentOf(userId);
    if (a.role !== 'saboteur') throw new HttpError(403, 'NOT_SABOTEUR', 'Elves don’t fit up chimneys!');
    const here = SAB_CHIMNEYS.find((c) => this.near(a, c.x, c.y, SAB.chimneyRange + 0.6));
    if (!here) throw new HttpError(400, 'TOO_FAR', 'Stand next to a chimney.');
    const group = SAB_CHIMNEYS.filter((c) => c.group === here.group);
    const next = group[(group.indexOf(here) + 1) % group.length];
    this.puff = [Math.round(a.x * 10), Math.round(a.y * 10)];
    a.x = next.x; a.y = next.y;
    this.active.add(userId);
  }

  // ——— Meetings ———

  private startMeeting(caller: string, reason: 'body' | 'bell', body: string | null) {
    this.clearTimers();
    const now = Date.now();
    for (const [id, a] of this.agents) if (a.ghost) this.out.add(id);
    this.statues.clear();
    this.sabotage = null;
    for (const a of this.agents.values()) a.vote = null;
    const discussEndsAt = now + SAB.splashMs + this.settings.discussSec * 1000;
    this.meeting = { caller, reason, body, discussEndsAt, endsAt: discussEndsAt + VOTE_MS, messages: [], voted: [] };
    this._phase = 'meeting';
    this.endsAt = this.meeting.endsAt;
    this.broadcast();
    this.after(this.meeting.endsAt - now, () => this.tally());
    this.botMeeting();
  }

  chat(userId: string, text: unknown) {
    if (this._phase !== 'meeting' || !this.meeting) throw new HttpError(409, 'NOT_NOW', 'You can only chat in meetings.');
    const a = this.agentOf(userId);
    const now = Date.now();
    if (now - a.lastChat < 1200) throw new HttpError(429, 'SLOW', 'Slow down a little!');
    const msg = String(text ?? '').trim().replace(/\s+/g, ' ').slice(0, 140);
    if (!msg) return;
    a.lastChat = now;
    this.pushChat(userId, msg);
  }
  private pushChat(from: string, text: string) {
    if (!this.meeting) return;
    const m: SabChat = { id: this.chatId++, from, text };
    this.meeting.messages = [...this.meeting.messages.slice(-60), m];
    super.broadcast();
  }

  vote(userId: string, target: string) {
    if (this._phase !== 'meeting' || !this.meeting) throw new HttpError(409, 'NOT_NOW', 'Not voting right now.');
    if (Date.now() < this.meeting.discussEndsAt) throw new HttpError(409, 'DISCUSS', 'Voting opens after the discussion.');
    const a = this.agentOf(userId);
    if (a.vote) throw new HttpError(409, 'VOTED', 'You’ve already voted.');
    if (target !== 'skip') { const t = this.agents.get(target); if (!t || t.ghost) throw new HttpError(400, 'BAD_TARGET', 'Pick someone still in the game.'); }
    a.vote = target;
    this.meeting.voted = [...this.meeting.voted, userId];
    this.broadcast();
    const alive = [...this.agents].filter(([id, x]) => !x.ghost && this.players.get(id)?.connected);
    if (alive.every(([, x]) => x.vote)) this.after(1200, () => this.tally());
  }

  private tally() {
    if (this._phase !== 'meeting') return;
    this.clearTimers();
    const counts = new Map<string, number>();
    const votes: Record<string, string> = {};
    for (const [id, a] of this.agents) if (!a.ghost && a.vote) { votes[id] = a.vote; counts.set(a.vote, (counts.get(a.vote) ?? 0) + 1); }
    const top = Math.max(0, ...counts.values());
    const leaders = [...counts].filter(([, n]) => n === top).map(([id]) => id);
    const tie = leaders.length > 1;
    const ejected = !tie && top > 0 && leaders[0] !== 'skip' ? leaders[0] : null;
    if (ejected) { const a = this.agents.get(ejected)!; a.ghost = true; this.out.add(ejected); }
    const sabsLeft = [...this.agents.values()].filter((a) => !a.ghost && a.role === 'saboteur').length;
    this.eject = { ejected, wasSaboteur: ejected ? this.agents.get(ejected)!.role === 'saboteur' : null, tie, votes, saboteursLeft: sabsLeft };
    this._phase = 'eject';
    this.endsAt = Date.now() + SAB.ejectMs;
    this.broadcast();
    this.after(SAB.ejectMs, () => this.afterEject());
  }

  private afterEject() {
    if (this._phase !== 'eject') return;
    this.clearTimers();
    if (this.checkWin()) return;
    this.spawnAll();
    this.toPlay();
  }

  // ——— Practice bots ———

  private brain(id: string) {
    let b = this.brains.get(id);
    if (!b) { b = { path: [], goal: null, waitUntil: Date.now() + 1000 + rand(2000), nextThink: 0 }; this.brains.set(id, b); }
    return b;
  }

  private walk(a: Agent, b: Brain, dt: number) {
    const wp = b.path[0];
    if (!wp) { a.moving = false; return; }
    const sp = (a.ghost ? SAB.ghostSpeed : SAB.speed) * 0.82 * dt;
    const dx = wp[0] - a.x, dy = wp[1] - a.y, d = Math.hypot(dx, dy);
    if (d <= sp) { [a.x, a.y] = a.ghost ? wp : sabMove(a.x, a.y, wp[0], wp[1]); b.path.shift(); }
    else { const nx = a.x + (dx / d) * sp, ny = a.y + (dy / d) * sp; [a.x, a.y] = a.ghost ? [nx, ny] : sabMove(a.x, a.y, nx, ny); }
    a.left = dx < 0; a.moving = true; a.lastMoveAt = Date.now();
  }

  private goTo(a: Agent, b: Brain, x: number, y: number, goal: string) {
    b.path = findPath(a.x, a.y, x, y);
    b.goal = goal;
  }

  private botTick(now: number, dt: number) {
    for (const p of this.bots) {
      const a = this.agents.get(p.id);
      if (!a) continue;
      const b = this.brain(p.id);
      if (b.path.length) { this.walk(a, b, dt); }
      if (now < b.nextThink) continue;
      b.nextThink = now + 300;

      if (!a.ghost) {
        // report statues they bump into (elves report fast; saboteurs sometimes "find" their own)
        const seen = [...this.statues].find(([, s]) => this.near(a, s.x, s.y, SAB.reportRange - 0.5));
        if (seen && (a.role === 'elf' || Math.random() < 0.05)) { this.startMeeting(p.id, 'body', seen[0]); return; }
        // elves rush to fix a frozen boiler
        if (a.role === 'elf' && this.sabotage?.kind === 'boiler') {
          const valve = ['valveA', 'valveB'].filter((v) => !this.sabotage!.fixed.includes(v)).map((v) => sabStation(v)!).sort((v1, v2) => d2(a.x, a.y, v1.x, v1.y) - d2(a.x, a.y, v2.x, v2.y))[0];
          if (valve && this.near(a, valve.x, valve.y, SAB.useRange)) { try { this.fix(p.id, valve.id); } catch { /* ignore */ } continue; }
          if (valve && b.goal !== valve.id) { this.goTo(a, b, valve.x, valve.y, valve.id); continue; }
        }
        if (a.role === 'elf' && this.sabotage?.kind === 'lights' && Math.random() < 0.15) {
          const fuse = sabStation('fuse')!;
          if (this.near(a, fuse.x, fuse.y, SAB.useRange)) { try { this.fix(p.id, 'fuse'); } catch { /* ignore */ } continue; }
          if (b.goal !== 'fuse') { this.goTo(a, b, fuse.x, fuse.y, 'fuse'); continue; }
        }
        if (a.role === 'saboteur') {
          if (now >= a.freezeReadyAt) {
            const victim = [...this.agents].find(([, t]) => !t.ghost && t.role === 'elf' && this.near(a, t.x, t.y, SAB.freezeRange));
            if (victim) {
              const witnesses = [...this.agents].filter(([id, t]) => id !== victim[0] && id !== p.id && !t.ghost && t.role === 'elf' && this.near(t, victim[1].x, victim[1].y, SAB.vision * 0.7)).length;
              if (witnesses === 0) { try { this.freeze(p.id, victim[0]); } catch { /* ignore */ } if (this._phase !== 'play') return; b.path = []; b.waitUntil = now + 800; continue; }
            }
          }
          if (now >= a.sabotageReadyAt && !this.sabotage && Math.random() < 0.02) { try { this.sabotageStart(p.id, Math.random() < 0.6 ? 'lights' : 'boiler'); } catch { /* ignore */ } }
        }
      }

      // arrived somewhere: do the job, wait, then pick the next one
      if (!b.path.length) {
        if (b.goal && b.goal !== 'wander') {
          if (now < b.waitUntil) continue;
          const st = sabStation(b.goal);
          if (st && a.tasks.some((t) => t.station === st.id && !t.done) && a.role === 'elf') { try { this.task(p.id, st.id); } catch { /* ignore */ } if (this._phase !== 'play') return; }
          b.goal = null;
        }
        if (now < b.waitUntil) continue;
        const todo = a.tasks.filter((t) => !t.done);
        // saboteurs and finished elves wander between stations (and stalk people)
        let target = a.role === 'elf' && todo.length ? sabStation(todo[rand(todo.length)].station)! : SAB_TASK_STATIONS[rand(SAB_TASK_STATIONS.length)];
        if (a.role === 'saboteur' && !a.ghost && Math.random() < 0.5) {
          const prey = [...this.agents.values()].filter((t) => !t.ghost && t.role === 'elf');
          const pick = prey[rand(prey.length)];
          if (pick) target = { ...target, x: pick.x, y: pick.y };
        }
        this.goTo(a, b, target.x, target.y, target.id);
        b.waitUntil = now + 2500 + rand(3500); // time spent "working" at the station
        if (!b.path.length) b.waitUntil = now + 1000;
      }
    }
  }

  private botMeeting() {
    const m = this.meeting!;
    const alive = [...this.agents].filter(([, a]) => !a.ghost);
    const names = (id: string) => this.players.get(id)?.name.split(' ')[0] ?? 'someone';
    for (const p of this.bots) {
      const a = this.agents.get(p.id);
      if (!a || a.ghost) continue;
      // one or two lines during the discussion
      const lines = a.role === 'saboteur' ? SAB_LINES : ELF_LINES;
      for (let k = 0; k < 1 + rand(2); k++) {
        this.after(SAB.splashMs + 2000 + rand(Math.max(2000, this.settings.discussSec * 1000 - 3000)), () => {
          if (this._phase !== 'meeting') return;
          const other = alive.filter(([id]) => id !== p.id);
          const someone = other[rand(other.length)]?.[0] ?? p.id;
          const task = sabStation(a.tasks[rand(Math.max(1, a.tasks.length))]?.station ?? 'tree')?.label.toLowerCase() ?? 'tree';
          const text = lines[rand(lines.length)].replace('{room}', (sabRoomAt(a.x, a.y)?.name ?? 'corridor')).replace('{name}', names(someone)).replace('{task}', task);
          this.pushChat(p.id, text);
        });
      }
      // vote after the discussion
      this.after(m.discussEndsAt - Date.now() + 1500 + rand(12_000), () => {
        if (this._phase !== 'meeting' || a.vote) return;
        const choices = alive.filter(([id, t]) => id !== p.id && !t.ghost && !(a.role === 'saboteur' && t.role === 'saboteur'));
        const pick = Math.random() < 0.35 || !choices.length ? 'skip' : choices[rand(choices.length)][0];
        try { this.vote(p.id, pick); } catch { /* ignore */ }
      });
    }
  }

  /** Winners 50, others who played 15. Bots never earn points. */
  rewards(): Map<string, number> {
    const out = new Map<string, number>();
    if (!this.winner) return out; // ended early by the host: nobody earns points
    for (const [id, a] of this.agents) {
      const p = this.players.get(id);
      if (!p || p.bot || !this.active.has(id)) continue;
      const won = (a.role === 'saboteur') === (this.winner === 'saboteurs');
      out.set(id, won ? 50 : 15);
    }
    return out;
  }
}
