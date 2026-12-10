import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';
import { env } from './config/env.js';

/** Server package root, so `file:./...` URLs resolve the same way the Prisma CLI does. */
const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function sqliteUrl(url: string) {
  if (!url.startsWith('file:')) return url;
  const file = url.slice('file:'.length);
  return path.isAbsolute(file) ? url : `file:${path.resolve(serverRoot, file)}`;
}

/**
 * Local development: SQLite file. Netlify: Postgres (Netlify DB sets NETLIFY_DB_URL).
 * The Prisma client is generated for the matching provider at build time.
 */
const url = process.env.NETLIFY_DB_URL || process.env.NETLIFY_DATABASE_URL || env.DATABASE_URL;
export const isPostgres = /^postgres(ql)?:\/\//.test(url);

export const prisma = new PrismaClient({
  adapter: isPostgres
    ? new PrismaPg({ connectionString: url, max: 3, idleTimeoutMillis: 10_000 })
    : new PrismaBetterSqlite3({ url: sqliteUrl(url) }),
});
