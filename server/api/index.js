// Vercel entry point: runs the whole Express API as one function.
// Live multiplayer games (Socket.IO) are not started here.
import express from 'express';
import { jwtVerify } from 'jose';
import { createApp } from '../dist/app.js';
import { bootstrap } from '../dist/bootstrap.js';

const secret = process.env.API_PROXY_SECRET;
const key = secret ? new TextEncoder().encode(secret) : null;

// Requests come through Netlify, so Vercel sees Netlify's IP. Netlify signs them;
// only when the signature is valid do we trust its visitor-IP header (used by rate limits).
async function visitorIp(req) {
  const signature = req.headers['x-nf-sign'];
  const ip = req.headers['x-nf-client-connection-ip'];
  if (key && typeof signature === 'string' && typeof ip === 'string') {
    try {
      await jwtVerify(signature, key, { algorithms: ['HS256'] });
      return ip;
    } catch { /* bad signature: use Vercel's value */ }
  }
  return String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() || '0.0.0.0';
}

const server = express();
server.disable('x-powered-by');
server.use(async (req, _res, next) => {
  req.headers['x-forwarded-for'] = await visitorIp(req);
  next();
});
server.use(createApp());

let ready;
export default async function handler(req, res) {
  try {
    ready ??= bootstrap().catch((err) => { ready = undefined; throw err; });
    await ready;
  } catch (err) {
    console.error('Startup failed:', err);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: 'STARTING', message: 'The server could not start. Try again in a minute.' }));
  }
  return server(req, res);
}
