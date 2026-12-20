# Couponify API deployment

Deploy the `server` directory as a Docker service with a persistent volume mounted at `/data`.

Required environment variables:

```text
DATABASE_PATH=/data/couponify.sqlite
ADMIN_API_TOKEN=<long random secret>
PORT=4000
INGEST_CRON=0 */6 * * *
```

The service health check is `GET /health`.

After deployment, add the public HTTPS URL to the EAS production environment as:

```text
EXPO_PUBLIC_API_BASE_URL=https://your-api-host.example
```

Do not publish an iOS build until `GET https://your-api-host.example/health` returns `{ "ok": true }` and `GET /api/deals` returns real approved offers.

## Publishing reviewed community offers

1. A user posts an offer with `POST /api/submissions`; it stays `pending`.
2. Review the pending queue with `GET /api/admin/submissions` and the `x-admin-token` header.
3. Confirm the code and offer URL against the merchant source.
4. Approve with `POST /api/admin/submissions/:id/approve`. Approved offers are the only community records inserted into the public feed.

The API does not ship with a default third-party coupon scraper. Connect only an affiliate feed or partner API whose publishing terms permit use in Couponify.
