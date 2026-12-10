/**
 * The whole Loons Santa API as one Netlify Function. netlify.toml sends /api/* here.
 * Live multiplayer games (Socket.IO) can't run on Netlify Functions and are switched off online.
 */
import { createHash } from 'node:crypto';
import serverless from 'serverless-http';

type Handler = (event: Record<string, unknown>, context: Record<string, unknown>) => Promise<unknown>;
let ready: Promise<Handler> | null = null;

async function init(): Promise<Handler> {
  // Sensible production defaults, so the site only needs ADMIN_EMAIL / ADMIN_PASSWORD set.
  process.env.NODE_ENV ??= 'production';
  process.env.TRUST_PROXY ??= '0'; // the visitor IP is set on the request below
  const db = [process.env.NETLIFY_DB_URL, process.env.NETLIFY_DATABASE_URL_UNPOOLED, process.env.NETLIFY_DATABASE_URL, process.env.DATABASE_URL].find((u) => /^postgres(ql)?:\/\//.test(u ?? '')) ?? '';
  if (!process.env.JWT_ACCESS_SECRET) {
    if (!db) throw new Error('No Postgres database configured (set NETLIFY_DB_URL or DATABASE_URL).');
    // Derived from the database secret: stable across deploys, unknown to anyone without DB access.
    process.env.JWT_ACCESS_SECRET = createHash('sha256').update(`loons-santa-jwt:${db}`).digest('hex');
  }
  const express = (await import('express')).default;
  const { createApp } = await import('../../server/src/app.js');
  const { bootstrap } = await import('../../server/src/bootstrap.js');
  await bootstrap();

  const outer = express();
  outer.use((req, _res, next) => {
    // There's no real socket in a function: take the visitor IP from Netlify's own header
    // (set by Netlify, so it can't be faked by the client). Rate limits key on it.
    const nf = req.headers['x-nf-client-connection-ip'];
    const ip = (typeof nf === 'string' && nf) || '0.0.0.0';
    // serverless-http stores its own (empty) `ip` on the request, hiding Express's getter, so set it directly.
    Object.defineProperty(req, 'ip', { value: ip, configurable: true, writable: true, enumerable: true });
    Object.defineProperty(req.socket, 'remoteAddress', { value: ip, configurable: true });
    // Requests may arrive as /.netlify/functions/api/... (rewrite) or /api/... ; the app expects /api/...
    const base = '/.netlify/functions/api';
    if (req.url.startsWith(base)) req.url = '/api' + (req.url.slice(base.length) || '/');
    next();
  });
  outer.use(createApp());
  return serverless(outer) as unknown as Handler;
}

export const handler: Handler = async (event, context) => {
  ready ??= init().catch((err) => { ready = null; throw err; });
  return (await ready)(event, context);
};
