/**
 * Applies the SQLite migrations in prisma/migrations to a Turso database.
 * Prisma Migrate can't connect to Turso. Safe to run again: finished migrations are skipped.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client/web';

const url = process.env.DATABASE_URL ?? '';
if (!/^(libsql|https?):\/\//.test(url)) {
  console.warn('No Turso DATABASE_URL set: migrations skipped.');
  process.exit(0);
}

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../prisma/migrations');
const db = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
await db.execute('CREATE TABLE IF NOT EXISTS "_turso_migrations" ("name" TEXT PRIMARY KEY, "appliedAt" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
const done = new Set((await db.execute('SELECT "name" FROM "_turso_migrations"')).rows.map((r) => r.name));

const names = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
for (const name of names) {
  if (done.has(name)) continue;
  const sql = readFileSync(path.join(dir, name, 'migration.sql'), 'utf8');
  // Foreign keys must be off before BEGIN, or rebuilding a table could delete linked rows.
  // One transaction per migration: it applies completely or not at all.
  await db.executeMultiple(`PRAGMA foreign_keys=OFF;\nBEGIN;\n${sql}\n;INSERT INTO "_turso_migrations" ("name") VALUES ('${name}');\nCOMMIT;\nPRAGMA foreign_keys=ON;`);
  console.log(`✓ ${name}`);
}
console.log('Turso database is up to date.');
db.close();
