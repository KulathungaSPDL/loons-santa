import type { Server } from 'socket.io';
import type { LiveGame, LiveMode, LivePlayer, LiveState, LiveTeamStanding } from '@loons-santa/shared';
import { randomUUID } from 'node:crypto';
import { LIVE_MAX_BOTS, LIVE_MAX_PLAYERS } from '@loons-santa/shared';
import { HttpError } from '../middleware/error.js';

const BOT_NAMES = ['Jingle Bot', 'Tinsel Bot', 'Sprinkles Bot', 'Snowball Bot', 'Pudding Bot', 'Glitter Bot', 'Cocoa Bot', 'Pepper Bot', 'Holly Bot', 'Frosty Bot'];
const BOT_COLORS = ['#5FB6D9', '#C46A2D', '#7A4E9E', '#5FA88A', '#D8AE61', '#B93643'];

export interface LiveUser { id: string; name: string; avatarColor: string }

export interface PlayerState extends LivePlayer { sockets: Set<string> }

/** Base class for a live room: players, teams, host controls, timers. Game rules live in subclasses. */
export abstract class Room {
  readonly players = new Map<string, PlayerState>();
  invited = false;
  awarded = false;
  lastActivity = Date.now();
  private timers = new Set<NodeJS.Timeout>();

  constructor(
    protected io: Server,
    readonly code: string,
    readonly game: LiveGame,
    public mode: LiveMode,
    public teamCount: number,
    public hostId: string,
  ) {}

  abstract get phase(): string;
  abstract state(): LiveState;
  abstract start(): void;
  /** Back to the lobby for another round with the same players. */
  abstract reset(): void;

  protected base() {
    return {
      code: this.code,
      mode: this.mode,
      teamCount: this.teamCount,
      hostId: this.hostId,
      invited: this.invited,
      players: [...this.players.values()].map(({ sockets: _s, ...p }) => p),
    };
  }

  broadcast() {
    this.lastActivity = Date.now();
    this.io.to(this.code).emit('live:state', this.state());
  }

  /** Emits only to one player's sockets (private results). */
  toPlayer(userId: string, event: string, payload: unknown) {
    for (const sid of this.players.get(userId)?.sockets ?? []) this.io.to(sid).emit(event, payload);
  }

  join(user: LiveUser, socketId: string) {
    let p = this.players.get(user.id);
    if (!p) {
      if (this.players.size >= LIVE_MAX_PLAYERS) throw new HttpError(409, 'ROOM_FULL', 'This room is full.');
      p = { id: user.id, name: user.name, avatarColor: user.avatarColor, team: this.mode === 'teams' ? this.smallestTeam() : null, connected: true, score: 0, sockets: new Set() };
      this.players.set(user.id, p);
      this.onPlayerAdded(p);
    }
    p.sockets.add(socketId);
    p.connected = true;
  }

  protected onPlayerAdded(_p: PlayerState) {}

  // ——— Practice bots ———

  get bots() { return [...this.players.values()].filter((p) => p.bot); }

  /** Adds computer players so one person can try team games (or to fill small teams). */
  addBots(count: number) {
    if (this.phase !== 'lobby') throw new HttpError(409, 'LOCKED', 'Add bots before the game starts.');
    const room = LIVE_MAX_BOTS - this.bots.length;
    const n = Math.max(0, Math.min(count, room, LIVE_MAX_PLAYERS - this.players.size));
    if (!n) throw new HttpError(409, 'TOO_MANY_BOTS', `That’s the maximum of ${LIVE_MAX_BOTS} bots.`);
    for (let i = 0; i < n; i++) {
      const name = BOT_NAMES[(this.bots.length) % BOT_NAMES.length] + (this.bots.length >= BOT_NAMES.length ? ` ${Math.floor(this.bots.length / BOT_NAMES.length) + 1}` : '');
      const p: PlayerState = { id: `bot:${randomUUID()}`, name, avatarColor: BOT_COLORS[this.bots.length % BOT_COLORS.length], team: this.mode === 'teams' ? this.smallestTeam() : null, connected: true, score: 0, bot: true, sockets: new Set() };
      this.players.set(p.id, p);
    }
  }

