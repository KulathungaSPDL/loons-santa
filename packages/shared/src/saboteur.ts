/**
 * Workshop Saboteur: a real-time social deduction game set in Santa's Workshop.
 * The map, movement rules and collision live here so the server (authority) and the
 * browser (instant local movement) agree exactly.
 */

export const SAB = {
  w: 120,
  h: 80,
  r: 0.9,
  speed: 9,
  ghostSpeed: 11,
  vision: 13,
  sabVision: 17,
  lightsVision: 4.5,
  useRange: 3.2,
  freezeRange: 3.4,
  reportRange: 5,
  chimneyRange: 2.6,
  freezeCooldownMs: 25_000,
  sabotageCooldownMs: 35_000,
  boilerMs: 45_000,
  tickMs: 66,
  roleMs: 6_000,
  splashMs: 3_000,
  ejectMs: 7_000,
  emergencyPerPlayer: 1,
} as const;

export const SAB_DISCUSS = [30, 45, 60] as const;
export const SAB_TASKS = [4, 5, 6] as const;

export interface SabRect { x: number; y: number; w: number; h: number }
export interface SabRoomDef extends SabRect { id: string; name: string; floor: string; accent: string }

export const SAB_ROOMS: readonly SabRoomDef[] = [
  { id: 'toy', name: 'Toy Factory', x: 6, y: 6, w: 26, h: 18, floor: '#7A4A2E', accent: '#E5484D' },
  { id: 'wrap', name: 'Wrapping Room', x: 42, y: 4, w: 22, h: 16, floor: '#5A3A6E', accent: '#F472B6' },
  { id: 'mail', name: 'Mail Room', x: 72, y: 6, w: 20, h: 16, floor: '#4A5A7A', accent: '#60A5FA' },
  { id: 'hangar', name: 'Sleigh Hangar', x: 98, y: 8, w: 18, h: 32, floor: '#3A4A5A', accent: '#F5B841' },
  { id: 'storage', name: 'Storage', x: 4, y: 32, w: 16, h: 16, floor: '#5A4A3A', accent: '#A3A3A3' },
  { id: 'hall', name: 'Great Hall', x: 46, y: 30, w: 28, h: 20, floor: '#6E2A2A', accent: '#D8AE61' },
  { id: 'boiler', name: 'Boiler Room', x: 6, y: 56, w: 22, h: 18, floor: '#3A3A44', accent: '#FB923C' },
  { id: 'kitchen', name: 'Kitchen', x: 46, y: 58, w: 24, h: 18, floor: '#8A6A4A', accent: '#FDE68A' },
  { id: 'stables', name: 'Stables', x: 88, y: 52, w: 26, h: 22, floor: '#5A4A2A', accent: '#86EFAC' },
];

/** Corridors overlap 2 units into the rooms they join, so walking through a doorway is seamless. */
export const SAB_CORRIDORS: readonly SabRect[] = [
  { x: 18, y: 38, w: 30, h: 4 }, // storage ↔ hall
  { x: 72, y: 38, w: 28, h: 4 }, // hall ↔ hangar
  { x: 14, y: 22, w: 4, h: 12 }, // toy ↔ storage
  { x: 30, y: 12, w: 14, h: 4 }, // toy ↔ wrapping
  { x: 62, y: 12, w: 12, h: 4 }, // wrapping ↔ mail
  { x: 90, y: 12, w: 10, h: 4 }, // mail ↔ hangar
  { x: 56, y: 18, w: 4, h: 14 }, // wrapping ↔ hall
  { x: 56, y: 48, w: 4, h: 12 }, // hall ↔ kitchen
  { x: 10, y: 46, w: 4, h: 12 }, // storage ↔ boiler
  { x: 26, y: 64, w: 22, h: 4 }, // boiler ↔ kitchen
  { x: 68, y: 64, w: 22, h: 4 }, // kitchen ↔ stables
  { x: 102, y: 38, w: 4, h: 16 }, // hangar ↔ stables
];

export type SabTaskKind = 'timing' | 'scrub' | 'sort' | 'sequence' | 'match' | 'feed' | 'wrap';
export type SabStationKind = SabTaskKind | 'bell' | 'fuse' | 'valve';
export interface SabStation { id: string; room: string; x: number; y: number; kind: SabStationKind; label: string; icon: string }

