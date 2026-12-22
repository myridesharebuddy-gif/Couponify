import { Router } from 'express';
import { env } from '../env';
import { clearSessionCookie, createSessionCookie, hasValidSession, passwordMatches } from '../auth/admin';
import { rateLimit } from '../middleware/rateLimit';

const router = Router();
// Slow down passcode guessing: 8 tries per 15 minutes from one address.
const loginLimiter = rateLimit({ windowMs: 15 * 60_000, max: 8 });

router.get('/', (req, res) => {
  res.json({ configured: Boolean(env.adminPassword && env.adminApiToken), signedIn: hasValidSession(req) });
});

router.post('/', loginLimiter, (req, res) => {
  if (!env.adminPassword || !env.adminApiToken) {
    return res.status(503).json({ error: 'The admin passcode has not been set up yet.' });
  }
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  if (!passwordMatches(passcode)) {
    return res.status(401).json({ error: 'That passcode is not right.' });
  }
  res.setHeader('Set-Cookie', createSessionCookie());
  res.json({ ok: true });
});

router.delete('/', (_req, res) => {
  res.setHeader('Set-Cookie', clearSessionCookie());
  res.json({ ok: true });
});

export default router;
