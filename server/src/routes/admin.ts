import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../auth/admin';
import { runFeedCycle } from '../feed/worker';
import { getAdminStats } from '../services/adminStats';
import { approveSubmission, listSubmissions, rejectSubmission } from '../services/submissionReview';
import { importCuratedCoupons, listCouponsForAdmin, setCouponStatus } from '../services/curatedCoupons';

const router = Router();

const reviewSchema = z.object({ reviewNote: z.string().max(500).optional() });

router.post('/refresh', async (req, res) => {
  if (!requireAdmin(req, res)) {
    return;
  }
  await runFeedCycle();
  res.json({ ok: true });
});

router.post('/ingest', async (req, res) => {
  if (!requireAdmin(req, res)) {
    return;
  }
  await runFeedCycle();
  res.json({ ok: true });
});

router.get('/stats', async (req, res) => {
  if (!requireAdmin(req, res)) {
    return;
  }
  try {
    const stats = await getAdminStats();
    res.json(stats);
  } catch (error) {
    console.error('Failed to build admin stats', error);
    res.status(500).json({ error: 'Unable to fetch stats' });
  }
});

router.get('/submissions', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const status = req.query.status === 'approved' || req.query.status === 'rejected' ? req.query.status : 'pending';
  res.json({ items: await listSubmissions(status) });
});

router.post('/submissions/:id/approve', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const parsed = reviewSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
  try {
    await approveSubmission(req.params.id, parsed.data.reviewNote);
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Unable to approve submission.' });
  }
});

router.post('/submissions/:id/reject', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const parsed = reviewSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
  try {
    await rejectSubmission(req.params.id, parsed.data.reviewNote);
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Unable to reject submission.' });
  }
});

// Bulk-load coupons you have approved: { "coupons": [ { store, code, title, discount, details, url, expires, category, online, in_store } ] }
const importSchema = z.object({ coupons: z.array(z.record(z.unknown())).min(1).max(1000) });

router.post('/coupons/import', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const parsed = importSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
  try {
    res.json(await importCuratedCoupons(parsed.data.coupons));
  } catch (error) {
    console.error('Coupon import failed', error);
    res.status(500).json({ error: 'Unable to import coupons' });
  }
});

router.get('/coupons', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  res.json({ items: await listCouponsForAdmin(status) });
});

router.post('/coupons/:id/remove', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    await setCouponStatus(req.params.id, 'removed');
    res.json({ ok: true });
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : 'Coupon not found' });
  }
});

router.post('/coupons/:id/restore', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    await setCouponStatus(req.params.id, 'active');
    res.json({ ok: true });
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : 'Coupon not found' });
  }
});

export default router;
