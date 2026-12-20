import type { DealItem } from '../types/coupon';

export type Coupon = {
  id: string;
  title: string;
  storeName: string;
  category: string;
  description: string;
  code: string;
  discountText: string;
  expirationDate: string | null;
  terms: string;
  imageUrl: string | null;
  isOnline: boolean;
  isInStore: boolean;
  sourceUrl: string;
  createdAt: string;
  updatedAt: string;
};

const DEFAULT_TERMS = 'Review the offer source for current restrictions and eligibility.';

const categoryFor = (deal: DealItem) => {
  if (deal.category?.trim()) return deal.category.trim();
  return deal.source?.toLowerCase() === 'community' ? 'Community' : 'Other';
};

// Pull a short headline like "20% off" or "$10 off" out of the offer text when none was supplied.
const discountFor = (deal: DealItem) => {
  if (deal.discountText?.trim()) return deal.discountText.trim();
  const text = `${deal.title ?? ''} ${deal.deal ?? ''}`;
  const match =
    text.match(/\b\d{1,2}%\s*off\b/i) ??
    text.match(/\$\d+(?:\.\d{2})?\s*off\b/i) ??
    text.match(/\bfree shipping\b/i) ??
    text.match(/\bBOGO\b|buy one,? get one/i);
  if (match) return match[0].replace(/^./, (c) => c.toUpperCase());
  return deal.code ? 'Promo code' : 'Deal';
};

export const toCoupon = (deal: DealItem): Coupon => ({
  id: deal.id,
  title: deal.title || deal.deal,
  storeName: deal.store,
  category: categoryFor(deal),
  description: deal.deal && deal.deal !== deal.title ? deal.deal : '',
  code: deal.code ?? '',
  discountText: discountFor(deal),
  expirationDate: deal.expiresAt || null,
  terms: deal.terms?.trim() || DEFAULT_TERMS,
  imageUrl: null,
  isOnline: deal.isOnline ?? true,
  isInStore: deal.isInStore ?? false,
  sourceUrl: deal.sourceUrl,
  createdAt: deal.createdAt,
  updatedAt: deal.updatedAt,
});
