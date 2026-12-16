import 'dotenv/config';
import { defineConfig } from 'prisma/config';

/** Prisma config for the Netlify (Postgres / Netlify DB) build. Local development uses prisma.config.ts. */
export default defineConfig({
  schema: 'prisma/postgres/schema.prisma',
  migrations: { path: 'prisma/postgres/migrations' },
  datasource: {
    // Migrations need a direct (unpooled) connection when available.
    url: [process.env.NETLIFY_DB_URL, process.env.NETLIFY_DATABASE_URL_UNPOOLED, process.env.NETLIFY_DATABASE_URL, process.env.DATABASE_URL].find((u) => /^postgres(ql)?:\/\//.test(u ?? '')) ?? 'postgresql://placeholder@localhost:5432/placeholder',
  },
});
