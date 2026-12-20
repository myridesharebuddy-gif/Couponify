import AsyncStorage from '@react-native-async-storage/async-storage';

const SAVED_COUPON_IDS_KEY = 'couponify.savedCouponIds';
const USED_COUPON_IDS_KEY = 'couponify.usedCouponIds';
const EXPIRED_COUPON_IDS_KEY = 'couponify.expiredCouponIds';

const readIds = async (key: string): Promise<string[]> => {
  const rawValue = await AsyncStorage.getItem(key);
  if (!rawValue) {
    return [];
  }

  try {
    const parsed = JSON.parse(rawValue);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
};

const writeIds = async (key: string, ids: string[]) => {
  const uniqueIds = Array.from(new Set(ids));
  await AsyncStorage.setItem(key, JSON.stringify(uniqueIds));
  return uniqueIds;
};

export const getSavedCouponIds = () => readIds(SAVED_COUPON_IDS_KEY);

export const getUsedCouponIds = () => readIds(USED_COUPON_IDS_KEY);

export const getExpiredCouponIds = () => readIds(EXPIRED_COUPON_IDS_KEY);

export const saveCouponId = async (couponId: string) => {
  const ids = await getSavedCouponIds();
  return writeIds(SAVED_COUPON_IDS_KEY, [...ids, couponId]);
};

export const removeSavedCouponId = async (couponId: string) => {
  const ids = await getSavedCouponIds();
  return writeIds(
    SAVED_COUPON_IDS_KEY,
    ids.filter((id) => id !== couponId),
  );
};

export const toggleSavedCoupon = async (couponId: string) => {
  const ids = await getSavedCouponIds();
  const isSaved = ids.includes(couponId);
  const nextIds = isSaved ? ids.filter((id) => id !== couponId) : [...ids, couponId];
  return writeIds(SAVED_COUPON_IDS_KEY, nextIds);
};

export const markCouponUsed = async (couponId: string) => {
  const ids = await getUsedCouponIds();
  return writeIds(USED_COUPON_IDS_KEY, [...ids, couponId]);
};

export const markCouponExpired = async (couponId: string) => {
  const ids = await getExpiredCouponIds();
  return writeIds(EXPIRED_COUPON_IDS_KEY, [...ids, couponId]);
};

export const clearSavedCoupons = async () => {
  await AsyncStorage.removeItem(SAVED_COUPON_IDS_KEY);
  return [];
};
