/** Real-time multiplayer games (Socket.IO). Shared by the server and the client. */
import type { SnowStats } from './snowball.js';

export type LiveGame = 'trivia' | 'tug' | 'snow';
export type LiveMode = 'solo' | 'teams';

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

export type LiveState = TriviaState | TugState | SnowState;

export interface LiveRoomSummary { code: string; game: LiveGame; mode: LiveMode; hostName: string; players: number; phase: string }
