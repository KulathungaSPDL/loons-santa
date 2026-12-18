import type { GameBoard, LeaderboardEntry } from '@loons-santa/shared';

/**
 * Light-hearted, festive one-liners for the leaderboard. Each person gets a line that fits where they
 * stand (leading, chasing someone close, just starting…), picked so it stays the same all day.
 */

const first = (name: string) => name.split(' ')[0];

/** Same pick for the same person all day; a fresh one tomorrow. */
function pick<T>(list: T[], seed: string) {
  const day = new Date().toISOString().slice(0, 10);
  let h = 0;
  for (const c of seed + day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

const PODIUM = [
  ['Top of the tree! ⭐ Don’t let the crown melt.', 'Officially the North Pole’s MVP 👑', 'Santa asked for an autograph 🎅'],
  ['Breathing down the leader’s scarf 🧣', 'Silver bells are ringing for you 🔔', 'One sleigh-length from glory 🛷'],
  ['Bronze, but make it festive 🥉', 'Podium elf, polishing those boots 🥾', 'Jingle-ing all the way to the top 🎶'],
];

const GENERAL = [
  'Powered by cocoa and pure determination ☕',
  'Rudolph is watching. He believes in you 🦌',
  'Elf-certified point collector 🧝',
  'Sleigh engine warming up… vroom 🛷',
  'Secretly training at the North Pole gym 💪',
  'Gingerbread-fuelled and dangerous 🍪',
  'Naughty list? Never heard of it 😇',
  'Wrapping up points like presents 🎁',
  'A snowball of momentum is coming ❄️',
  'Mince pies for breakfast, points for lunch 🥧',
  'Tinsel-tough and ready to climb ✨',
  'Quietly decorating a comeback 🎄',
];

const STARTING = [
  'Still by the fireplace 🔥 A daily spin would warm things up!',
  'Fresh snow, clean slate ❄️ First game’s waiting!',
  'The elves saved you a seat at the arcade 🎮',
];

const BACK = [
  'The comeback elf! Every legend starts at the back 🦌',
  'Saving the best for the last chapter 📖',
  'Slow sleigh, big presents. Trust the process 🎁',
];

/** A cheer-up line for someone on the main leaderboard. */
export function cheerFor(p: LeaderboardEntry, list: LeaderboardEntry[]): string {
  if (p.rank <= 3) return pick(PODIUM[p.rank - 1], p.id);
  if (p.points <= 0) return pick(STARTING, p.id);
  const above = [...list].reverse().find((x) => x.rank < p.rank);
  const gap = above ? above.points - p.points : 0;
  if (above && gap <= 40) return `Only ${gap + 1} pts to pass ${first(above.name)}. One sleigh ride away! 🛷`;
  const last = list[list.length - 1];
  if (last && p.rank === last.rank && list.length > 5) return pick(BACK, p.id);
  return pick(GENERAL, p.id);
}

/** The banner above the list, for me. */
export function myPep(me: LeaderboardEntry, list: LeaderboardEntry[]): { title: string; text: string; progress: number } {
  if (me.rank === 1) return { title: `You’re #1 with ${me.points.toLocaleString()} points 👑`, text: 'Everyone’s chasing your sleigh. Keep the lights on!', progress: 1 };
  const above = [...list].reverse().find((x) => x.rank < me.rank)!;
  const need = above.points - me.points + 1;
  const prev = list.find((x) => x.rank > me.rank);
  // Progress from the person behind me to the person ahead.
  const floor = prev ? prev.points : 0;
  const progress = above.points > floor ? Math.min(1, Math.max(0.04, (me.points - floor) / (above.points - floor))) : 0.5;
  const tip = need <= 30 ? 'A daily spin could do it! 🎡' : need <= 120 ? 'A quiz and a live game would do it 🧠' : 'Host a live game tonight and gather the elves 🎮';
  return { title: `You’re #${me.rank} with ${me.points.toLocaleString()} points`, text: `${need.toLocaleString()} more to overtake ${first(above.name)}. ${tip}`, progress };
}

const CHAMPION: Record<string, string> = {
  quiz: 'Christmas quiz wizard 🧙', code: 'Bug-free and jolly 🐞', wheel: 'Luckiest spinner in the village 🍀',
  memory: 'Memory like an elephant elf 🐘', racing: 'Fastest antlers in town 🦌', trivia: 'Knows every carol by heart 🎶',
  tug: 'Pulls harder than eight reindeer 💪', snow: 'Snowball sniper ❄️', quest: 'Vault-cracking genius 🗝️',
  imposter: 'Master of disguise 🎭', saboteur: 'Trust no elf 🚨', kart: 'Drifts on black ice 🏎️',
};

export const championLine = (g: GameBoard) => CHAMPION[g.key] ?? 'Champion of the season 🏆';
