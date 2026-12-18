import { z } from 'zod';

const text = (min: number, max: number, what: string) =>
  z.string().trim().min(min, `Write at least ${min} characters`).max(max, `Keep ${what} under ${max} characters`);

/** Someone you can send a letter to or vote for. */
export interface PersonSummary {
  id: string;
  name: string;
  title: string;
  team: string;
  avatarColor: string;
}

// ——— Magic Tree ———
export const ORNAMENT_SHAPES = ['ball', 'star', 'bell', 'heart', 'snowflake'] as const;
export type OrnamentShape = (typeof ORNAMENT_SHAPES)[number];
export const ORNAMENT_COLORS = ['#B93643', '#D8AE61', '#E9EFF7', '#21524A', '#3B5BA5', '#7A4E9E', '#C46A2D', '#5FB6D9'] as const;
export const MAX_ORNAMENTS_PER_PERSON = 3;

export const CreateOrnamentSchema = z.object({
  shape: z.enum(ORNAMENT_SHAPES),
  color: z.enum(ORNAMENT_COLORS),
  message: text(0, 80, 'your wish'),
});
export type CreateOrnamentInput = z.infer<typeof CreateOrnamentSchema>;

export interface OrnamentView {
  id: string;
  shape: OrnamentShape;
  color: string;
  message: string;
  slot: number;
  author: { id: string; name: string };
  mine: boolean;
  createdAt: string;
}
export interface TreeState {
  ornaments: OrnamentView[];
  stats: { ornaments: number; participants: number; employees: number };
  myCount: number;
}

// ——— Wish Wall ———
export const WISH_KINDS = ['WISH', 'THANKS', 'MEMORY', 'GOAL'] as const;
export type WishKind = (typeof WISH_KINDS)[number];
export const REACTIONS = ['LOVE', 'SANTA', 'SPIRIT', 'FUNNY'] as const;
export type ReactionType = (typeof REACTIONS)[number];

export const CreateWishSchema = z.object({
  kind: z.enum(WISH_KINDS),
  body: text(3, 280, 'your post'),
  anonymous: z.boolean().default(false),
});
export type CreateWishInput = z.infer<typeof CreateWishSchema>;
export const ReactSchema = z.object({ type: z.enum(REACTIONS) });

export interface WishView {
  id: string;
  kind: WishKind;
  body: string;
  author: { id: string; name: string; avatarColor: string } | null; // null when anonymous
  mine: boolean;
  createdAt: string;
  reactions: Record<ReactionType, number>;
  myReactions: ReactionType[];
}

// ——— Secret Santa letters ———
export const ENVELOPES = ['GOLD', 'RUBY', 'PINE', 'SNOW'] as const;
export type Envelope = (typeof ENVELOPES)[number];
export const LETTERS_PER_DAY = 10;

export const SendLetterSchema = z.object({
  recipientId: z.string().min(1, 'Choose who the letter is for'),
  body: text(5, 600, 'your letter'),
  envelope: z.enum(ENVELOPES),
  anonymous: z.boolean().default(true),
});
export type SendLetterInput = z.infer<typeof SendLetterSchema>;

export interface LetterView {
  id: string;
  body: string;
  envelope: Envelope;
  anonymous: boolean;
  /** For received letters: null when the sender stayed secret. */
  from: { id: string; name: string; avatarColor: string } | null;
  to: { id: string; name: string; avatarColor: string };
  readAt: string | null;
  createdAt: string;
}

// ——— Notifications ———
export interface NotificationView {
  id: string;
  title: string;
  body: string;
  link: string;
  read: boolean;
  createdAt: string;
}

// ——— Arcade ———
export const WHEEL_PRIZES = [10, 25, 15, 50, 10, 100, 20, 30] as const; // segment order on the wheel
export interface WheelState { spunToday: boolean; lastPrize: number | null }
export interface WheelResult { segment: number; points: number }

export interface QuizQuestionView {
  id: string;
  question: string;
  options: string[];
  /** Coding Challenge: language badge (JavaScript, Node.js, CSS…). */
  lang?: string;
  /** Coding Challenge: the prompt under the code (defaults to "What's the output?"). */
  ask?: string;
}
export interface QuizStart { sessionId: string; questions: QuizQuestionView[]; alreadyPlayed: false }
export interface QuizPlayed { alreadyPlayed: true; score: number; points: number; total: number }
export const QuizSubmitSchema = z.object({ answers: z.array(z.number().int().min(0).max(3)).max(10) });
export interface QuizResult { score: number; total: number; points: number; correct: number[] }

export const MEMORY_PAIRS = 8;
export interface MemoryStart { sessionId: string; deck: number[]; rewardedRunsLeft: number }
export const MemorySubmitSchema = z.object({ moves: z.number().int().min(MEMORY_PAIRS).max(500) });
export interface MemoryResult { points: number; moves: number; seconds: number; rewardedRunsLeft: number }

export const RacingSubmitSchema = z.object({ distance: z.number().int().min(0).max(100_000), stars: z.number().int().min(0).max(5_000) });
export interface RacingState { best: number; rewardedRunsLeft: number }
export interface RacingResult { points: number; distance: number; newBest: boolean; rewardedRunsLeft: number }

