import type { Server } from 'socket.io';
import type { LiveMode, TriviaQuestionPublic, TriviaResult, TriviaState } from '@loons-santa/shared';
import { Room, type PlayerState } from './room.js';
import { pickLiveQuestions } from './liveBank.js';
import { HttpError } from '../middleware/error.js';

const QUESTION_MS = 20_000;
const REVEAL_MS = 5_000;
const LEADERBOARD_MS = 6_000;

type Phase = TriviaState['phase'];

/**
 * Live quiz: everyone answers the same question at once; fast + correct scores most,
 * streaks add a bonus. Team mode scores teams by their members' average.
 */
export class TriviaRoom extends Room {
  private _phase: Phase = 'lobby';
  private questions: ReturnType<typeof pickLiveQuestions> = [];
  private qi = -1;
  private qStartedAt = 0;
  private endsAt = 0;
  private answers = new Map<string, { index: number; at: number }>();
  private streaks = new Map<string, number>();
  private lastCounts: number[] = [];
  /** Players who answered at least one question (only they earn points). */
  private participated = new Set<string>();

  constructor(io: Server, code: string, mode: LiveMode, teamCount: number, hostId: string, private questionCount: number, private onFinish: (room: TriviaRoom) => Promise<void>) {
    super(io, code, 'trivia', mode, teamCount, hostId);
  }

  get phase() { return this._phase; }

  private publicQuestion(): TriviaQuestionPublic {
    const q = this.questions[this.qi];
    return { index: this.qi, total: this.questions.length, question: q.q, options: q.options, endsAt: this.endsAt, durationMs: QUESTION_MS };
  }

  state(): TriviaState {
    const base = { ...this.base(), game: 'trivia' as const };
    switch (this._phase) {
      case 'lobby':
        return { ...base, phase: 'lobby' };
      case 'question': {
        const teamAnswered: Record<number, number> = {};
        if (this.mode === 'teams') for (const id of this.answers.keys()) { const t = this.players.get(id)?.team; if (t != null) teamAnswered[t] = (teamAnswered[t] ?? 0) + 1; }
        return { ...base, phase: 'question', question: this.publicQuestion(), answered: this.answers.size, teamAnswered };
      }
      case 'reveal':
        return { ...base, phase: 'reveal', question: this.publicQuestion(), correct: this.questions[this.qi].answer, counts: this.lastCounts, endsAt: this.endsAt };
      case 'leaderboard':
        return { ...base, phase: 'leaderboard', question: this.publicQuestion(), leaderboard: this.ranked(), teams: this.teamStandings(), endsAt: this.endsAt };
      default:
        return { ...base, phase: 'final', leaderboard: this.ranked(), teams: this.teamStandings(), pointsAwarded: this.awarded };
    }
  }

  ranked() {
    return [...this.players.values()].map(({ sockets: _s, ...p }) => p).sort((a, b) => b.score - a.score);
  }

  start() {
    if (this._phase !== 'lobby') throw new HttpError(409, 'STARTED', 'The game has already started.');
    if (this.mode === 'teams') {
      this.balanceTeams();
      const filled = new Set([...this.players.values()].map((p) => p.team)).size;
      if (filled < 2) throw new HttpError(400, 'NEED_TEAMS', 'Team mode needs players in at least 2 teams.');
    }
    this.questions = pickLiveQuestions(this.questionCount);
    for (const p of this.players.values()) p.score = 0;
    this.streaks.clear();
    this.participated.clear();
    this.qi = -1;
    this.nextQuestion();
  }

  /** Host can skip ahead (e.g. to move faster through reveal screens). */
  skip() {
    if (this._phase === 'question') this.closeQuestion();
    else if (this._phase === 'reveal') this.showLeaderboard();
    else if (this._phase === 'leaderboard') this.nextQuestion();
  }

