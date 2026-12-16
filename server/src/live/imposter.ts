import type { Server } from 'socket.io';
import type { ImposterClue, ImposterPhase, ImposterRoundResult, ImposterSecret, ImposterState } from '@loons-santa/shared';
import { Room, type PlayerState } from './room.js';
import { HttpError } from '../middleware/error.js';

/*
 * Imposter Elf: every elf gets the same secret word, the imposter only gets the category.
 * Everyone gives one clue, the table discusses and votes. A caught imposter can still
 * steal the round by guessing the word.
 */

const MS = { role: 6_000, clues: 45_000, discuss: 30_000, vote: 30_000, result: 8_000, guess: 25_000, guessReveal: 5_000, roundEnd: 9_000 };
const MIN_PLAYERS = 3;

interface Card { word: string; clues: string[] }
interface Category { name: string; bluff: string[]; cards: Card[] }

const c = (word: string, ...clues: string[]): Card => ({ word, clues });
const BANK: Category[] = [
  { name: 'Christmas Food', bluff: ['tasty', 'festive', 'table', 'yummy', 'share', 'dinner'], cards: [
    c('Gingerbread', 'oven', 'house', 'spicy', 'biscuit'), c('Mince Pie', 'pastry', 'crumbly', 'fruity', 'warm'), c('Candy Cane', 'stripes', 'peppermint', 'hook', 'sticky'),
    c('Hot Chocolate', 'mug', 'marshmallow', 'cosy', 'cocoa'), c('Roast Turkey', 'gravy', 'carving', 'stuffing', 'leftovers'), c('Eggnog', 'creamy', 'nutmeg', 'drink', 'yellow'), c('Christmas Pudding', 'flaming', 'brandy', 'raisins', 'dessert'),
  ] },
  { name: 'Decorations', bluff: ['pretty', 'hang', 'colourful', 'shiny', 'tree', 'living room'], cards: [
    c('Tinsel', 'sparkly', 'silver', 'garland', 'messy'), c('Bauble', 'round', 'glass', 'fragile', 'branch'), c('Wreath', 'door', 'circle', 'holly', 'evergreen'),
    c('Fairy Lights', 'twinkle', 'tangled', 'plug', 'glow'), c('Star Topper', 'top', 'gold', 'highest', 'shine'), c('Stocking', 'fireplace', 'sock', 'stuffed', 'name'),
  ] },
  { name: 'Winter Things', bluff: ['cold', 'outside', 'white', 'season', 'brrr', 'weather'], cards: [
    c('Snowman', 'carrot', 'buttons', 'melts', 'scarf'), c('Igloo', 'dome', 'blocks', 'shelter', 'icy'), c('Sledge', 'hill', 'slide', 'wooden', 'speed'),
    c('Snowball', 'throw', 'fight', 'round', 'packed'), c('Icicle', 'drip', 'pointy', 'roof', 'frozen'), c('Mittens', 'hands', 'wool', 'pair', 'thumb'),
  ] },
  { name: 'Santa’s World', bluff: ['magic', 'north', 'christmas eve', 'busy', 'famous', 'night'], cards: [
    c('Reindeer', 'antlers', 'hooves', 'pulling', 'nose'), c('Sleigh', 'bells', 'ride', 'flying', 'runners'), c('Chimney', 'soot', 'roof', 'smoke', 'climb'),
    c('North Pole', 'compass', 'top', 'freezing', 'workshop'), c('Elf', 'pointy', 'helper', 'tiny', 'toys'), c('Naughty List', 'coal', 'checked', 'twice', 'behave'),
  ] },
  { name: 'Office Party', bluff: ['colleagues', 'fun', 'evening', 'awkward', 'team', 'celebrate'], cards: [
    c('Secret Santa', 'random', 'budget', 'anonymous', 'draw'), c('Karaoke', 'microphone', 'singing', 'lyrics', 'stage'), c('Ugly Sweater', 'knitted', 'tacky', 'jumper', 'itchy'),
    c('Mistletoe', 'kiss', 'doorway', 'berries', 'above'), c('Raffle', 'ticket', 'prize', 'lucky', 'number'), c('Photo Booth', 'props', 'pose', 'flash', 'silly'),
  ] },
  { name: 'Developer Life', bluff: ['laptop', 'code', 'work', 'screen', 'team', 'sprint'], cards: [
    c('Bug', 'crash', 'fix', 'ticket', 'feature'), c('Deploy', 'release', 'pipeline', 'friday', 'production'), c('Coffee', 'caffeine', 'beans', 'morning', 'fuel'),
    c('Standup', 'daily', 'blockers', 'quick', 'yesterday'), c('Merge Conflict', 'git', 'branches', 'clash', 'resolve'), c('Keyboard', 'typing', 'clacky', 'keys', 'mechanical'),
  ] },
  { name: 'Gifts', bluff: ['wrapped', 'surprise', 'present', 'ribbon', 'thoughtful', 'unwrap'], cards: [
    c('Socks', 'feet', 'pairs', 'woolly', 'drawer'), c('Jigsaw Puzzle', 'pieces', 'corners', 'patience', 'table'), c('Board Game', 'dice', 'rules', 'family', 'argument'),
    c('Teddy Bear', 'cuddly', 'stuffed', 'hug', 'button eyes'), c('Headphones', 'music', 'ears', 'wireless', 'noise'), c('Scented Candle', 'smell', 'wax', 'flame', 'relaxing'),
  ] },
];

