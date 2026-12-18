/** Real-time multiplayer games (Socket.IO). Shared by the server and the client. */
import type { SnowStats } from './snowball.js';
import type { SabCore } from './saboteur.js';
import type { KartResult, KartStats } from './kart.js';

export type LiveGame = 'trivia' | 'tug' | 'snow' | 'quest' | 'imposter' | 'saboteur' | 'kart';
export type LiveMode = 'solo' | 'teams';

export const LIVE_GAME_NAMES: Record<LiveGame, string> = { trivia: 'Christmas Trivia Live', tug: 'Reindeer Tug of War', snow: 'Snowball Showdown', quest: 'Aurora Vault Quest', imposter: 'Imposter Elf', saboteur: 'Workshop Saboteur', kart: 'Elf Kart Rally' };

export const LIVE_TEAMS = [
  { name: 'Red Reindeers', color: '#D94557', emoji: '🦌' },
  { name: 'Green Elves', color: '#3FAE7A', emoji: '🧝' },
  { name: 'Gold Stars', color: '#E3B24F', emoji: '⭐' },
  { name: 'Blue Snowflakes', color: '#4F8FE3', emoji: '❄️' },
] as const;

export const LIVE_REACTIONS = ['🎉', '😂', '🔥', '👏', '😱', '🎅', '❤️', '💪'] as const;
export const LIVE_MAX_PLAYERS = 60;

export interface LivePlayer {
  id: string;
  name: string;
  avatarColor: string;
  team: number | null;
  connected: boolean;
  score: number;
  /** Computer player added by the host (for practice or to fill teams). Never earns points. */
  bot?: boolean;
}

export const LIVE_MAX_BOTS = 20;

export interface LiveTeamStanding { team: number; score: number; members: number }

interface Base {
  code: string;
  game: LiveGame;
  mode: LiveMode;
  teamCount: number;
  hostId: string;
  players: LivePlayer[];
  invited: boolean;
}

// ——— Trivia ———
export interface TriviaQuestionPublic { index: number; total: number; question: string; options: string[]; endsAt: number; durationMs: number }
export type TriviaState = Base & { game: 'trivia' } & (
  | { phase: 'lobby' }
  | { phase: 'question'; question: TriviaQuestionPublic; answered: number; teamAnswered?: Record<number, number> }
  | { phase: 'reveal'; question: TriviaQuestionPublic; correct: number; counts: number[]; endsAt: number }
  | { phase: 'leaderboard'; question: TriviaQuestionPublic; leaderboard: LivePlayer[]; teams: LiveTeamStanding[]; endsAt: number }
  | { phase: 'final'; leaderboard: LivePlayer[]; teams: LiveTeamStanding[]; pointsAwarded: boolean }
);
/** Sent privately to each player after a question closes. */
export interface TriviaResult { correct: boolean; points: number; streak: number; rank: number; total: number }

// ——— Tug of war ———
export interface TugRound { winner: number | null; mvp: Record<number, { id: string; name: string; taps: number } | null> }
export type TugState = Base & { game: 'tug' } & {
  round: number;
  rounds: TugRound[];
  wins: [number, number];
} & (
  | { phase: 'lobby' }
  | { phase: 'countdown'; startsAt: number }
  | { phase: 'pulling'; endsAt: number }
  | { phase: 'roundEnd'; endsAt: number }
  | { phase: 'final'; pointsAwarded: boolean }
);
/** 10× a second while pulling. rope: -100 (team 0 wins) … +100 (team 1 wins). */
export interface TugTick { rope: number; power: [number, number]; teamwork: [boolean, boolean]; pullers: Record<string, number> }

// ——— Snowball Showdown ———
export type SnowState = Base & { game: 'snow' } & {
  durationMs: number;
  /** Small numbers used in ticks instead of long user ids. */
  slots: Record<string, number>;
  teamScores: [number, number];
} & (
  | { phase: 'lobby' }
  | { phase: 'countdown'; startsAt: number }
  | { phase: 'playing'; endsAt: number }
  | { phase: 'final'; pointsAwarded: boolean; stats: Record<string, SnowStats>; mvp: Record<number, string | null> }
);

// ——— Elf Kart Rally ———
export type KartState = Base & { game: 'kart' } & {
  laps: number;
  /** Small numbers used in ticks instead of long user ids. */
  slots: Record<string, number>;
  /** user id → the one socket (browser tab) that drives that player's kart. Other tabs just watch. */
  drivers: Record<string, string>;
} & (
  | { phase: 'lobby' }
  | { phase: 'countdown'; startsAt: number }
  /** order: ids of drivers who have crossed the finish line, first to last. */
  | { phase: 'racing'; startedAt: number; endsAt: number; order: string[] }
  | { phase: 'final'; pointsAwarded: boolean; results: KartResult[]; stats: Record<string, KartStats> }
);

export type LiveState = TriviaState | TugState | SnowState | QuestState | ImposterState | SabState | KartState;

