import type { Server } from 'socket.io';
import { QUEST_BELLS, type QuestBoard, type QuestKeys, type QuestNode, type QuestState, type QuestTeamPublic, type QuestView } from '@loons-santa/shared';
import { Room } from './room.js';
import { HttpError } from '../middleware/error.js';

/*
 * Aurora Vault Quest: a team puzzle race.
 *
 *   Frozen Gate (memory)            → Frost Number
 *     ├─ Ember Archive (cipher, needs the Frost Number)  ┐
 *     └─ Glacier Pipes (pipes, no key, harder)           ┘→ Lantern Word
 *   Lantern Hall (lights, needs the Lantern Word)  → Bell Song
 *     ├─ Bell Tower (ring the Bell Song)             ┐
 *     └─ Riddle Sleigh (three riddles, no key, slower)┘→ Star Shard
 *   Aurora Vault (three rings: one clue from each key) → done
 *
 * Every team gets its own random numbers, words and boards, so shouting answers across the room is no use.
 * Boards are sent only to the team that owns them.
 */

const COUNTDOWN_MS = 4_000;
const HINT_PENALTY_MS = 60_000;
const VAULT_LOCK_MS = 15_000;
const MEMORY_FLIPBACK_MS = 900;

const WORDS = ['CANDLE', 'TINSEL', 'SLEIGH', 'WREATH', 'GINGER', 'JINGLE', 'SPRUCE', 'MITTEN', 'BAUBLE', 'FROSTY', 'COCOA', 'HOLLY', 'ANGEL', 'STAR', 'ELVES', 'ROBIN'];
const SYMBOLS = ['🎄', '🎁', '⛄', '🦌', '🔔', '🕯️', '🍪', '⭐', '❄️', '🧦', '🎅', '🍭'];
const RIDDLES: { q: string; a: string[] }[] = [
  { q: 'I have a trunk but never travel, and I wear lights every December. What am I?', a: ['TREE', 'CHRISTMASTREE'] },
  { q: 'What falls all winter but never gets hurt?', a: ['SNOW', 'SNOWFLAKE', 'SNOWFLAKES'] },
  { q: 'I get wrapped up to make someone happy, and torn open with joy. What am I?', a: ['PRESENT', 'GIFT', 'PRESENTS', 'GIFTS'] },
  { q: 'I run on code but never move. Push me on a Friday and the whole weekend shakes. What am I?', a: ['DEPLOY', 'DEPLOYMENT', 'RELEASE', 'PRODUCTION', 'PROD'] },
  { q: 'I hang in a doorway and cause awkward moments at office parties. What am I?', a: ['MISTLETOE'] },
  { q: 'What has a head and a tail but no body, and tells you who pays for the coffee?', a: ['COIN', 'ACOIN'] },
  { q: 'I have keys but open no locks, and I make every developer’s Christmas list. What am I?', a: ['KEYBOARD', 'PIANO'] },
  { q: 'The more of me you take, the more you leave behind in the snow. What am I?', a: ['FOOTSTEPS', 'FOOTSTEP', 'STEPS', 'FOOTPRINTS'] },
  { q: 'What do elves learn first at school?', a: ['ALPHABET', 'ELFABET', 'THEELFABET', 'THEALPHABET', 'ABC'] },
  { q: 'I melt in your mug and float on your cocoa. What am I?', a: ['MARSHMALLOW', 'MARSHMALLOWS'] },
  { q: 'I’m full of holes but I still hold water. What am I?', a: ['SPONGE'] },
  { q: 'What can you catch in winter but never throw? (Hint: achoo!)', a: ['COLD', 'ACOLD', 'FLU'] },
  { q: 'I have branches but no leaves, no bark and no fruit. Developers merge me. What am I?', a: ['BANK', 'GIT', 'GITREPO', 'REPOSITORY', 'REPO', 'BRANCH'] },
  { q: 'What do you call a snowman in July?', a: ['PUDDLE', 'APUDDLE', 'WATER'] },
];

const NODE_TITLES: Record<QuestNode, string> = {
  gate: 'the Frozen Gate', fork1: 'the first crossroads', ember: 'the Ember Archive', glacier: 'the Glacier Pipes',
  lantern: 'the Lantern Hall', fork2: 'the second crossroads', bells: 'the Bell Tower', riddles: 'the Riddle Sleigh', vault: 'the Aurora Vault',
};