const rand = (n: number) => Math.floor(Math.random() * n);
const shuffle = <T,>(xs: T[]) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

function closeEnough(guess: string, word: string) {
  const g = norm(guess), w = norm(word);
  if (!g) return false;
  if (g === w || g === `${w}S` || `${g}S` === w) return true;
  if (w.length < 6) return false;
  // one typo allowed on longer words
  const dp = Array.from({ length: g.length + 1 }, (_, i) => [i, ...Array(w.length).fill(0)]);
  for (let j = 1; j <= w.length; j++) dp[0][j] = j;
  for (let i = 1; i <= g.length; i++) for (let j = 1; j <= w.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (g[i - 1] === w[j - 1] ? 0 : 1));
  return dp[g.length][w.length] <= 1;
}

export class ImposterRoom extends Room {
  private _phase: ImposterPhase = 'lobby';
  private round = 0;
  private endsAt: number | null = null;
  private category: Category | null = null;
  private card: Card | null = null;
  private imposters: string[] = [];
  private roundPlayers: string[] = [];
  private clues = new Map<string, string>();
  private votes = new Map<string, string>();
  private clueOrder: string[] = [];
  private result: ImposterRoundResult | null = null;
  private history: ImposterState['history'] = [];
  private usedWords = new Set<string>();
  private cluesGiven = new Map<string, number>();

  constructor(io: Server, code: string, hostId: string, readonly totalRounds: number, readonly imposterCount: number, private onFinish: (room: ImposterRoom) => Promise<void>) {
    super(io, code, 'imposter', 'solo', 0, hostId);
  }

  get phase() { return this._phase; }

  state(): ImposterState {
    const showClues = !['lobby', 'role', 'clues'].includes(this._phase);
    return {
      ...this.base(), game: 'imposter', phase: this._phase, round: this.round, totalRounds: this.totalRounds, imposterCount: this.imposters.length || this.imposterCount,
      category: this.category?.name ?? null, endsAt: this.endsAt, roundPlayers: this.roundPlayers,
      submitted: [...this.clues.keys()], voted: [...this.votes.keys()],
      clues: showClues ? this.clueOrder.filter((id) => this.clues.has(id)).map((id): ImposterClue => ({ playerId: id, clue: this.clues.get(id)! })) : [],
      result: this.result, history: this.history, pointsAwarded: this.awarded,
    };
  }

