import fs from 'fs';
import path from 'path';
import { getDb } from '../db';
import { importCuratedCoupons } from './curatedCoupons';

// Minimal CSV parser: quoted fields, escaped quotes ("") and commas/newlines inside quotes.
// Lines starting with # are comments.
export const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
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

/**
 * On a brand-new database (no admin-approved coupons yet), load the bundled starter offers
 * so a fresh server isn't empty. Never runs again once any curated coupon exists, so offers
 * you remove later are not brought back.
 */
export const seedStarterOffersIfEmpty = async () => {
  const file = path.resolve(__dirname, '../../data/starter-offers.csv');
  if (!fs.existsSync(file)) return;
  const db = await getDb();
  const row = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM normalized_coupons WHERE verified = 1');
  if ((row?.n ?? 0) > 0) return;
  const [header, ...body] = parseCsv(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  const columns = header.map((name) => name.trim().toLowerCase().replace(/\s+/g, '_'));
  const coupons = body.map((cells) =>
    Object.fromEntries(
      columns.map((name, index) => [name, (cells[index] ?? '').trim()]).filter(([, value]) => value !== '')
    )
  );
  const result = await importCuratedCoupons(coupons);
  console.log(`Seeded ${result.imported} starter offers` + (result.errors.length ? ` (${result.errors.length} errors)` : ''));
  for (const e of result.errors) console.warn(`  starter row ${e.row}: ${e.error}`);
};
