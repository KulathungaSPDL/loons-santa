import { prisma } from '../db.js';
import { HttpError } from '../middleware/error.js';

/** Calendar day (server local time) used for once-a-day rules, e.g. "2026-12-10". */
export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function notify(userId: string, title: string, body: string, link: string) {
  await prisma.notification.create({ data: { userId, title, body, link } });
}

// A small blocklist for a friendly workplace board. Moderators handle anything subtler.
const BLOCKED = ['fuck', 'shit', 'bitch', 'bastard', 'asshole', 'dick', 'cunt', 'slut', 'whore', 'retard', 'nigger', 'faggot'];
export function assertClean(...texts: string[]) {
  const joined = texts.join(' ').toLowerCase();
  if (BLOCKED.some((w) => new RegExp(`\\b${w}`, 'i').test(joined))) {
    throw new HttpError(400, 'INAPPROPRIATE_CONTENT', 'Let’s keep the village friendly. Please rephrase that.');
  }
}

export const personSelect = { id: true, name: true, title: true, team: true, avatarColor: true } as const;