const HINTS: Record<QuestNode, string> = {
  gate: 'Work as a team: call out what each card shows. Every card has exactly one twin.',
  fork1: 'Both paths lead to the Lantern Word. The Ember Archive is quicker if you use your Frost Number.',
  ember: 'Turn the wheel until it shows your Frost Number, then read each secret letter on the outer ring and its real letter on the inner ring. The last word of the message is your answer.',
  glacier: 'Water enters from the glowing arrow on the left and must leave on the right edge. Click a pipe to turn it. When every letter tile glows, read them in the order the water flows.',
  lantern: 'Pressing a lantern also flips its neighbours (up, down, left, right). Light exactly the letters of your Lantern Word, and nothing else.',
  fork2: 'Both paths give the Star Shard. The Bell Tower is quick if you ring the Bell Song from your keyring.',
  bells: 'Ring the bells in the order of the Bell Song on your keyring. One wrong bell and the song starts again.',
  riddles: 'Answer all three. Short, one-word answers work best.',
  vault: 'Ring 1: multiply your Frost Number by 3 and keep the last digit. Ring 2: the last letter of your Lantern Word. Ring 3: the one bell that appears twice in your Bell Song.',
};

const rand = (n: number) => Math.floor(Math.random() * n);
const shuffle = <T,>(xs: T[]) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = (s: unknown) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const rotCW = (m: number) => ((m << 1) | (m >> 3)) & 15; // N=1 E=2 S=4 W=8
const DIRS = [{ bit: 1, dr: -1, dc: 0, opp: 4 }, { bit: 2, dr: 0, dc: 1, opp: 8 }, { bit: 4, dr: 1, dc: 0, opp: 1 }, { bit: 8, dr: 0, dc: -1, opp: 2 }];

interface Memory { cards: string[]; up: number[]; matched: boolean[]; busy: boolean }
interface Pipes { size: number; startRow: number; open: number[]; letters: (string | null)[]; lit: boolean[]; connected: boolean; /** server-only */ solution: number[] }
interface Lights { letters: string[]; on: boolean[]; target: boolean[]; /** server-only: presses that undo the scramble */ scramble: number[] }

interface TeamQuest {
  team: number;
  at: QuestNode | 'done';
  solved: QuestNode[];
  keys: QuestKeys;
  // secrets (never sent as-is)
  frost: number;
  word: string;
  song: number[];
  riddleSet: typeof RIDDLES;
  // live boards
  memory: Memory;
  cipherOffset: number;
  pipes: Pipes;
  lights: Lights;
  bellProgress: number;
  ring: { bell: number; n: number; ok: boolean } | null;
  riddlesSolved: boolean[];
  rings: [number, number, number];
  vaultLockedUntil: number;
  hintFor: QuestNode | null;
  hints: number;
  egg: boolean;
  finishMs: number | null;
  solvedCount: number;
  log: string[];
  botNextAt: number;
}

export class QuestRoom extends Room {
  private _phase: QuestState['phase'] = 'lobby';
  private startsAt = 0;
  private startedAt = 0;
  private endsAt = 0;
  private teams = new Map<number, TeamQuest>();
  private actions = new Map<string, number>();
  private ranking: number[] = [];

  constructor(io: Server, code: string, teamCount: number, hostId: string, readonly durationMs: number, private onFinish: (room: QuestRoom) => Promise<void>) {
    super(io, code, 'quest', 'teams', teamCount, hostId);
  }

  get phase() { return this._phase; }

  // ——— State ———

  private teamPublic(t: TeamQuest): QuestTeamPublic {
    return { team: t.team, at: t.at, solved: t.solved, finishMs: t.finishMs, hints: t.hints, egg: t.egg };
  }

  state(): QuestState {
    const base = { ...this.base(), game: 'quest' as const, durationMs: this.durationMs, teams: [...this.teams.values()].map((t) => this.teamPublic(t)) };
    switch (this._phase) {
      case 'lobby': return { ...base, phase: 'lobby' };
      case 'countdown': return { ...base, phase: 'countdown', startsAt: this.startsAt };
      case 'playing': return { ...base, phase: 'playing', startedAt: this.startedAt, endsAt: this.endsAt };
      default: return { ...base, phase: 'final', pointsAwarded: this.awarded, ranking: this.ranking };
    }
  }

