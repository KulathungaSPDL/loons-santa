import { prisma } from '../db.js';

const CATEGORIES = [
  ['bug-slayer', 'Bug Slayer', 'Fixed the bug nobody else could find.', 'bug'],
  ['coffee-legend', 'Coffee Legend', 'Keeps the team running, one cup at a time.', 'coffee'],
  ['festive-spirit', 'Most Festive Spirit', 'Brings the Christmas cheer every single day.', 'sparkles'],
  ['team-player', 'Team Player of the Year', 'Always the first to help a teammate.', 'handshake'],
  ['rising-star', 'Rising Star', 'Joined recently and already shining bright.', 'star'],
  ['meme-lord', 'Chief Meme Officer', 'The reason the team chat is never boring.', 'laugh'],
  ['calm-captain', 'Calm in the Storm', 'Keeps everyone steady when deadlines hit.', 'anchor'],
  ['idea-elf', 'Idea Elf', 'Comes up with the ideas that make us better.', 'lightbulb'],
] as const;

const REWARDS = [
  ['coffee-voucher', 'Coffee voucher', 'A hot drink of your choice from the café downstairs.', 'coffee', 300, null],
  ['late-start', 'Late-start morning', 'Start two hours later on a day you choose (with your lead’s OK).', 'alarm-clock-off', 900, null],
  ['desk-plant', 'Desk plant', 'A little green friend for your desk.', 'sprout', 500, 15],
  ['team-pizza', 'Team pizza lunch', 'Pizza for your whole team, on Santa.', 'pizza', 2500, 3],
  ['loons-hoodie', 'Loons Lab hoodie', 'The limited Christmas-edition hoodie.', 'shirt', 1500, 10],
  ['charity-gift', 'Gift to charity', 'We donate on your behalf to the children’s charity of the year.', 'heart-handshake', 400, null],
  ['book-voucher', 'Book voucher', 'A voucher for the bookshop of your choice.', 'book-open', 700, 20],
  ['golden-ornament', 'Golden ornament', 'A real golden ornament with your name, for your own tree.', 'gem', 1100, 8],
] as const;

/**
 * Award categories and Gift Shop rewards, upserted by slug.
 * `overwrite: false` only adds missing ones, so production stock levels are never reset.
 */
export async function seedCatalogue({ overwrite }: { overwrite: boolean }) {
  for (const [i, [slug, title, description, icon]] of CATEGORIES.entries()) {
    const data = { title, description, icon, sortOrder: i };
    await prisma.awardCategory.upsert({ where: { slug }, update: overwrite ? data : {}, create: { slug, ...data } });
  }
  for (const [i, [slug, title, description, icon, cost, stock]] of REWARDS.entries()) {
    const data = { title, description, icon, cost, stock, sortOrder: i };
    await prisma.reward.upsert({ where: { slug }, update: overwrite ? data : {}, create: { slug, ...data } });
  }
}
