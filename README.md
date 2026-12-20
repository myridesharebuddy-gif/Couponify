# Couponify

Couponify is a native coupon organizer backed by a moderated coupon API. The iOS client never ships template offers: it displays only active records returned by the API.

## Local development

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

In a second terminal:

```bash
cd client
npm install
EXPO_PUBLIC_API_BASE_URL=http://YOUR_LAN_IP:4000 npx expo start
```

## Loading coupons

Coupons you have checked yourself (or that come from an affiliate/partner feed whose terms allow publishing) go live through the admin import:

```bash
cd server
node tools/import-coupons.mjs ../coupons/starter-offers.csv --dry-run     # check the file first
COUPONIFY_API=https://YOUR-API.onrender.com ADMIN_API_TOKEN=... \
  node tools/import-coupons.mjs ../coupons/starter-offers.csv
```

- Copy `coupons/TEMPLATE.csv` to start a new batch. Columns: store, code (blank = no code needed), title, discount, details, url (https), expires (YYYY-MM-DD), category, online, in_store.
- Store names are matched to the 385-store catalog in `server/config/stores.json` (22 categories). Unknown stores are still accepted and shown as-is.
- Re-importing the same file updates coupons instead of duplicating them.
- Admin API (header `x-admin-token`): `GET /api/admin/coupons`, `POST /api/admin/coupons/:id/remove`, `POST /api/admin/coupons/:id/restore`, plus the submission review endpoints.
- Three different devices tapping "Didn't work" pulls a coupon from the feed until you restore it.

## Production release

1. Deploy `server/` with its [deployment guide](server/DEPLOYMENT.md) and a persistent `/data` volume. Set `ADMIN_API_TOKEN` and `SUPPORT_EMAIL`.
2. Check `https://YOUR-API/health`, `/privacy` and `/support`. Use the last two as the Privacy Policy URL and Support URL in App Store Connect and Google Play.
3. Import your coupons (above) and confirm they appear in `/api/deals`.
4. Add the API's public HTTPS URL to EAS production as `EXPO_PUBLIC_API_BASE_URL`.
5. Build and submit from `client/`: `npx eas build --platform ios --profile production`, then `npx eas submit -p ios`. Android: `npx eas build --platform android --profile production`.

Do not enable scraped or unlicensed feeds. Connect an affiliate or partner feed only after its publishing terms allow use in Couponify.

`_archive/` holds the pre-fix backup and the unused code and config that were moved out of the build on 2026-12-20. It is not part of the app.