  private secretFor(p: PlayerState): ImposterSecret {
    const inRound = this.roundPlayers.includes(p.id);
    const isImp = this.imposters.includes(p.id);
    return {
      round: this.round,
      role: !inRound ? 'spectator' : isImp ? 'imposter' : 'elf',
      word: inRound && !isImp ? this.card?.word ?? null : null,
      category: this.category?.name ?? '',
      myClue: this.clues.get(p.id) ?? null,
      myVote: this.votes.get(p.id) ?? null,
      fellowImposters: isImp ? this.imposters.filter((x) => x !== p.id) : [],
    };
  }

  broadcast() {
    super.broadcast();
    if (this._phase === 'lobby') return;
    for (const p of this.players.values()) if (!p.bot) this.toPlayer(p.id, 'imposter:secret', this.secretFor(p));
  }

  // ——— Flow ———

  start() {
    if (this._phase !== 'lobby') throw new HttpError(409, 'STARTED', 'The game has already started.');
    const n = [...this.players.values()].filter((p) => p.connected).length;
    if (n < MIN_PLAYERS) throw new HttpError(400, 'NEED_PLAYERS', `Imposter Elf needs at least ${MIN_PLAYERS} players. Add practice bots to try it!`);
    this.round = 0;
    this.history = [];
    this.usedWords.clear();
    this.cluesGiven.clear();
    for (const p of this.players.values()) p.score = 0;
    this.nextRound();
  }

  private go(phase: ImposterPhase, ms: number | null, then?: () => void) {
    this.clearTimers();
    this._phase = phase;
    this.endsAt = ms ? Date.now() + ms : null;
    this.broadcast();
    if (ms && then) this.after(ms, then);
  }

  private nextRound() {
    this.round++;
    this.roundPlayers = [...this.players.values()].filter((p) => p.connected).map((p) => p.id);
    // pick a fresh word
    let cat: Category, card: Card;
    let guard = 0;
    do { cat = BANK[rand(BANK.length)]; card = cat.cards[rand(cat.cards.length)]; } while (this.usedWords.has(card.word) && guard++ < 50);
    this.usedWords.add(card.word);
    this.category = cat; this.card = card;
    const count = this.imposterCount >= 2 && this.roundPlayers.length >= 6 ? 2 : 1;
    this.imposters = shuffle(this.roundPlayers).slice(0, count);
    this.clues.clear(); this.votes.clear(); this.result = null;
    this.clueOrder = shuffle(this.roundPlayers);
    this.go('role', MS.role, () => this.startClues());
  }

  private startClues() {
    this.go('clues', MS.clues, () => this.startDiscuss());
    this.scheduleBots('clue');
  }

  private startDiscuss() {
    this.go('discuss', Math.min(MS.discuss, 8_000 + this.clues.size * 2_500), () => this.startVote());
  }

  private startVote() {
    this.go('vote', MS.vote, () => this.tally());
    this.scheduleBots('vote');
  }

  private tally() {
    const counts = new Map<string, number>();
    for (const t of this.votes.values()) counts.set(t, (counts.get(t) ?? 0) + 1);
    const top = Math.max(0, ...counts.values());
    const leaders = [...counts.entries()].filter(([, n]) => n === top).map(([id]) => id);
    const accused = top > 0 && leaders.length === 1 ? leaders[0] : null;
    const caught = !!accused && this.imposters.includes(accused);
    this.result = {
      round: this.round, word: this.card!.word, category: this.category!.name, imposters: this.imposters, accused,
      votes: Object.fromEntries(this.votes), caught, guess: null, guessCorrect: false, winner: caught ? null : 'imposter', gained: {},
    };
    this.go('result', MS.result, () => {
      if (caught) {
        this.go('guess', MS.guess, () => this.finishRound());
        this.scheduleBots('guess');
      } else this.finishRound();
    });
  }