  private view(t: TeamQuest): QuestView {
    switch (t.at) {
      case 'gate': return { kind: 'memory', cards: t.memory.cards.map((face, i) => ({ face: t.memory.matched[i] || t.memory.up.includes(i) ? face : null, matched: t.memory.matched[i] })) };
      case 'fork1': return { kind: 'fork', options: [
        { node: 'ember', title: 'Ember Archive', blurb: 'A scroll in a secret code and a brass decoder wheel. Turn the wheel to your Frost Number and read the hidden message.', needs: 'Frost Number', difficulty: 'Clever · quicker' },
        { node: 'glacier', title: 'Glacier Pipes', blurb: 'Frozen pipes block the meltwater. Turn them until the water flows from left to right. The letters it lights up spell the word.', needs: null, difficulty: 'Tricky · no key needed' },
      ] };
      case 'ember': return { kind: 'cipher', cipher: this.cipherText(t), offset: t.cipherOffset };
      case 'glacier': return { kind: 'pipes', size: t.pipes.size, startRow: t.pipes.startRow, connected: t.pipes.connected, tiles: t.pipes.open.map((open, i) => ({ open, letter: t.pipes.letters[i], lit: t.pipes.lit[i] })) };
      case 'lantern': return { kind: 'lights', letters: t.lights.letters, on: t.lights.on };
      case 'fork2': return { kind: 'fork', options: [
        { node: 'bells', title: 'Bell Tower', blurb: 'Four great bells hang in the tower. Ring them in the order of your Bell Song.', needs: 'Bell Song', difficulty: 'Musical · quicker' },
        { node: 'riddles', title: 'Riddle Sleigh', blurb: 'The sleigh won’t move until you answer three riddles. Split them up across the team!', needs: null, difficulty: 'Wordy · no key needed' },
      ] };
      case 'bells': return { kind: 'bells', progress: t.bellProgress, length: t.song.length, ring: t.ring };
      case 'riddles': return { kind: 'riddles', riddles: t.riddleSet.map((r, i) => ({ q: r.q, solved: t.riddlesSolved[i], answer: t.riddlesSolved[i] ? r.a[0] : null })) };
      case 'vault': return { kind: 'vault', rings: t.rings, lockedUntil: t.vaultLockedUntil, clues: ['Frost Number × 3, last digit', 'Last letter of the Lantern Word', 'The bell that rings twice'] };
      default: return { kind: 'done' };
    }
  }

  private board(t: TeamQuest): QuestBoard {
    return { team: t.team, node: t.at, keys: t.keys, view: this.view(t), hint: t.at !== 'done' && t.hintFor === t.at ? HINTS[t.at] : null, solvedCount: t.solvedCount, log: t.log };
  }

  private emitBoard(t: TeamQuest) {
    this.lastActivity = Date.now();
    const board = this.board(t);
    for (const p of this.players.values()) if (p.team === t.team) this.toPlayer(p.id, 'quest:board', board);
  }

  broadcast() {
    super.broadcast();
    if (this._phase === 'playing' || this._phase === 'final') for (const t of this.teams.values()) this.emitBoard(t);
  }

  // ——— Setup ———

  private makeTeam(team: number): TeamQuest {
    const frost = 2 + rand(8);
    const word = WORDS[rand(WORDS.length)];
    // Bell Song: all four bells once, plus one of them a second time (the vault asks which).
    const order = shuffle([0, 1, 2, 3]);
    const twice = order[rand(4)];
    const song = [...order];
    let at = rand(5);
    while (song[at - 1] === twice || song[at] === twice) at = rand(5); // never back-to-back
    song.splice(at, 0, twice);
    const symbols = shuffle(SYMBOLS).slice(0, 8);
    return {
      team, at: 'gate', solved: [], keys: {}, frost, word, song,
      riddleSet: shuffle(RIDDLES).slice(0, 3),
      memory: { cards: shuffle([...symbols, ...symbols]), up: [], matched: Array(16).fill(false), busy: false },
      cipherOffset: 0,
      pipes: makePipes(word),
      lights: makeLights(word),
      bellProgress: 0, ring: null, riddlesSolved: [false, false, false],
      rings: [rand(10), rand(26), rand(4)], vaultLockedUntil: 0,
      hintFor: null, hints: 0, egg: false, finishMs: null, solvedCount: 0, log: [],
      botNextAt: 0,
    };
  }

