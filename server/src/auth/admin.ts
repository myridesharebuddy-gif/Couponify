import crypto from 'crypto';
import type { Request, Response } from 'express';
import { env } from '../env';

export const SESSION_COOKIE = 'cpn_admin';
const SESSION_DAYS = 30;

const safeEqual = (a: string, b: string) => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

// Sessions are signed with the server's admin token, so no extra secret is needed.
const sign = (value: string) => crypto.createHmac('sha256', `${env.adminApiToken}|${env.adminPassword}`).update(value).digest('hex');

export const passwordMatches = (provided: string) => Boolean(env.adminPassword) && safeEqual(provided, env.adminPassword);

export const createSessionCookie = () => {
  const expires = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const value = `${expires}.${sign(String(expires))}`;
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 24 * 60 * 60}`;
};

export const clearSessionCookie = () => `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

const readCookie = (req: Request, name: string) => {
  const header = req.header('cookie') ?? '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return '';
};

export const hasValidSession = (req: Request) => {
  if (!env.adminApiToken || !env.adminPassword) return false;
  const [expires, signature] = readCookie(req, SESSION_COOKIE).split('.');
  if (!expires || !signature || Number(expires) < Date.now()) return false;
  return safeEqual(signature, sign(expires));
};

/**
 * Admin access: either the x-admin-token header (scripts and the CSV import tool) or a signed-in
 * portal session. Portal writes must also send x-couponify-admin, which a cross-site form can't add.
 */
export const requireAdmin = (req: Request, res: Response) => {
  if (!env.adminApiToken) {
    res.status(503).json({ error: 'Administrative access is not configured.' });
    return false;
  }

  const provided = req.header('x-admin-token')?.trim() ?? '';
  if (provided && safeEqual(provided, env.adminApiToken)) {
    return true;
  }

  if (hasValidSession(req)) {
    const isWrite = req.method !== 'GET' && req.method !== 'HEAD';
    if (!isWrite || req.header('x-couponify-admin') === '1') {
      return true;
    }
  }

  res.status(401).json({ error: 'Unauthorized' });
  return false;
};
