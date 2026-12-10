import { prisma } from '../db.js';
import type { Prisma } from '../generated/prisma/client.js';

type Tx = Prisma.TransactionClient;

/**
 * Award (or spend, with a negative amount) Santa points. The idempotency key makes
 * every call safe to retry: the same key never creates a second transaction.
 * Returns true if points were newly written.
 */
export async function awardPoints(userId: string, amount: number, reason: string, idempotencyKey: string, tx: Tx = prisma): Promise<boolean> {
  if (amount === 0) return false;
  const existing = await tx.pointTransaction.findUnique({ where: { idempotencyKey } });
  if (existing) return false;
  await tx.pointTransaction.create({ data: { userId, amount, reason, idempotencyKey } });
  return true;
}

export async function balanceOf(userId: string, tx: Tx = prisma) {
  const agg = await tx.pointTransaction.aggregate({ where: { userId }, _sum: { amount: true } });
  return agg._sum.amount ?? 0;
}
