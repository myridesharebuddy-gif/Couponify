import crypto from 'crypto';
import { z } from 'zod';
import { getDb } from '../db';
import { getStoreRegistry, type StoreEntry } from '../feed/config';
import { computeScores } from '../feed/scorer';
import { canonicalizeUrl, dedupeKey, extractDomain } from '../feed/utils';

/**
 * Admin-approved ("curated") coupons. These are offers you have checked yourself or
 * received from an affiliate/partner feed whose terms let you publish them. They go
 * live immediately with verified = 1, so the feed always shows them until they expire
 * or you remove them.
 */

const yesNo = z
  .union([z.boolean(), z.string()])
  .optional()
  .transform((value) => {
    if (typeof value === 'boolean') return value;
    if (value === undefined || value.trim() === '') return undefined;
    return ['y', 'yes', 'true', '1'].includes(value.trim().toLowerCase());
  });

export const curatedCouponSchema = z.object({
  store: z.string().trim().min(1, 'store is required').max(80),
  code: z
    .string()
    .trim()
    .max(64)
    .optional()
    .transform((value) => (value ?? '').toUpperCase())
    .refine((value) => !/\s/.test(value), 'code cannot contain spaces'),
  title: z.string().trim().min(3, 'title is required').max(140),
  discount: z.string().trim().max(40).optional().default(''),
  details: z.string().trim().max(600).optional().default(''),
  url: z
    .string()
    .trim()
    .url('url must be a full link')
    .refine((value) => value.toLowerCase().startsWith('https://'), 'url must start with https://'),
  expires: z
    .string()
    .trim()
    .optional()
    .default('')
    .refine((value) => value === '' || /^\d{4}-\d{2}-\d{2}$/.test(value), 'expires must look like 2027-01-31'),
  category: z.string().trim().max(40).optional().default(''),
  online: yesNo,
  in_store: yesNo
});

export type CuratedCouponInput = z.input<typeof curatedCouponSchema>;

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const findStore = (name: string, domain: string): StoreEntry | undefined => {
  const needle = name.trim().toLowerCase();
  const slug = slugify(name);
  const registry = getStoreRegistry();
  return (
    registry.find((store) => store.id === slug || store.name.toLowerCase() === needle) ??
    registry.find((store) => store.aliases.some((alias) => alias.toLowerCase() === needle)) ??
    registry.find((store) => store.domains.some((d) => domain === d || domain.endsWith(`.${d}`)))
  );
};

// Treat "expires 2027-01-31" as the end of that day everywhere in the US.
const toExpiryIso = (date: string) => (date ? new Date(`${date}T23:59:59-08:00`).toISOString() : null);

export const upsertCuratedCoupon = async (raw: unknown) => {
  const input = curatedCouponSchema.parse(raw);
  const canonicalUrl = canonicalizeUrl(input.url);
  const domain = extractDomain(canonicalUrl);
  const store = findStore(input.store, domain);
  const storeId = store?.id ?? slugify(input.store);
  const storeName = store?.name ?? input.store;
  const category = input.category || store?.categories?.[0] || 'Other';
  const expiresAt = toExpiryIso(input.expires);
  if (expiresAt && new Date(expiresAt).getTime() < Date.now()) {
    throw new Error('this coupon has already expired');
  }

  const now = new Date().toISOString();
  const key = dedupeKey(storeId, input.code, canonicalUrl, input.title);
  const id = `cur_${crypto.createHash('sha1').update(`${storeId}|${input.code}|${input.title.toLowerCase()}`).digest('hex').slice(0, 16)}`;
  const scores = computeScores({
    trustWeight: 1,
    createdAt: now,
    expiresAt,
    code: input.code,
    consensus: 1,
    storePopularity: store?.popularityWeight ?? 0,
    isUnknownStore: false
  });

  const db = await getDb();
  // A scraped or older copy of the same offer would block the unique dedupe index.
  await db.run('DELETE FROM normalized_coupons WHERE dedupeKey = ? AND id != ?', key, id);
  await db.run(
    `
      INSERT INTO normalized_coupons (
        id, store, storeId, domain, deal, title, code, source, sourceUrl, canonicalUrl, dedupeKey,
        createdAt, updatedAt, expiresAt, trustWeight, confidenceScore, hotScore, verifiedScore,
        consensus, status, verified, verifiedCount, lastVerifiedAt, confidenceReasons,
        category, discountText, terms, isOnline, isInStore
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'curated', ?, ?, ?, ?, ?, ?, 1, 100, ?, 100, 1, 'active', 1, 1, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        store = excluded.store, storeId = excluded.storeId, domain = excluded.domain, deal = excluded.deal,
        title = excluded.title, code = excluded.code, sourceUrl = excluded.sourceUrl,
        canonicalUrl = excluded.canonicalUrl, dedupeKey = excluded.dedupeKey, updatedAt = excluded.updatedAt,
        expiresAt = excluded.expiresAt, status = 'active', verified = 1, lastVerifiedAt = excluded.lastVerifiedAt,
        category = excluded.category, discountText = excluded.discountText, terms = excluded.terms,
        isOnline = excluded.isOnline, isInStore = excluded.isInStore
    `,
    id,
    storeName,
    storeId,
    domain,
    input.details || input.title,
    input.title,
    input.code,
    input.url,
    canonicalUrl,
    key,
    now,
    now,
    expiresAt,
    scores.hotScore,
    now,
    JSON.stringify(['Approved by Couponify']),
    category,
    input.discount,
    input.details,
    input.online ?? true ? 1 : 0,
    input.in_store ?? false ? 1 : 0
  );
  return { id, store: storeName, storeId, category, knownStore: Boolean(store) };
};

export const importCuratedCoupons = async (rows: unknown[]) => {
  const imported: Awaited<ReturnType<typeof upsertCuratedCoupon>>[] = [];
  const errors: { row: number; error: string }[] = [];
  for (const [index, row] of rows.entries()) {
    try {
      imported.push(await upsertCuratedCoupon(row));
    } catch (error) {
      const message =
        error instanceof z.ZodError
          ? error.issues.map((issue) => `${issue.path.join('.') || 'row'}: ${issue.message}`).join('; ')
          : error instanceof Error
            ? error.message
            : 'unknown error';
      errors.push({ row: index + 1, error: message });
    }
  }
  return { imported: imported.length, errors, items: imported };
};

export const listCouponsForAdmin = async (status?: string) => {
  const db = await getDb();
  const rows = status
    ? await db.all<any[]>(
        'SELECT id, store, code, title, category, expiresAt, status, reportCount, verifiedCount, source FROM normalized_coupons WHERE status = ? ORDER BY updatedAt DESC LIMIT 500',
        status
      )
    : await db.all<any[]>(
        "SELECT id, store, code, title, category, expiresAt, status, reportCount, verifiedCount, source FROM normalized_coupons WHERE source = 'curated' OR status IN ('active','community_verified','reported') ORDER BY updatedAt DESC LIMIT 500"
      );
  return rows;
};

export const setCouponStatus = async (id: string, status: 'removed' | 'active') => {
  const db = await getDb();
  const result = await db.run('UPDATE normalized_coupons SET status = ?, updatedAt = ? WHERE id = ?', status, new Date().toISOString(), id);
  if (!result.changes) {
    throw new Error('Coupon not found');
  }
  if (status === 'active') {
    // Restoring a reported coupon clears the old reports so it isn't pulled again straight away.
    await db.run('UPDATE normalized_coupons SET reportCount = 0 WHERE id = ?', id);
    await db.run("DELETE FROM deal_feedback WHERE dealId = ? AND kind = 'report'", id);
  }
};
