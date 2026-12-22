import { getDb } from '../db';
import { normalizeCoupon } from '../normalization/normalizeCoupon';
import { adaptLegacyCoupon, upsertNormalizedCoupon } from './normalizedCouponRepository';

type SubmissionStatus = 'pending' | 'approved' | 'rejected';

type SubmissionRow = {
  id: string;
  store: string | null;
  storeId: string | null;
  description: string | null;
  code: string | null;
  link: string;
  expiresAtISO: string | null;
  postedAtISO: string;
  status: SubmissionStatus;
  reviewedAt: string | null;
  reviewNote: string | null;
};

export const listSubmissions = async (status: SubmissionStatus = 'pending') => {
  const db = await getDb();
  return db.all<SubmissionRow[]>(
    `SELECT id, store, storeId, description, code, link, expiresAtISO, postedAtISO, status, reviewedAt, reviewNote
     FROM submissions WHERE status = ? ORDER BY postedAtISO DESC`,
    status,
  );
};

const getPendingSubmission = async (id: string) => {
  const db = await getDb();
  const submission = await db.get<SubmissionRow>(
    `SELECT id, store, storeId, description, code, link, expiresAtISO, postedAtISO, status, reviewedAt, reviewNote
     FROM submissions WHERE id = ? LIMIT 1`,
    id,
  );
  if (!submission) throw new Error('Submission not found.');
  if (submission.status !== 'pending') throw new Error('Submission has already been reviewed.');
  return submission;
};

export const approveSubmission = async (id: string, reviewNote?: string) => {
  const submission = await getPendingSubmission(id);
  if (!submission.code || !submission.description || !submission.store || submission.storeId === 'unknown') {
    throw new Error('The submission needs a known store, code, and offer details before approval.');
  }

  const coupon = normalizeCoupon({
    id: `community:${submission.id}`,
    store: submission.store,
    domain: submission.link,
    deal: submission.description,
    code: submission.code,
    source: 'community',
    sourceUrl: submission.link,
    createdAt: submission.postedAtISO,
    expiresAt: submission.expiresAtISO,
    confidence: 90,
    verified: true,
  });
  if (!coupon) throw new Error('Submission contains an invalid code or offer URL.');

  const normalized = adaptLegacyCoupon(coupon);
  normalized.status = 'active';
  normalized.verified = true;
  normalized.verifiedCount = 1;
  await upsertNormalizedCoupon(normalized);

  const db = await getDb();
  await db.run(
    `UPDATE submissions SET status = 'approved', reviewedAt = ?, reviewNote = ? WHERE id = ?`,
    new Date().toISOString(),
    reviewNote?.trim() || null,
    id,
  );
};

export const rejectSubmission = async (id: string, reviewNote?: string) => {
  await getPendingSubmission(id);
  const db = await getDb();
  await db.run(
    `UPDATE submissions SET status = 'rejected', reviewedAt = ?, reviewNote = ? WHERE id = ?`,
    new Date().toISOString(),
    reviewNote?.trim() || null,
    id,
  );
};

/** Portal approval: the owner reviews and completes the shared offer, then it is published like any other offer. */
export const publishSubmission = async (id: string, saveOffer: () => Promise<unknown>, reviewNote?: string) => {
  await getPendingSubmission(id);
  const saved = await saveOffer();
  const db = await getDb();
  await db.run(
    `UPDATE submissions SET status = 'approved', reviewedAt = ?, reviewNote = ? WHERE id = ?`,
    new Date().toISOString(),
    reviewNote?.trim() || 'Published from the admin portal',
    id,
  );
  return saved;
};
