import { Router, type CookieOptions, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { LoginSchema, type AuthResponse } from '@loons-santa/shared';
import { env } from '../../config/env.js';
import { login, logout, refresh, type Session } from './service.js';

export const authRouter = Router();

const COOKIE = 'ls_rt';
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/api/auth',
};

function sendSession(res: Response, session: Session) {
  res.cookie(COOKIE, session.refreshToken, { ...cookieOptions, maxAge: env.REFRESH_TOKEN_TTL_DAYS * 86_400_000 });
  res.set('Cache-Control', 'no-store');
  res.json({ accessToken: session.accessToken, user: session.user } satisfies AuthResponse);
}

// Slows down password guessing: 10 failed attempts per IP per 15 minutes.
const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'TOO_MANY_ATTEMPTS', message: 'Too many sign-in attempts. Try again in a few minutes.' },
});

/** POST /api/auth/login  { email, password } → { accessToken, user } + refresh cookie */
authRouter.post('/login', loginLimiter, async (req, res) => {
  const input = LoginSchema.parse(req.body);
  sendSession(res, await login(input, req.get('user-agent')));
});

/** POST /api/auth/refresh  (refresh cookie) → { accessToken, user } + rotated cookie */
authRouter.post('/refresh', async (req, res) => {
  try {
    sendSession(res, await refresh(req.cookies?.[COOKIE], req.get('user-agent')));
  } catch (err) {
    res.clearCookie(COOKIE, cookieOptions);
    throw err;
  }
});

/** POST /api/auth/logout  → 204, clears the cookie */
authRouter.post('/logout', async (req, res) => {
  await logout(req.cookies?.[COOKIE]);
  res.clearCookie(COOKIE, cookieOptions);
  res.status(204).end();
});