// ——— Leaderboard ———
export interface LeaderboardEntry { rank: number; id: string; name: string; team: string; avatarColor: string; points: number; me: boolean }
export interface TeamStanding { rank: number; team: string; points: number; people: number; average: number }
/** One game's scoreboard: Santa points earned in that game. */
export interface GameBoardEntry { rank: number; id: string; name: string; avatarColor: string; points: number; plays: number; me: boolean }
export interface GameBoard {
  key: string;
  title: string;
  emoji: string;
  kind: 'daily' | 'arcade' | 'live';
  /** Top players (up to 5). */
  players: GameBoardEntry[];
  me: GameBoardEntry | null;
  /** How many people have earned points in this game. */
  playerCount: number;
  totalPoints: number;
}
/** players: everyone, best first. */
export interface Leaderboard { players: LeaderboardEntry[]; me: LeaderboardEntry | null; teams: TeamStanding[]; games: GameBoard[] }

// ——— Awards ———
export const VoteSchema = z.object({ nomineeId: z.string().min(1) });
export interface AwardCategoryView {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  myVote: PersonSummary | null;
  totalVotes: number;
  /** Present once results are revealed (or for admins). */
  results?: { nominee: PersonSummary; votes: number }[];
}
export interface AwardsState { categories: AwardCategoryView[]; revealAt: string; revealed: boolean }

// ——— Gift Shop ———
export interface RewardView {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  cost: number;
  stockLeft: number | null;
  /** You've claimed this one for yourself. */
  claimed: boolean;
  /** Colleagues you've already gifted this reward to (one gift of each reward per colleague). */
  giftedTo: string[];
}
export interface ShopGiftSent { id: string; title: string; icon: string; to: PersonSummary; message: string | null; anonymous: boolean; status: string; createdAt: string }
export interface ShopGiftReceived { id: string; title: string; icon: string; from: PersonSummary | null; message: string | null; status: string; createdAt: string }
export interface ShopState {
  rewards: RewardView[];
  balance: number;
  /** Rewards you claimed for yourself. */
  claims: { id: string; title: string; status: string; createdAt: string }[];
  giftsSent: ShopGiftSent[];
  giftsReceived: ShopGiftReceived[];
}
/** POST /api/shop/:rewardId/redeem. No recipient (or yourself) = claim it for you. */
export const RedeemSchema = z.object({
  recipientId: z.string().min(1).optional(),
  message: z.string().trim().max(200).optional(),
  anonymous: z.boolean().optional(),
});

// ——— Secret Santa gift exchange ———
export type ExchangeStatus = 'DRAFT' | 'DRAWN' | 'REVEALED';

export const CreateExchangeSchema = z.object({
  name: text(3, 80, 'the name'),
  budget: z.string().trim().max(40).default(''),
  exchangeDate: z.iso.date().nullable().default(null),
});
export type CreateExchangeInput = z.infer<typeof CreateExchangeSchema>;
/** One-click draw for the whole team. `redraw` must be set to replace pairs that were already drawn. */
export const DrawEveryoneSchema = z.object({ redraw: z.boolean().default(false) });
export const SetParticipantsSchema = z.object({ userIds: z.array(z.string().min(1)).max(500) });
export const WishesSchema = z.object({ wishes: z.string().trim().max(400, 'Keep your wishes under 400 characters') });

const phone = z.string().trim().max(30).regex(/^[+()\d\s-]*$/, 'Use digits, spaces, +, - or brackets only');
/** Participant details: any subset can be sent. Address and phone are shown only to your Secret Santa. */
export const ParticipantDetailsSchema = z.object({
  wishes: z.string().trim().max(400, 'Keep your wishes under 400 characters'),
  address: z.string().trim().max(300, 'Keep the address under 300 characters'),
  phone,
}).partial();
export type ParticipantDetailsInput = z.infer<typeof ParticipantDetailsSchema>;
/** Admins can fill in or correct delivery details for a participant. */
export const AdminDeliverySchema = z.object({ address: z.string().trim().max(300), phone });

export interface ExchangeSummary {
  id: string;
  name: string;
  budget: string;
  exchangeDate: string | null;
  status: ExchangeStatus;
  participantCount: number;
  openedCount: number;
}

/** Admin view: who is in, who has opened their mission. Never includes the pairs. */
export interface ExchangeAdminView extends ExchangeSummary {
  participants: (PersonSummary & { opened: boolean; hasWishes: boolean; address: string; phone: string })[];
}

/** What a participant sees. `giftee` appears only after they open their mission; `mySanta` only once revealed. */
export interface MyExchange {
  exchange: ExchangeSummary | null;
  participating: boolean;
  participants: PersonSummary[];
  myWishes: string;
  myAddress: string;
  myPhone: string;
  opened: boolean;
  /** Your giftee, including where to deliver the gift. */
  giftee: (PersonSummary & { wishes: string; bio: string; email: string; address: string; phone: string }) | null;
  mySanta: PersonSummary | null;
}

// ——— Village activity badges ———
export interface VillageActivity {
  unreadLetters: number;
  spinReady: boolean;
  quizReady: boolean;
  codeReady: boolean;
  wishesToday: number;
  ornamentsToday: number;
  awardsToVote: number;
  /** A drawn gift exchange is waiting for you to open your mission. */
  missionReady: boolean;
}