export type SabState = Base & { game: 'saboteur' } & SabCore;

export interface LiveRoomSummary { code: string; game: LiveGame; mode: LiveMode; hostName: string; players: number; phase: string }

// ——— Aurora Vault Quest (team puzzle race) ———
/** Puzzle rooms on the quest map. fork1/fork2 are crossroads where the team picks a path. */
export type QuestNode = 'gate' | 'fork1' | 'ember' | 'glacier' | 'lantern' | 'fork2' | 'bells' | 'riddles' | 'vault';
export const QUEST_DURATIONS = [15, 20, 30] as const; // minutes
export const QUEST_BELLS = [
  { name: 'Ruby', color: '#E5484D' },
  { name: 'Pine', color: '#30A46C' },
  { name: 'Gold', color: '#F5B841' },
  { name: 'Frost', color: '#3E9BF0' },
] as const;

export interface QuestTeamPublic {
  team: number;
  at: QuestNode | 'done';
  solved: QuestNode[];
  /** ms from the start to opening the vault (hint penalties included). */
  finishMs: number | null;
  hints: number;
  egg: boolean;
}

/** What a team has unlocked so far. Shown in the team's keyring. */
export interface QuestKeys {
  frost?: number;      // from the Frozen Gate
  word?: string;       // Lantern Word, from the Ember Archive or Glacier Pipes
  song?: number[];     // Bell Song (bell indices), from the Lantern Hall
  shard?: boolean;     // Star Shard, from the Bell Tower or the Riddle Sleigh
}

export type QuestView =
  | { kind: 'memory'; cards: { face: string | null; matched: boolean }[] }
  | { kind: 'fork'; options: { node: QuestNode; title: string; blurb: string; needs: string | null; difficulty: string }[] }
  | { kind: 'cipher'; cipher: string; offset: number }
  | { kind: 'pipes'; size: number; startRow: number; tiles: { open: number; letter: string | null; lit: boolean }[]; connected: boolean }
  | { kind: 'lights'; letters: string[]; on: boolean[] }
  | { kind: 'bells'; progress: number; length: number; ring: { bell: number; n: number; ok: boolean } | null }
  | { kind: 'riddles'; riddles: { q: string; solved: boolean; answer: string | null }[] }
  | { kind: 'vault'; rings: [number, number, number]; clues: [string, string, string]; lockedUntil: number }
  | { kind: 'done' };

/** Sent privately to each team: its own puzzle (never the other teams’). */
export interface QuestBoard {
  team: number;
  node: QuestNode | 'done';
  keys: QuestKeys;
  view: QuestView;
  hint: string | null;
  /** Bumps whenever a puzzle is solved, so clients can celebrate. */
  solvedCount: number;
  /** Last thing that happened, e.g. "Ana flipped a pair". */
  log: string[];
}

export type QuestState = Base & { game: 'quest' } & {
  durationMs: number;
  teams: QuestTeamPublic[];
} & (
  | { phase: 'lobby' }
  | { phase: 'countdown'; startsAt: number }
  | { phase: 'playing'; startedAt: number; endsAt: number }
  | { phase: 'final'; pointsAwarded: boolean; ranking: number[] }
);

// ——— Imposter Elf (word bluffing game) ———
export type ImposterPhase = 'lobby' | 'role' | 'clues' | 'discuss' | 'vote' | 'result' | 'guess' | 'roundEnd' | 'final';
export const IMPOSTER_ROUNDS = [3, 5, 7] as const;

export interface ImposterClue { playerId: string; clue: string }

export interface ImposterRoundResult {
  round: number;
  word: string;
  category: string;
  imposters: string[];
  /** Who the table voted out (null on a tie or no votes). */
  accused: string | null;
  /** voter id → suspect id */
  votes: Record<string, string>;
  caught: boolean;
  guess: string | null;
  guessCorrect: boolean;
  /** Decided once the guess (if any) is in. */
  winner: 'elves' | 'imposter' | null;
  /** Points each player scored this round. */
  gained: Record<string, number>;
}

export type ImposterState = Base & { game: 'imposter' } & {
  phase: ImposterPhase;
  round: number;
  totalRounds: number;
  imposterCount: number;
  category: string | null;
  endsAt: number | null;
  /** Players taking part in this round (late joiners watch). */
  roundPlayers: string[];
  /** Who has handed in a clue / a vote (not what). */
  submitted: string[];
  voted: string[];
  /** Shown from the discuss phase on. */
  clues: ImposterClue[];
  result: ImposterRoundResult | null;
  history: { round: number; word: string; winner: 'elves' | 'imposter' | null; imposters: string[] }[];
  pointsAwarded: boolean;
};

/** Sent privately to each player. */
export interface ImposterSecret {
  round: number;
  role: 'elf' | 'imposter' | 'spectator';
  word: string | null;
  category: string;
  myClue: string | null;
  myVote: string | null;
  fellowImposters: string[];
}