  private finishRound() {
    const r = this.result!;
    if (r.winner === null) r.winner = r.guessCorrect ? 'imposter' : 'elves';
    const gained: Record<string, number> = {};
    for (const id of this.roundPlayers) {
      let pts = 0;
      if (this.imposters.includes(id)) {
        if (!r.caught) pts += 200;
        else if (r.guessCorrect) pts += 150;
      } else {
        const v = this.votes.get(id);
        if (v && this.imposters.includes(v)) pts += 100;
        if (r.winner === 'elves') pts += 50;
      }
      gained[id] = pts;
      const p = this.players.get(id);
      if (p) p.score += pts;
    }
    r.gained = gained;
    this.history.push({ round: this.round, word: r.word, winner: r.winner, imposters: r.imposters });
    if (r.caught) {
      // show the guess result for a moment first
      this._phase = 'guess';
      this.endsAt = Date.now() + MS.guessReveal;
      this.broadcast();
      this.clearTimers();
      this.after(MS.guessReveal, () => this.toRoundEnd());
    } else this.toRoundEnd();
  }

  private toRoundEnd() {
    this.go('roundEnd', MS.roundEnd, () => (this.round >= this.totalRounds ? this.finish() : this.nextRound()));
  }

  private finish() {
    this.clearTimers();
    this._phase = 'final';
    this.endsAt = null;
    this.broadcast();
    this.onFinish(this).then(() => this.broadcast()).catch(() => {});
  }

  /** Host: move on now. */
  skip() {
    const t = this.endsAt;
    if (!t) return;
    switch (this._phase) {
      case 'role': return this.startClues();
      case 'clues': return this.startDiscuss();
      case 'discuss': return this.startVote();
      case 'vote': return this.tally();
      case 'result': this.clearTimers(); if (this.result?.caught) { this.go('guess', MS.guess, () => this.finishRound()); this.scheduleBots('guess'); } else this.finishRound(); return;
      case 'guess': if (this.result?.winner === null) this.finishRound(); else this.toRoundEnd(); return;
      case 'roundEnd': return this.round >= this.totalRounds ? this.finish() : this.nextRound();
    }
  }

  reset() {
    this.clearTimers();
    this._phase = 'lobby';
    this.awarded = false;
    this.round = 0;
    this.endsAt = null;
    this.result = null;
    this.history = [];
    this.roundPlayers = [];
    this.imposters = [];
    this.clues.clear(); this.votes.clear();
    for (const p of this.players.values()) p.score = 0;
    this.broadcast();
  }

  // ——— Player actions ———

  private activeIds() { return this.roundPlayers.filter((id) => this.players.get(id)?.connected); }

  clue(userId: string, text: unknown) {
    if (this._phase !== 'clues') throw new HttpError(409, 'NOT_NOW', 'Clues are closed.');
    if (!this.roundPlayers.includes(userId)) throw new HttpError(403, 'WATCHING', 'You joined mid-round: you’re watching this one.');
    const clue = String(text ?? '').trim().replace(/\s+/g, ' ').slice(0, 24);
    if (!/[a-z]/i.test(clue)) throw new HttpError(400, 'EMPTY', 'Type a clue first.');
    if (clue.split(' ').length > 2) throw new HttpError(400, 'TOO_LONG', 'Keep it to one or two words!');
    const w = norm(this.card!.word);
    const n = norm(clue);
    const parts = this.card!.word.split(/\s+/).map(norm).filter((x) => x.length >= 3);
    // Only elves are checked: rejecting an imposter's clue would tell them the word.
    if (!this.imposters.includes(userId) && (n.includes(w) || parts.some((x) => n.includes(x)) || (n.length >= 4 && w.includes(n))))
      throw new HttpError(400, 'GIVEAWAY', 'That gives the word away! Try a sneakier clue.');
    if (!this.clues.has(userId)) this.cluesGiven.set(userId, (this.cluesGiven.get(userId) ?? 0) + 1);
    this.clues.set(userId, clue);
    this.broadcast();
    if (this.activeIds().every((id) => this.clues.has(id))) this.after(1_200, () => this._phase === 'clues' && this.startDiscuss());
  }

