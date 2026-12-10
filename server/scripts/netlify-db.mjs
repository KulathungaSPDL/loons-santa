/**
 * Netlify build step for the database:
 *  1. writes prisma/postgres/schema.prisma from the main (SQLite) schema, so there's one source of truth,
 *  2. generates the Prisma client for Postgres,
 *  3. applies Postgres migrations to Netlify DB (if the database is connected).
 *
 *   node scripts/netlify-db.mjs            full build step
 *   node scripts/netlify-db.mjs --schema   only step 1 (after editing schema.prisma)
 */
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(path.join(root, 'prisma/schema.prisma'), 'utf8');
const pg = src
  .replace(/provider\s*=\s*"sqlite"/, 'provider = "postgresql"')
  .replace('output              = "../src/generated/prisma"', 'output              = "../../src/generated/prisma"')
  .replace(/^\/\/ Loons Santa data model\.[\s\S]*?\n\n/, '// GENERATED from ../schema.prisma by scripts/netlify-db.mjs. Do not edit; edit schema.prisma instead.\n\n');
if (!pg.includes('provider = "postgresql"') || !pg.includes('../../src/generated/prisma')) throw new Error('Could not convert schema.prisma for Postgres.');
mkdirSync(path.join(root, 'prisma/postgres'), { recursive: true });
writeFileSync(path.join(root, 'prisma/postgres/schema.prisma'), pg);
console.log('✓ prisma/postgres/schema.prisma written');
if (process.argv.includes('--schema')) process.exit(0);

const run = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' });
run('npx prisma generate --config prisma.netlify.config.ts');

// Netlify DB sets NETLIFY_DB_URL; any other Postgres (e.g. Neon) can be given as DATABASE_URL.
const url = [process.env.NETLIFY_DB_URL, process.env.NETLIFY_DATABASE_URL_UNPOOLED, process.env.NETLIFY_DATABASE_URL, process.env.DATABASE_URL].find((u) => /^postgres(ql)?:\/\//.test(u ?? ''));
if (!url) {
  console.warn('\n⚠️  No Postgres database configured (NETLIFY_DB_URL / DATABASE_URL). The website will deploy,');
  console.warn('   but login needs the database: add Netlify DB to this site, then redeploy.\n');
} else {
  run('npx prisma migrate deploy --config prisma.netlify.config.ts');
}
