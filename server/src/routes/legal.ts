import { Router } from 'express';

/**
 * Public privacy policy and support pages. The App Store and Google Play both require a
 * privacy policy URL, and Apple requires a support URL. Set SUPPORT_EMAIL on the server.
 */
const router = Router();

const supportEmail = () => process.env.SUPPORT_EMAIL?.trim() || 'thesterlingblue@gmail.com';
const EFFECTIVE_DATE = 'December 20, 2026';

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

const page = (title: string, body: string) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} – Couponify</title>
<style>
  body{margin:0;background:#1F5A4E;color:#F4EAD3;font:17px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
  main{max-width:720px;margin:0 auto;padding:32px 20px 64px}
  h1{color:#D8C28A;font-size:30px;margin:0 0 4px} h2{color:#D8C28A;font-size:20px;margin:28px 0 6px}
  a{color:#D8C28A} .muted{opacity:.75;font-size:15px} li{margin:4px 0}
</style></head><body><main>${body}</main></body></html>`;

router.get('/privacy', (_req, res) => {
  const email = escapeHtml(supportEmail());
  res.type('html').send(
    page(
      'Privacy Policy',
      `<h1>Privacy Policy</h1><p class="muted">Effective ${EFFECTIVE_DATE}</p>
<p>Couponify helps you find, save and use coupon codes. We collect as little as possible, and we don't sell your information.</p>
<h2>What stays on your phone</h2>
<p>The coupons you save, mark as used or mark as expired are stored only on your device. You can clear them at any time in Settings, or by deleting the app.</p>
<h2>What we receive</h2>
<ul>
<li><strong>A random app ID.</strong> When you tap “It worked” or “Didn't work” on a coupon, the app sends a random ID created on your device, so each device's vote counts once. It isn't tied to your name, account, phone number or advertising ID.</li>
<li><strong>Coupons you share.</strong> If you submit a coupon, we receive the link, code and description you enter, so we can review it before publishing.</li>
<li><strong>Basic technical data.</strong> Like most online services, our server briefly processes your IP address to deliver content and block abuse such as spam. We don't use it to identify you.</li>
</ul>
<h2>What we don't do</h2>
<ul><li>No accounts, no sign-in, no contacts, location, camera or photos.</li>
<li>No advertising trackers, and no selling or sharing of personal information.</li></ul>
<h2>Links to stores</h2>
<p>Coupons link to retailers' websites. Those sites have their own privacy policies. Some links may be affiliate links, which means Couponify may earn a commission at no cost to you.</p>
<h2>Children</h2>
<p>Couponify isn't directed at children under 13, and we don't knowingly collect information from them.</p>
<h2>Changes and contact</h2>
<p>If this policy changes, we'll update the date above. Questions or requests: <a href="mailto:${email}">${email}</a>.</p>`
    )
  );
});

router.get('/support', (_req, res) => {
  const email = escapeHtml(supportEmail());
  res.type('html').send(
    page(
      'Help',
      `<h1>Couponify Help</h1>
<h2>A code didn't work</h2>
<p>Open the coupon and tap “Didn't work”. When several shoppers report the same code, it's pulled from the app for review. Retailers can end offers early or limit them to certain items or new customers, so check the terms on the coupon too.</p>
<h2>Sharing a coupon</h2>
<p>Tap the + button on the home screen and enter the offer link, the code and what it gives. Every submission is checked before it appears.</p>
<h2>Your saved coupons</h2>
<p>Saved coupons live on your phone only. Clear them in Settings, or delete the app to remove everything.</p>
<h2>Contact us</h2>
<p>Email <a href="mailto:${email}">${email}</a> and we'll get back to you.</p>
<p class="muted">Couponify is not affiliated with the listed stores unless stated. Offers may change or expire.</p>`
    )
  );
});

export default router;
