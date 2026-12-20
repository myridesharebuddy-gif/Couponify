import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Coupon } from '../data/coupons';
import { palette } from '../theme/palette';
import { formatExpiration } from '../utils/couponFilters';

type Props = {
  coupon: Coupon;
  isSaved: boolean;
  isUsed?: boolean;
  isExpired?: boolean;
  onPress: () => void;
  onToggleSaved: () => void;
};

const CouponCard = ({ coupon, isSaved, isUsed = false, isExpired = false, onPress, onToggleSaved }: Props) => (
  <Pressable onPress={onPress} style={[styles.card, isExpired && styles.expiredCard]}>
    <View style={styles.topRow}>
      <View style={styles.storeMark}>
        <Text style={styles.storeInitial}>{coupon.storeName.slice(0, 1)}</Text>
      </View>
      <View style={styles.headerText}>
        <Text style={styles.storeName} numberOfLines={1}>
          {coupon.storeName}
        </Text>
        <Text style={styles.category} numberOfLines={1}>
          {coupon.category}
        </Text>
      </View>
      <Pressable
        onPress={onToggleSaved}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={isSaved ? 'Remove saved coupon' : 'Save coupon'}
        style={styles.saveButton}
      >
        <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={22} color={palette.gold} />
      </Pressable>
    </View>

    <Text style={styles.discount}>{coupon.discountText}</Text>
    <Text style={styles.title} numberOfLines={2}>
      {coupon.title}
    </Text>
    {coupon.description ? (
      <Text style={styles.description} numberOfLines={2}>
        {coupon.description}
      </Text>
    ) : null}

    <View style={styles.metaRow}>
      <View style={styles.codePill}>
        <Text style={styles.codeText}>{coupon.code || 'No code needed'}</Text>
      </View>
      <Text style={[styles.expiration, isExpired && styles.expiredText]}>{formatExpiration(coupon)}</Text>
    </View>

    <View style={styles.badgeRow}>
      {coupon.isOnline ? <Text style={styles.badge}>Online</Text> : null}
      {coupon.isInStore ? <Text style={styles.badge}>In store</Text> : null}
      {isUsed ? <Text style={styles.usedBadge}>Used</Text> : null}
      {isExpired ? <Text style={styles.expiredBadge}>Expired</Text> : null}
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  card: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.gold,
    backgroundColor: palette.emeraldDeep,
    padding: 16,
    marginBottom: 12,
  },
  expiredCard: {
    opacity: 0.62,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  storeMark: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: palette.emerald,
  },
  storeInitial: {
    color: palette.gold,
    fontSize: 18,
    fontWeight: '900',
  },
  headerText: {
    flex: 1,
  },
  storeName: {
    color: palette.cream,
    fontSize: 15,
    fontWeight: '800',
  },
  category: {
    color: palette.goldMuted,
    fontSize: 13,
    marginTop: 2,
  },
  saveButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discount: {
    color: palette.gold,
    fontSize: 28,
    fontWeight: '900',
    marginTop: 14,
  },
  title: {
    color: palette.cream,
    fontSize: 17,
    fontWeight: '800',
    marginTop: 6,
  },
  description: {
    color: palette.goldMuted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    flexWrap: 'wrap',
  },
  codePill: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.gold,
    backgroundColor: palette.ink,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  codeText: {
    color: palette.gold,
    fontWeight: '900',
    letterSpacing: 0,
  },
  expiration: {
    color: palette.goldMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  expiredText: {
    color: '#991B1B',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  badge: {
    color: palette.gold,
    backgroundColor: palette.emerald,
    borderRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 12,
    fontWeight: '800',
  },
  usedBadge: {
    color: palette.gold,
    backgroundColor: palette.ink,
    borderRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 12,
    fontWeight: '800',
  },
  expiredBadge: {
    color: '#991B1B',
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 12,
    fontWeight: '800',
  },
});

export default CouponCard;
