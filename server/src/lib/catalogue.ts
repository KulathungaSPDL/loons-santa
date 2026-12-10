import { AWARD_CATEGORIES } from '@loons-santa/shared';
import { prisma } from '../db.js';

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

/** True when the award categories in the database don't match the shared list (added, removed or renamed). */
export async function awardsOutOfDate() {
  const rows = await prisma.awardCategory.findMany({ select: { slug: true, title: true, description: true, icon: true, sortOrder: true } });
  if (rows.length !== AWARD_CATEGORIES.length) return true;
  return AWARD_CATEGORIES.some((c, i) => {
    const r = rows.find((x) => x.slug === c.slug);
    return !r || r.title !== c.title || r.description !== c.description || r.icon !== c.icon || r.sortOrder !== i;
  });
}

/**
 * Award categories follow the shared list exactly (retired ones are removed with their votes).
 * Gift Shop rewards are upserted by slug; `overwrite: false` only adds missing ones, so stock levels are never reset.
 */
export async function seedCatalogue({ overwrite }: { overwrite: boolean }) {
  const slugs = AWARD_CATEGORIES.map((c) => c.slug);
  await prisma.awardCategory.deleteMany({ where: { slug: { notIn: slugs } } });
  for (const [i, { slug, title, description, icon }] of AWARD_CATEGORIES.entries()) {
    const data = { title, description, icon, sortOrder: i };
    await prisma.awardCategory.upsert({ where: { slug }, update: data, create: { slug, ...data } });
  }
  for (const [i, [slug, title, description, icon, cost, stock]] of REWARDS.entries()) {
    const data = { title, description, icon, cost, stock, sortOrder: i };
    await prisma.reward.upsert({ where: { slug }, update: overwrite ? data : {}, create: { slug, ...data } });
  }
}
