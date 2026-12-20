import crypto from 'crypto';
import type { Request, Response } from 'express';
import { env } from '../env';

export const requireAdmin = (req: Request, res: Response) => {
  if (!env.adminApiToken) {
    res.status(503).json({ error: 'Administrative access is not configured.' });
    return false;
  }

  const provided = req.header('x-admin-token')?.trim() ?? '';
  const expected = env.adminApiToken;
  const matches =
    provided.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected));

  if (!matches) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }

  return true;
};
