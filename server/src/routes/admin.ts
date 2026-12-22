import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../auth/admin';
import { runFeedCycle } from '../feed/worker';
import { getAdminStats } from '../services/adminStats';
import { approveSubmission, listSubmissions, publishSubmission, rejectSubmission } from '../services/submissionReview';
import {
  getAdminOverview,
  getCouponForAdmin,
  importCuratedCoupons,
  listCouponsForAdmin,
  setCouponStatus,
  updateCuratedCoupon,
  upsertCuratedCoupon
} from '../services/curatedCoupons';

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

router.get('/overview', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json(await getAdminOverview());
});

const errorText = (error: unknown) => {
  if (error && typeof error === 'object' && 'issues' in error) {
    const issues = (error as { issues: Array<{ path: Array<string | number>; message: string }> }).issues;
    return issues.map((issue) => (issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message)).join('; ');
  }
  return error instanceof Error ? error.message : 'Unable to save coupon';
};

router.post('/coupons', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    res.json(await upsertCuratedCoupon(req.body ?? {}));
  } catch (error) {
    res.status(400).json({ error: errorText(error) });
  }
});

router.get('/coupons/:id', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const coupon = await getCouponForAdmin(req.params.id);
  if (!coupon) return res.status(404).json({ error: 'Coupon not found' });
  res.json(coupon);
});

router.put('/coupons/:id', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    res.json(await updateCuratedCoupon(req.params.id, req.body ?? {}));
  } catch (error) {
    const message = errorText(error);
    res.status(message === 'Coupon not found' ? 404 : 400).json({ error: message });
  }
});

router.post('/submissions/:id/publish', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    res.json(await publishSubmission(req.params.id, () => upsertCuratedCoupon(req.body ?? {})));
  } catch (error) {
    res.status(400).json({ error: errorText(error) });
  }
});

export default router;