  start() {
    if (this._phase !== 'lobby') throw new HttpError(409, 'STARTED', 'The quest has already started.');
    this.balanceTeams();
    const used = [...new Set([...this.players.values()].map((p) => p.team).filter((t): t is number => t !== null))].sort();
    if (!used.length) throw new HttpError(400, 'NEED_PLAYERS', 'Someone needs to join a team first.');
    this.teams.clear();
    this.actions.clear();
    this.ranking = [];
    for (const t of used) this.teams.set(t, this.makeTeam(t));
    for (const p of this.players.values()) p.score = 0;
    this._phase = 'countdown';
    this.startsAt = Date.now() + COUNTDOWN_MS;
    this.broadcast();
    this.after(COUNTDOWN_MS, () => {
      this._phase = 'playing';
      this.startedAt = Date.now();
      this.endsAt = this.startedAt + this.durationMs;
      for (const t of this.teams.values()) t.botNextAt = this.startedAt + 45_000 + rand(40_000);
      this.broadcast();
      this.every(1_000, () => this.botTick());
      this.after(this.durationMs, () => this.finish());
    });
  }

  /** The host's "skip": start now during the countdown, or end the quest early. */
  skip() {
    if (this._phase === 'playing') this.finish();
  }

  /** A player who joins mid-quest lands on a team that is already playing. */
  protected onPlayerAdded(p: { team: number | null }) {
    if (this._phase === 'lobby' || this._phase === 'final' || !this.teams.size) return;
    const counts = [...this.teams.keys()].map((t) => ({ t, n: [...this.players.values()].filter((x) => x.team === t).length }));
    p.team = counts.sort((a, b) => a.n - b.n)[0].t;
  }

  // ——— Bot-only teams move on by themselves, so one person can race against them ———

  private botTick() {
    if (this._phase !== 'playing') return;
    const now = Date.now();
    for (const t of this.teams.values()) {
      if (t.at === 'done' || now < t.botNextAt) continue;
      const members = [...this.players.values()].filter((p) => p.team === t.team);
      if (!members.length || members.some((p) => !p.bot)) continue;
      t.botNextAt = now + 45_000 + rand(50_000);
      if (t.at === 'fork1') this.go(t, Math.random() < 0.5 ? 'ember' : 'glacier', 'The bots chose');
      else if (t.at === 'fork2') this.go(t, Math.random() < 0.5 ? 'bells' : 'riddles', 'The bots chose');
      else this.solve(t, members[0].name);
    }
  }

  // ——— Progress ———

  private teamOf(userId: string) {
    if (this._phase !== 'playing') throw new HttpError(409, 'NOT_PLAYING', 'The quest isn’t running right now.');
    const p = this.players.get(userId);
    const t = p?.team != null ? this.teams.get(p.team) : undefined;
    if (!p || !t) throw new HttpError(403, 'NO_TEAM', 'You’re not on a questing team.');
    this.actions.set(userId, (this.actions.get(userId) ?? 0) + 1);
    return { p, t };
  }

  private say(t: TeamQuest, line: string) {
    t.log = [...t.log.slice(-4), line];
  }

  private go(t: TeamQuest, node: QuestNode, who: string) {
    t.at = node;
    this.say(t, `${who} took the path to ${NODE_TITLES[node]}.`);
    this.emitBoard(t);
    super.broadcast();
  }

  private solve(t: TeamQuest, who: string) {
    const node = t.at as QuestNode;
    t.solved.push(node);
    t.solvedCount++;
    t.hintFor = null;
    const next: Partial<Record<QuestNode, QuestNode | 'done'>> = { gate: 'fork1', ember: 'lantern', glacier: 'lantern', lantern: 'fork2', bells: 'vault', riddles: 'vault', vault: 'done' };
    if (node === 'gate') { t.keys.frost = t.frost; this.say(t, `${who} thawed the gate! Frost Number: ${t.frost}.`); }
    else if (node === 'ember' || node === 'glacier') { t.keys.word = t.word; this.say(t, `${who} found the Lantern Word: ${t.word}.`); }
    else if (node === 'lantern') { t.keys.song = t.song; this.say(t, `${who} lit the hall. The lanterns hum the Bell Song.`); }
    else if (node === 'bells' || node === 'riddles') { t.keys.shard = true; this.say(t, `${who} won the Star Shard!`); }
    else if (node === 'vault') {
      t.finishMs = Date.now() - this.startedAt + t.hints * HINT_PENALTY_MS;
      this.say(t, `${who} opened the Aurora Vault!`);
    }
    t.at = next[node] ?? 'done';
    this.emitBoard(t);
    super.broadcast();
    if ([...this.teams.values()].every((x) => x.at === 'done')) this.after(2_500, () => this.finish());
  }