export const SAB_STATIONS: readonly SabStation[] = [
  { id: 'paint', room: 'toy', x: 11, y: 10, kind: 'match', label: 'Paint the toy soldiers', icon: '🎨' },
  { id: 'robot', room: 'toy', x: 27, y: 19, kind: 'sequence', label: 'Build a toy robot', icon: '🤖' },
  { id: 'wrapgift', room: 'wrap', x: 47, y: 8, kind: 'wrap', label: 'Wrap a present', icon: '🎁' },
  { id: 'stack', room: 'wrap', x: 60, y: 16, kind: 'timing', label: 'Stack the presents', icon: '📦' },
  { id: 'sort', room: 'mail', x: 76, y: 10, kind: 'sort', label: 'Sort the letters', icon: '✉️' },
  { id: 'stamp', room: 'mail', x: 88, y: 18, kind: 'sequence', label: 'Stamp the mail', icon: '📮' },
  { id: 'polish', room: 'hangar', x: 107, y: 16, kind: 'scrub', label: 'Polish the sleigh', icon: '🛷' },
  { id: 'stardust', room: 'hangar', x: 110, y: 34, kind: 'timing', label: 'Load the stardust', icon: '✨' },
  { id: 'restock', room: 'storage', x: 9, y: 44, kind: 'match', label: 'Restock the baubles', icon: '🔴' },
  { id: 'tree', room: 'hall', x: 50, y: 34, kind: 'sequence', label: 'Decorate the tree', icon: '🎄' },
  { id: 'cookies', room: 'kitchen', x: 51, y: 62, kind: 'timing', label: 'Bake cookies', icon: '🍪' },
  { id: 'cocoa', room: 'kitchen', x: 65, y: 72, kind: 'wrap', label: 'Make hot cocoa', icon: '☕' },
  { id: 'stoke', room: 'boiler', x: 12, y: 60, kind: 'timing', label: 'Stoke the boiler', icon: '🔥' },
  { id: 'feed', room: 'stables', x: 93, y: 57, kind: 'feed', label: 'Feed the reindeer', icon: '🥕' },
  { id: 'brush', room: 'stables', x: 108, y: 69, kind: 'scrub', label: 'Brush the reindeer', icon: '🦌' },
  { id: 'lights', room: 'storage', x: 15, y: 35, kind: 'sort', label: 'Untangle fairy lights', icon: '💡' },
  { id: 'letters', room: 'hall', x: 70, y: 46, kind: 'feed', label: 'Post letters to Santa', icon: '📜' },
  // special stations
  { id: 'bell', room: 'hall', x: 60, y: 40, kind: 'bell', label: 'Emergency bell', icon: '🔔' },
  { id: 'fuse', room: 'storage', x: 7, y: 35, kind: 'fuse', label: 'Fuse box', icon: '⚡' },
  { id: 'valveA', room: 'boiler', x: 24, y: 70, kind: 'valve', label: 'Boiler valve', icon: '🔧' },
  { id: 'valveB', room: 'kitchen', x: 49, y: 73, kind: 'valve', label: 'Kitchen valve', icon: '🔧' },
];

export const SAB_TASK_STATIONS = SAB_STATIONS.filter((s) => !['bell', 'fuse', 'valve'].includes(s.kind));
export const sabStation = (id: string) => SAB_STATIONS.find((s) => s.id === id);

/** Chimneys connect rooms for saboteurs: using one pops you out of the next in its group. */
export const SAB_CHIMNEYS: readonly { id: string; x: number; y: number; group: number }[] = [
  { id: 'c-toy', x: 22, y: 8, group: 0 }, { id: 'c-storage', x: 6, y: 46, group: 0 }, { id: 'c-boiler', x: 26, y: 58, group: 0 },
  { id: 'c-mail', x: 90, y: 8, group: 1 }, { id: 'c-hangar', x: 114, y: 10, group: 1 }, { id: 'c-hall', x: 72, y: 32, group: 1 },
  { id: 'c-kitchen', x: 68, y: 74, group: 2 }, { id: 'c-stables', x: 112, y: 72, group: 2 }, { id: 'c-hall2', x: 48, y: 48, group: 2 },
];

const RECTS: readonly SabRect[] = [...SAB_ROOMS, ...SAB_CORRIDORS];

/** Can a body of radius r stand at (x, y)? */
export function sabWalkable(x: number, y: number, r: number = SAB.r): boolean {
  for (const q of RECTS) if (x >= q.x + r && x <= q.x + q.w - r && y >= q.y + r && y <= q.y + q.h - r) return true;
  return false;
}

/** Moves toward (nx, ny), sliding along walls. */
export function sabMove(x: number, y: number, nx: number, ny: number): [number, number] {
  if (sabWalkable(nx, ny)) return [nx, ny];
  if (sabWalkable(nx, y)) return [nx, y];
  if (sabWalkable(x, ny)) return [x, ny];
  return [x, y];
}

export function sabRoomAt(x: number, y: number): SabRoomDef | null {
  return SAB_ROOMS.find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) ?? null;
}

export const SAB_SPAWN = { x: 60, y: 44 };

// ——— Network types ———

export type SabRole = 'elf' | 'saboteur';
export type SabPhase = 'lobby' | 'roles' | 'play' | 'meeting' | 'eject' | 'final';

export interface SabChat { id: number; from: string; text: string; ghost?: boolean }
export interface SabMeeting {
  caller: string;
  reason: 'body' | 'bell';
  body: string | null;
  discussEndsAt: number;
  endsAt: number;
  messages: SabChat[];
  voted: string[];
}
export interface SabEject {
  ejected: string | null;
  wasSaboteur: boolean | null;
  tie: boolean;
  votes: Record<string, string>; // voter → target id or 'skip'
  saboteursLeft: number;
}
export interface SabSabotage { kind: 'lights' | 'boiler'; endsAt: number | null; fixed: string[] }

/** Game-specific part of the live state (live.ts adds the shared room fields). */
export interface SabCore {
  phase: SabPhase;
  endsAt: number | null;
  slots: Record<string, number>;
  /** Players everyone knows are frozen (revealed at meetings) or thrown out. */
  out: string[];
  tasksDone: number;
  tasksTotal: number;
  sabotage: SabSabotage | null;
  meeting: SabMeeting | null;
  eject: SabEject | null;
  settings: { saboteurs: number; discussSec: number; tasks: number };
  winner: 'elves' | 'saboteurs' | null;
  winReason: string | null;
  /** Revealed at the end. */
  roles: Record<string, SabRole> | null;
  pointsAwarded: boolean;
}

/** Sent privately to each player. */
export interface SabMe {
  role: SabRole;
  ghost: boolean;
  tasks: { station: string; done: boolean }[];
  freezeReadyAt: number;
  sabotageReadyAt: number;
  emergencyLeft: number;
  partners: string[];
  myVote: string | null;
}

/** 15× a second while playing. p: [slot, x*10, y*10, flags] (flags: 1 ghost, 2 facing left, 4 moving). b: [slot, x*10, y*10] frozen statues. */
export interface SabTick { p: number[]; b: number[]; puff?: [number, number] }
