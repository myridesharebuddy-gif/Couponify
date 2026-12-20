import { Router } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import { getDb } from '../db';
import { resolveStoreFromDomain } from '../feed/storeRegistry';
import { canonicalizeUrl, extractDomain } from '../feed/utils';

const router = Router();

const submissionSchema = z.object({
  website: z.string().url(),
  code: z.string().trim().min(4).max(64),
  notes: z.string().trim().min(5).max(500)
});

router.post('/', async (req, res) => {
  const parsed = submissionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.message });
  }
  const db = await getDb();
  const canonical = canonicalizeUrl(parsed.data.website);
  if (!canonical.startsWith('https://')) {
    return res.status(400).json({ error: 'A secure https offer URL is required.' });
  }
  const domain = extractDomain(canonical);
  const store = resolveStoreFromDomain(domain);
  const now = new Date().toISOString();
  await db.run(
    `
      INSERT INTO submissions (
        id, store, storeId, storeNameSnapshot, storeWebsiteSnapshot,
        description, code, link, expiresAtISO, postedAtISO, category
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    crypto.randomUUID(),
    store?.name ?? 'Unknown store',
    store?.id ?? 'unknown',
    store?.name ?? 'Unknown store',
    store?.domains[0] ?? canonical,
    parsed.data.notes,
    parsed.data.code,
    canonical,
    null,
    now,
    'community'
  );
  res.status(201).json({ ok: true, status: 'pending' });
});

export default router;