  private nextQuestion() {
    this.clearTimers();
    this.qi++;
    if (this.qi >= this.questions.length) return this.finish();
    this.answers.clear();
    this._phase = 'question';
    this.qStartedAt = Date.now();
    this.endsAt = this.qStartedAt + QUESTION_MS;
    this.after(QUESTION_MS + 300, () => this.closeQuestion());
    // Practice bots answer at human-ish speed and are right about 60% of the time.
    for (const bot of this.bots) this.after(2000 + Math.random() * 12_000, () => this.botAnswer(bot.id));
    this.broadcast();
  }

  private botAnswer(botId: string) {
    if (this._phase !== 'question' || this.answers.has(botId)) return;
    const correct = this.questions[this.qi].answer;
    const index = Math.random() < 0.6 ? correct : (correct + 1 + Math.floor(Math.random() * 3)) % 4;
    this.answer(botId, index);
  }

  answer(userId: string, index: number) {
    if (this._phase !== 'question') throw new HttpError(409, 'CLOSED', 'Too late, this question has closed.');
    if (!this.players.has(userId)) throw new HttpError(403, 'NOT_IN_ROOM', 'Join the room first.');
    if (this.answers.has(userId)) throw new HttpError(409, 'ANSWERED', 'You’ve already answered.');
    if (!Number.isInteger(index) || index < 0 || index > 3) throw new HttpError(400, 'BAD_ANSWER', 'Pick one of the four answers.');
    this.answers.set(userId, { index, at: Date.now() });
    this.participated.add(userId);
    // Once every real person has answered, don't keep them waiting for bots.
    const humansDone = [...this.players.values()].filter((p) => p.connected && !p.bot).every((p) => this.answers.has(p.id));
    if (humansDone) {
      for (const b of this.bots) if (!this.answers.has(b.id)) this.botAnswer(b.id);
      if (this._phase === 'question') this.closeQuestion();
    } else this.broadcast();
  }

  private closeQuestion() {
    if (this._phase !== 'question') return;
    this.clearTimers();
    const q = this.questions[this.qi];
    this.lastCounts = [0, 0, 0, 0];
    for (const a of this.answers.values()) this.lastCounts[a.index]++;

    const results = new Map<string, TriviaResult>();
    for (const p of this.players.values()) {
      const a = this.answers.get(p.id);
      const correct = !!a && a.index === q.answer;
      const streak = correct ? (this.streaks.get(p.id) ?? 0) + 1 : 0;
      this.streaks.set(p.id, streak);
      let points = 0;
      if (correct) {
        const elapsed = Math.min(QUESTION_MS, a!.at - this.qStartedAt);
        points = Math.round(1000 * (1 - 0.5 * (elapsed / QUESTION_MS))) + Math.min(streak - 1, 5) * 100;
      }
      p.score += points;
      results.set(p.id, { correct, points, streak, rank: 0, total: this.players.size });
    }
    const order = this.ranked();
    order.forEach((p, i) => { const r = results.get(p.id)!; r.rank = i + 1; this.toPlayer(p.id, 'trivia:result', r); });

    this._phase = 'reveal';
    this.endsAt = Date.now() + REVEAL_MS;
    this.after(REVEAL_MS, () => this.showLeaderboard());
    this.broadcast();
  }

  private showLeaderboard() {
    this.clearTimers();
    if (this.qi >= this.questions.length - 1) return this.finish();
    this._phase = 'leaderboard';
    this.endsAt = Date.now() + LEADERBOARD_MS;
    this.after(LEADERBOARD_MS, () => this.nextQuestion());
    this.broadcast();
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
    this.answers.clear();
    for (const p of this.players.values()) p.score = 0;
    this.broadcast();
  }

  /** Who earns what at the end. */
  rewards(): Map<string, number> {
    const out = new Map<string, number>();
    const order = this.ranked();
    const bonus = [50, 30, 20];
    const winningTeam = this.mode === 'teams' ? this.teamStandings()[0]?.team : null;
    order.forEach((p, i) => {
      if (p.bot || !this.participated.has(p.id)) return; // bots and people who never answered earn nothing
      let pts = 10 + (bonus[i] ?? 0);
      if (winningTeam != null && p.team === winningTeam) pts += 25;
      out.set(p.id, pts);
    });
    return out;
  }

  protected onPlayerAdded(_p: PlayerState) {}
}
