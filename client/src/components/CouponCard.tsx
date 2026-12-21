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
        <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={19} color={palette.gold} />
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
    padding: 12,
    marginBottom: 9,
  },
  expiredCard: {
    opacity: 0.62,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  storeMark: {
    width: 35,
    height: 35,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: palette.emerald,
  },
  storeInitial: {
    color: palette.gold,
    fontSize: 15,
    fontWeight: '700',
  },
  headerText: {
    flex: 1,
  },
  storeName: {
    color: palette.cream,
    fontSize: 13,
    fontWeight: '600',
  },
  category: {
    color: palette.goldMuted,
    fontSize: 11,
    marginTop: 2,
  },
  saveButton: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discount: {
    color: palette.gold,
    fontSize: 24,
    fontWeight: '700',
    marginTop: 10,
  },
  title: {
    color: palette.cream,
    fontSize: 15,
    fontWeight: '600',
    marginTop: 4,
  },
  description: {
    color: palette.goldMuted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    flexWrap: 'wrap',
  },
  codePill: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.gold,
    backgroundColor: palette.ink,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  codeText: {
    color: palette.gold,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0,
  },
  expiration: {
    color: palette.goldMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  expiredText: {
    color: '#991B1B',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 9,
  },
  badge: {
    color: palette.gold,
    backgroundColor: palette.emerald,
    borderRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 4,
    fontSize: 11,
    fontWeight: '600',
  },
  usedBadge: {
    color: palette.gold,
    backgroundColor: palette.ink,
    borderRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 4,
    fontSize: 11,
    fontWeight: '600',
  },
  expiredBadge: {
    color: '#991B1B',
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 4,
    fontSize: 11,
    fontWeight: '600',
  },
});

export default CouponCard;
