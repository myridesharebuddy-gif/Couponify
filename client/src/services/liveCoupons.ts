import { toCoupon, type Coupon } from '../data/coupons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApiBaseUrl } from '../config/apiBase';
import { apiClient } from '../lib/apiClient';
import type { DealItem } from '../types/coupon';

type DealsResponse = {
  items: DealItem[];
  nextCursor: string | null;
};

const errorMessage = (message?: string) => message || 'Coupon service is temporarily unavailable.';

export const fetchLiveCoupons = async (): Promise<Coupon[]> => {
  const response = await apiClient<DealsResponse>('/api/deals?sort=hot&limit=100');
  if (!response.ok) {
    throw new Error(errorMessage('message' in response ? response.message : undefined));
  }
  return response.data.items.map(toCoupon);
};

export const submitCouponForReview = async (payload: {
  store: string;
  website: string;
  code: string;
  notes: string;
}) => {
  const response = await apiClient<{ ok: true }>('/api/submissions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(errorMessage('message' in response ? response.message : undefined));
  }
};

// A random ID kept on this device, so the server can count one "worked / didn't work" vote per device.
// It is not linked to the person or the hardware.
const DEVICE_ID_KEY = 'couponify_device_id';
let cachedDeviceId: string | null = null;

const getDeviceId = async () => {
  if (cachedDeviceId) return cachedDeviceId;
  const stored = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (stored) {
    cachedDeviceId = stored;
    return stored;
  }
  const generated = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random()
    .toString(36)
    .slice(2)}`;
  await AsyncStorage.setItem(DEVICE_ID_KEY, generated);
  cachedDeviceId = generated;
  return generated;
};

export const sendCouponFeedback = async (couponId: string, kind: 'verify' | 'report') => {
  const deviceId = await getDeviceId();
  const response = await apiClient<{ ok: true }>(`/api/deals/${encodeURIComponent(couponId)}/${kind}`, {
    method: 'POST',
    headers: { 'x-device-id': deviceId },
  });
  if (!response.ok) {
    throw new Error(errorMessage('message' in response ? response.message : undefined));
  }
};

/** Pages served by the Couponify API: privacy policy and support. Null until the API URL is configured. */
export const getLegalUrl = (page: 'privacy' | 'support') => {
  const base = getApiBaseUrl();
  return base ? `${base}/${page}` : null;
};
