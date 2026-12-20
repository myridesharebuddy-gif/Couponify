#!/usr/bin/env node
/**
 * Load approved coupons from a CSV file into a Couponify server.
 *
 *   COUPONIFY_API=https://your-api.onrender.com ADMIN_API_TOKEN=... node tools/import-coupons.mjs ../coupons/coupons.csv
 *
 * Add --dry-run to check the file without uploading anything.
 * Columns (header row required): store, code, title, discount, details, url, expires, category, online, in_store
 *   - code may be blank for "no code needed" deals
 *   - expires is YYYY-MM-DD (blank = no listed expiry)
 *   - online / in_store are yes or no
 * Lines starting with # are ignored. Running the same file again updates coupons instead of duplicating them.
 */
import fs from 'node:fs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const file = args.find((arg) => !arg.startsWith('--'));
if (!file) {
  console.error('Usage: node tools/import-coupons.mjs <coupons.csv> [--dry-run]');
  process.exit(1);
}

// Minimal CSV parser: handles quoted fields, escaped quotes ("") and commas/newlines inside quotes.
const parseCsv = (text) => {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((cell) => cell.trim() !== '') && !r[0].trim().startsWith('#'));
};

const [header, ...body] = parseCsv(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const columns = header.map((name) => name.trim().toLowerCase().replace(/\s+/g, '_'));
for (const required of ['store', 'title', 'url']) {
  if (!columns.includes(required)) {
    console.error(`Missing required column "${required}". Found: ${columns.join(', ')}`);
    process.exit(1);
  }
}
const coupons = body.map((cells) =>
  Object.fromEntries(columns.map((name, index) => [name, (cells[index] ?? '').trim()]).filter(([, value]) => value !== ''))
);
console.log(`Read ${coupons.length} coupons from ${file}`);
if (dryRun) {
  const problems = coupons.flatMap((c, i) => {
    const issues = [];
    if (!/^https:\/\//i.test(c.url ?? '')) issues.push('url must start with https://');
    if (c.expires && !/^\d{4}-\d{2}-\d{2}$/.test(c.expires)) issues.push('expires must be YYYY-MM-DD');
    if (c.expires && new Date(`${c.expires}T23:59:59-08:00`) < new Date()) issues.push('already expired');
    if (c.code && /\s/.test(c.code)) issues.push('code has a space');
    return issues.length ? [`row ${i + 1} (${c.store ?? '?'}): ${issues.join('; ')}`] : [];
  });
  console.log(problems.length ? problems.join('\n') : 'No problems found.');
  process.exit(problems.length ? 1 : 0);
}

const api = (process.env.COUPONIFY_API ?? '').replace(/\/+$/, '');
const token = process.env.ADMIN_API_TOKEN ?? '';
if (!api || !token) {
  console.error('Set COUPONIFY_API (your server URL) and ADMIN_API_TOKEN before importing.');
  process.exit(1);
}
const response = await fetch(`${api}/api/admin/coupons/import`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-admin-token': token },
  body: JSON.stringify({ coupons })
});
const result = await response.json().catch(() => ({}));
if (!response.ok) {
  console.error(`Import failed (${response.status}):`, result.error ?? result);
  process.exit(1);
}
console.log(`Imported ${result.imported} coupons.`);
const newStores = (result.items ?? []).filter((item) => !item.knownStore).map((item) => item.store);
if (newStores.length) console.log(`Stores not in the catalog yet (added as-is): ${[...new Set(newStores)].join(', ')}`);
for (const error of result.errors ?? []) console.log(`  row ${error.row}: ${error.error}`);
process.exit(result.errors?.length ? 1 : 0);
