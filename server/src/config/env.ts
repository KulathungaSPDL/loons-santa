import 'dotenv/config';
import { z } from 'zod';

const isProd = process.env.NODE_ENV === 'production';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  /** Website address(es) allowed to call the API, comma-separated (e.g. the Netlify URL). */
  CLIENT_ORIGIN: z.string().default('http://localhost:5173').transform((s) => s.split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean)),
  /** Proxies in front of the server (Netlify + Render = 2), so rate limits see the real visitor IP. */
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  DATABASE_URL: z.string().default('file:./prisma/dev.db'),
  // Dev gets a fixed fallback so a fresh clone runs; production must set a real secret.
  JWT_ACCESS_SECRET: isProd
    ? z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters')
    : z.string().min(32).default('dev-only-secret-change-me-0123456789abcdef'),
  ACCESS_TOKEN_TTL_MIN: z.coerce.number().int().positive().default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
});

export const env = EnvSchema.parse(process.env);
