import type { Coupon } from '../data/coupons';

export type CouponFilters = {
  query?: string;
  category?: string | null;
  storeName?: string | null;
  isOnline?: boolean;
  isInStore?: boolean;
  showExpired?: boolean;
  expiredCouponIds?: string[];
};

export const isCouponExpired = (coupon: Coupon, expiredCouponIds: string[] = []) => {
  if (expiredCouponIds.includes(coupon.id)) {
    return true;
  }

  if (!coupon.expirationDate) {
    return false;
  }

  const expirationTime = new Date(coupon.expirationDate).getTime();
  if (Number.isNaN(expirationTime)) {
    return false;
  }

  return expirationTime < Date.now();
};

export const formatExpiration = (coupon: Coupon) => {
  if (!coupon.expirationDate) {
    return 'No expiration listed';
  }

  const date = new Date(coupon.expirationDate);
  if (Number.isNaN(date.getTime())) {
    return 'No expiration listed';
  }

  return `Expires ${date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;
};

export const filterCoupons = (couponList: Coupon[], filters: CouponFilters) => {
  const query = filters.query?.trim().toLowerCase();
  const expiredIds = filters.expiredCouponIds ?? [];

  return couponList.filter((coupon) => {
    if (!filters.showExpired && isCouponExpired(coupon, expiredIds)) {
      return false;
    }

    if (filters.category && coupon.category !== filters.category) {
      return false;
    }

    if (filters.storeName && coupon.storeName !== filters.storeName) {
      return false;
    }

    if (filters.isOnline && !coupon.isOnline) {
      return false;
    }

    if (filters.isInStore && !coupon.isInStore) {
      return false;
    }

    if (!query) {
      return true;
    }

    const searchText = [
      coupon.title,
      coupon.storeName,
      coupon.category,
      coupon.description,
      coupon.code,
      coupon.discountText,
    ]
      .join(' ')
      .toLowerCase();

    return searchText.includes(query);
  });
};
