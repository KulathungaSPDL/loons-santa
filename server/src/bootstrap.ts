import { prisma } from './db.js';
import { seedCatalogue } from './lib/catalogue.js';
import { awardPoints } from './lib/points.js';
import { hashPassword } from './modules/auth/service.js';

/**
 * Runs on every start (safe to repeat):
 *  - adds any missing award categories / shop rewards (never overwrites admin edits),
 *  - creates the first Super Admin from ADMIN_EMAIL + ADMIN_PASSWORD if there is no Super Admin yet.
 * Everyone else is added by that admin from the Employees page.
 */
export async function bootstrap() {
  // Cheap check first: serverless functions run this on every cold start.
  const [categories, rewards] = await Promise.all([prisma.awardCategory.count(), prisma.reward.count()]);
  if (!categories || !rewards) await seedCatalogue({ overwrite: false });

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  if (await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN' } })) return;
  if (password.length < 10) {
    console.warn('ADMIN_PASSWORD must be at least 10 characters. First admin not created.');
    return;
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  const user = existing
    ? await prisma.user.update({ where: { id: existing.id }, data: { role: 'SUPER_ADMIN', isActive: true } })
    : await prisma.user.create({
      data: { email, name: process.env.ADMIN_NAME?.trim() || 'Santa Admin', title: 'Head of Festivities', team: 'Leadership', role: 'SUPER_ADMIN', avatarColor: '#B93643', passwordHash: await hashPassword(password) },
    });
  await awardPoints(user.id, 100, 'Welcome to the village', `welcome:${user.id}`);
  console.log(`🎅 First Super Admin ready: ${email}`);
}