  vote(userId: string, target: unknown) {
    if (this._phase !== 'vote') throw new HttpError(409, 'NOT_NOW', 'Voting is closed.');
    if (!this.roundPlayers.includes(userId)) throw new HttpError(403, 'WATCHING', 'You’re watching this round.');
    const t = String(target ?? '');
    if (t === userId) throw new HttpError(400, 'SELF', 'You can’t vote for yourself!');
    if (!this.roundPlayers.includes(t)) throw new HttpError(400, 'BAD_TARGET', 'Pick someone at the table.');
    this.votes.set(userId, t);
    this.broadcast();
    if (this.activeIds().every((id) => this.votes.has(id))) this.after(1_000, () => this._phase === 'vote' && this.tally());
  }

  guess(userId: string, text: unknown) {
    if (this._phase !== 'guess' || !this.result || this.result.winner !== null) throw new HttpError(409, 'NOT_NOW', 'No guessing right now.');
    if (userId !== this.result.accused) throw new HttpError(403, 'NOT_YOU', 'Only the caught imposter can guess.');
    const g = String(text ?? '').trim().slice(0, 30);
    if (!g) throw new HttpError(400, 'EMPTY', 'Type your guess.');
    this.result.guess = g;
    this.result.guessCorrect = closeEnough(g, this.card!.word);
    this.finishRound();
  }

  // ——— Practice bots ———

  private scheduleBots(kind: 'clue' | 'vote' | 'guess') {
    const bots = this.bots.filter((b) => this.roundPlayers.includes(b.id));
    const used = new Set<string>();
    for (const b of bots) {
      if (kind === 'guess' && b.id !== this.result?.accused) continue;
      this.after(kind === 'guess' ? 6_000 : 4_000 + rand(kind === 'clue' ? 18_000 : 12_000), () => {
        const imp = this.imposters.includes(b.id);
        if (kind === 'clue' && this._phase === 'clues') {
          const pool = (imp ? this.category!.bluff : this.card!.clues).filter((x) => !used.has(x));
          const pick = pool[rand(pool.length)] ?? (imp ? 'festive' : 'christmas');
          used.add(pick);
          this.clues.set(b.id, pick);
          this.broadcast();
          if (this.activeIds().every((id) => this.clues.has(id))) this.after(1_200, () => this._phase === 'clues' && this.startDiscuss());
        } else if (kind === 'vote' && this._phase === 'vote') {
          const others = this.roundPlayers.filter((id) => id !== b.id);
          const sus = this.imposters.filter((id) => id !== b.id);
          const t = !imp && sus.length && Math.random() < 0.45 ? sus[rand(sus.length)] : others[rand(others.length)];
          this.votes.set(b.id, t);
          this.broadcast();
          if (this.activeIds().every((id) => this.votes.has(id))) this.after(1_000, () => this._phase === 'vote' && this.tally());
        } else if (kind === 'guess' && this._phase === 'guess' && this.result?.winner === null) {
          const words = this.category!.cards.map((x) => x.word);
          this.result.guess = words[rand(words.length)];
          this.result.guessCorrect = closeEnough(this.result.guess, this.card!.word);
          this.finishRound();
        }
      });
    }
  }

  /** Winner 50, 2nd–3rd 30, everyone who gave a clue 15. Bots never earn points. */
  rewards(): Map<string, number> {
    const out = new Map<string, number>();
    const ranked = [...this.players.values()].sort((a, b) => b.score - a.score);
    ranked.forEach((p, i) => {
      if (p.bot || !(this.cluesGiven.get(p.id) ?? 0)) return;
      out.set(p.id, i === 0 && p.score > 0 ? 50 : i < 3 && p.score > 0 ? 30 : 15);
    });
    return out;
  }
}
