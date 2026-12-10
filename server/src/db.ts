import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from './generated/prisma/client.js';
import { env } from './config/env.js';

/** Server package root, so `file:./...` URLs resolve the same way the Prisma CLI does. */
const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function sqliteUrl(url: string) {
  if (!url.startsWith('file:')) return url;
  const file = url.slice('file:'.length);
  return path.isAbsolute(file) ? url : `file:${path.resolve(serverRoot, file)}`;
}

export const prisma = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: sqliteUrl(env.DATABASE_URL) }),
});