  act(userId: string, a: { type?: string; i?: number; d?: number; text?: string; node?: string; ring?: number }) {
    const { p, t } = this.teamOf(userId);
    const who = p.name.split(' ')[0];
    const type = String(a?.type ?? '');

    if (type === 'hint') {
      if (t.at === 'done' || t.hintFor === t.at) return;
      t.hintFor = t.at;
      t.hints++;
      this.say(t, `${who} asked the Oracle for a hint (+1 min).`);
      this.emitBoard(t);
      return super.broadcast();
    }
    if (type === 'egg') {
      if (t.egg) return;
      t.egg = true;
      this.say(t, `${who} found the hidden Easter egg! 🥚 +10 points each.`);
      this.emitBoard(t);
      this.io.to(this.code).emit('live:react', { emoji: '🥚', userId, name: p.name, team: t.team });
      return super.broadcast();
    }

    switch (t.at) {
      case 'gate': return this.flip(t, Number(a.i), who);
      case 'fork1':
      case 'fork2': {
        const allowed = t.at === 'fork1' ? ['ember', 'glacier'] : ['bells', 'riddles'];
        if (type !== 'choose' || !allowed.includes(String(a.node))) throw new HttpError(400, 'BAD_PATH', 'Pick one of the two paths.');
        return this.go(t, a.node as QuestNode, who);
      }
      case 'ember':
        if (type === 'turn') { t.cipherOffset = (t.cipherOffset + (Number(a.d) > 0 ? 1 : 25)) % 26; return this.emitBoard(t); }
        if (type === 'answer') return this.answerWord(t, a.text, who);
        break;
      case 'glacier':
        if (type === 'rotate') return this.rotate(t, Number(a.i));
        if (type === 'answer') {
          if (!t.pipes.connected) throw new HttpError(400, 'NOT_FLOWING', 'The water isn’t flowing yet. Connect the pipes first!');
          return this.answerWord(t, a.text, who);
        }
        break;
      case 'lantern':
        if (type === 'press') return this.press(t, Number(a.i), who);
        break;
      case 'bells':
        if (type === 'ring') return this.ringBell(t, Number(a.i), who);
        break;
      case 'riddles':
        if (type === 'answer') return this.answerRiddle(t, Number(a.i), a.text, who);
        break;
      case 'vault':
        if (type === 'spin') {
          const r = Number(a.ring);
          if (![0, 1, 2].includes(r)) return;
          const mod = [10, 26, 4][r];
          t.rings[r] = (t.rings[r] + (Number(a.d) > 0 ? 1 : mod - 1)) % mod;
          return this.emitBoard(t);
        }
        if (type === 'open') return this.openVault(t, who);
        break;
    }
    throw new HttpError(400, 'BAD_MOVE', 'That doesn’t work here.');
  }

  // ——— Puzzles ———

  private flip(t: TeamQuest, i: number, who: string) {
    const m = t.memory;
    if (!(i >= 0 && i < 16) || m.busy || m.matched[i] || m.up.includes(i)) return;
    m.up.push(i);
    if (m.up.length === 2) {
      const [a, b] = m.up;
      if (m.cards[a] === m.cards[b]) {
        m.matched[a] = m.matched[b] = true;
        m.up = [];
        if (m.matched.every(Boolean)) return this.solve(t, who);
        this.say(t, `${who} matched ${m.cards[a]} ${m.cards[b]}`);
      } else {
        m.busy = true;
        this.after(MEMORY_FLIPBACK_MS, () => { m.up = []; m.busy = false; this.emitBoard(t); });
      }
    }
    this.emitBoard(t);
  }