  removeBots() {
    if (this.phase !== 'lobby') throw new HttpError(409, 'LOCKED', 'Remove bots before the game starts.');
    for (const b of this.bots) this.players.delete(b.id);
  }

  disconnect(userId: string, socketId: string) {
    const p = this.players.get(userId);
    if (!p) return;
    p.sockets.delete(socketId);
    p.connected = p.sockets.size > 0;
    // Hand over hosting if the host disappears.
    if (!p.connected && userId === this.hostId) {
      const next = [...this.players.values()].find((x) => x.connected && !x.bot);
      if (next) this.hostId = next.id;
    }
  }

  leave(userId: string) {
    if (this.phase === 'lobby') this.players.delete(userId);
    else { const p = this.players.get(userId); if (p) { p.connected = false; p.sockets.clear(); } }
    if (userId === this.hostId) {
      const next = [...this.players.values()].find((x) => x.connected && !x.bot);
      if (next) this.hostId = next.id;
    }
  }

  /** Real people currently connected (bots don't keep a room alive). */
  get connectedCount() { return [...this.players.values()].filter((p) => p.connected && !p.bot).length; }

  protected smallestTeam() {
    const counts = Array.from({ length: this.teamCount }, () => 0);
    for (const p of this.players.values()) if (p.team !== null) counts[p.team]++;
    return counts.indexOf(Math.min(...counts));
  }

  setTeam(userId: string, team: number) {
    if (this.phase !== 'lobby' || this.mode !== 'teams') throw new HttpError(409, 'LOCKED', 'Teams are locked once the game starts.');
    if (team < 0 || team >= this.teamCount) throw new HttpError(400, 'BAD_TEAM', 'That team doesn’t exist.');
    const p = this.players.get(userId);
    if (p) p.team = team;
  }

  /** Random, balanced teams. */
  shuffle() {
    if (this.phase !== 'lobby' || this.mode !== 'teams') return;
    const list = [...this.players.values()].sort(() => Math.random() - 0.5);
    list.forEach((p, i) => (p.team = i % this.teamCount));
  }

  /** Makes sure no team is empty (and evens out big gaps) before a team game starts. */
  protected balanceTeams() {
    if (this.mode !== 'teams') return;
    for (let guard = 0; guard < 100; guard++) {
      const groups = Array.from({ length: this.teamCount }, (_, t) => [...this.players.values()].filter((p) => p.team === t));
      const sizes = groups.map((g) => g.length);
      const max = Math.max(...sizes), min = Math.min(...sizes);
      if (max - min <= 1 && min > 0) return;
      if (max - min <= 1) return; // can't fill every team with this many players
      const from = groups[sizes.indexOf(max)];
      from[from.length - 1].team = sizes.indexOf(min);
    }
  }

  teamStandings(scoreOf: (p: PlayerState) => number = (p) => p.score): LiveTeamStanding[] {
    return Array.from({ length: this.teamCount }, (_, team) => {
      const members = [...this.players.values()].filter((p) => p.team === team);
      // Average, so a smaller team isn't punished for its size.
      const score = members.length ? Math.round(members.reduce((s, p) => s + scoreOf(p), 0) / members.length) : 0;
      return { team, score, members: members.length };
    }).sort((a, b) => b.score - a.score);
  }

  protected after(ms: number, fn: () => void) {
    const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms);
    this.timers.add(t);
    return t;
  }
  protected every(ms: number, fn: () => void) {
    const t = setInterval(fn, ms);
    this.timers.add(t);
    return t;
  }
  protected clearTimers() {
    for (const t of this.timers) { clearTimeout(t); clearInterval(t); }
    this.timers.clear();
  }

  dispose() { this.clearTimers(); }
}