  private cipherText(t: TeamQuest) {
    const plain = `THE LANTERN WORD IS ${t.word}`;
    return plain.replace(/[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 65 + t.frost) % 26) + 65));
  }

  private answerWord(t: TeamQuest, text: unknown, who: string) {
    if (norm(text) === t.word) return this.solve(t, who);
    this.say(t, `${who} tried “${String(text ?? '').slice(0, 20)}”. The lock stays shut.`);
    this.emitBoard(t);
    throw new HttpError(400, 'WRONG', 'Not quite. Try again!');
  }

  private rotate(t: TeamQuest, i: number) {
    const pp = t.pipes;
    if (!(i >= 0 && i < pp.open.length)) return;
    pp.open[i] = rotCW(pp.open[i]);
    tracePipes(pp);
    this.emitBoard(t);
  }

  private press(t: TeamQuest, i: number, who: string) {
    const L = t.lights;
    if (!(i >= 0 && i < 16)) return;
    for (const j of crossOf(i)) L.on[j] = !L.on[j];
    if (L.on.every((v, j) => v === L.target[j])) return this.solve(t, who);
    this.emitBoard(t);
  }

  private ringBell(t: TeamQuest, bell: number, who: string) {
    if (!(bell >= 0 && bell < QUEST_BELLS.length)) return;
    const ok = t.song[t.bellProgress] === bell;
    t.ring = { bell, n: (t.ring?.n ?? 0) + 1, ok };
    if (ok) {
      t.bellProgress++;
      if (t.bellProgress >= t.song.length) return this.solve(t, who);
    } else {
      if (t.bellProgress > 0) this.say(t, `${who} rang the wrong bell. The song starts over.`);
      t.bellProgress = 0;
    }
    this.emitBoard(t);
  }

  private answerRiddle(t: TeamQuest, i: number, text: unknown, who: string) {
    const r = t.riddleSet[i];
    if (!r || t.riddlesSolved[i]) return;
    if (!r.a.includes(norm(text))) {
      this.say(t, `${who} guessed “${String(text ?? '').slice(0, 20)}”. The sleigh doesn’t budge.`);
      this.emitBoard(t);
      throw new HttpError(400, 'WRONG', 'The sleigh doesn’t budge. Try another answer!');
    }
    t.riddlesSolved[i] = true;
    if (t.riddlesSolved.every(Boolean)) return this.solve(t, who);
    this.say(t, `${who} solved a riddle: ${r.a[0]}.`);
    this.emitBoard(t);
  }

  private openVault(t: TeamQuest, who: string) {
    const now = Date.now();
    if (now < t.vaultLockedUntil) throw new HttpError(429, 'LOCKED', 'The vault is still resetting. Wait a moment.');
    const want: [number, number, number] = [(t.frost * 3) % 10, t.word.charCodeAt(t.word.length - 1) - 65, t.song.find((b, i) => t.song.indexOf(b) !== i)!];
    if (t.rings.every((v, i) => v === want[i])) return this.solve(t, who);
    t.vaultLockedUntil = now + VAULT_LOCK_MS;
    this.say(t, `${who} pulled the handle. Wrong combination. The vault locks for 15 s.`);
    this.emitBoard(t);
    throw new HttpError(400, 'WRONG', 'Wrong combination. The vault locks for 15 seconds.');
  }

  // ——— End ———

  private finish() {
    if (this._phase !== 'playing') return;
    this.clearTimers();
    const list = [...this.teams.values()];
    list.sort((a, b) => {
      if (a.finishMs != null && b.finishMs != null) return a.finishMs - b.finishMs;
      if (a.finishMs != null) return -1;
      if (b.finishMs != null) return 1;
      return b.solved.length - a.solved.length || a.hints - b.hints;
    });
    this.ranking = list.map((t) => t.team);
    for (const p of this.players.values()) p.score = this.actions.get(p.id) ?? 0;
    this._phase = 'final';
    this.broadcast();
    this.onFinish(this).then(() => this.broadcast()).catch(() => {});
  }

  reset() {
    this.clearTimers();
    this._phase = 'lobby';
    this.awarded = false;
    this.teams.clear();
    this.ranking = [];
    for (const p of this.players.values()) p.score = 0;
    this.broadcast();
  }

  /** First team to open the vault: 60. Other teams that open it: 35. Everyone else who took part: 15. Easter egg: +10. */
  rewards(): Map<string, number> {
    const out = new Map<string, number>();
    for (const p of this.players.values()) {
      if (p.bot || p.team === null) continue;
      const t = this.teams.get(p.team);
      if (!t || (!(this.actions.get(p.id)) && !p.connected)) continue;
      const base = t.finishMs != null ? (this.ranking[0] === t.team ? 60 : 35) : 15;
      out.set(p.id, base + (t.egg ? 10 : 0));
    }
    return out;
  }
}

// ——— Board generators ———

function crossOf(i: number) {
  const r = Math.floor(i / 4), c = i % 4;
  return [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([y, x]) => y >= 0 && y < 4 && x >= 0 && x < 4).map(([y, x]) => y * 4 + x);
}

/** 4×4 lanterns. Target = the cells holding the Lantern Word’s letters. Scrambled by real presses, so it is always solvable. */
function makeLights(word: string): Lights {
  const cells = shuffle([...Array(16).keys()]);
  const letters: string[] = Array(16).fill('');
  const target = Array(16).fill(false);
  [...word].forEach((ch, k) => { letters[cells[k]] = ch; target[cells[k]] = true; });
  const decoys = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].filter((c) => !word.includes(c));
  for (let i = 0; i < 16; i++) if (!letters[i]) letters[i] = decoys[rand(decoys.length)];
  let on = [...target];
  let scramble: number[] = [];
  do {
    on = [...target];
    scramble = Array.from({ length: 4 }, () => rand(16));
    for (const k of scramble) for (const j of crossOf(k)) on[j] = !on[j];
  } while (on.every((v, i) => v === target[i]));
  return { letters, on, target, scramble };
}

/** 5×5 pipes. A random winding route from the left edge to the right edge carries the word’s letters; every tile is then twisted. */
function makePipes(word: string): Pipes {
  const size = 5;
  for (;;) {
    const startRow = rand(size);
    const path: number[] = [];
    const seen = new Set<number>();
    const walk = (r: number, c: number): boolean => {
      const i = r * size + c;
      path.push(i); seen.add(i);
      if (c === size - 1 && path.length >= word.length + 3) return true;
      for (const d of shuffle(DIRS)) {
        const nr = r + d.dr, nc = c + d.dc;
        if (nr < 0 || nc < 0 || nr >= size || nc >= size || seen.has(nr * size + nc)) continue;
        if (path.length > 14) break;
        if (walk(nr, nc)) return true;
      }
      path.pop(); seen.delete(i);
      return false;
    };
    if (!walk(startRow, 0)) continue;

    const open = Array<number>(size * size).fill(0);
    path.forEach((i, k) => {
      const r = Math.floor(i / size), c = i % size;
      const link = (j: number | undefined, edge: number) => {
        if (j === undefined) return edge;
        const jr = Math.floor(j / size), jc = j % size;
        return DIRS.find((d) => r + d.dr === jr && c + d.dc === jc)!.bit;
      };
      open[i] = link(path[k - 1], 8) | link(path[k + 1], 2);
    });
    const shapes = [5, 10, 3, 6, 12, 9]; // straights and corners
    for (let i = 0; i < open.length; i++) if (!open[i]) open[i] = shapes[rand(shapes.length)];

    // Letters on evenly spaced route tiles, in flow order.
    const letters: (string | null)[] = Array(size * size).fill(null);
    [...word].forEach((ch, k) => { letters[path[Math.floor(((k + 0.5) * path.length) / word.length)]] = ch; });

    const solution = [...open];
    for (let i = 0; i < open.length; i++) for (let n = rand(4); n > 0; n--) open[i] = rotCW(open[i]);
    const pp: Pipes = { size, startRow, open, letters, lit: Array(size * size).fill(false), connected: false, solution };
    tracePipes(pp);
    if (!pp.connected) return pp;
  }
}

/** Follows the water from the left edge. Solved when it leaves on the right edge having lit every letter. */
function tracePipes(pp: Pipes) {
  const { size } = pp;
  pp.lit = Array(size * size).fill(false);
  let r = pp.startRow, c = 0, from = 8; // entering from the west
  let out = false;
  for (let guard = 0; guard < size * size + 1; guard++) {
    if (r < 0 || c < 0 || r >= size || c >= size) { out = c >= size; break; }
    const i = r * size + c;
    if (pp.lit[i] || !(pp.open[i] & from)) break;
    pp.lit[i] = true;
    const exit = DIRS.find((d) => d.bit !== from && pp.open[i] & d.bit);
    if (!exit) break;
    r += exit.dr; c += exit.dc; from = exit.opp;
  }
  pp.connected = out && pp.letters.every((l, i) => !l || pp.lit[i]);
}
