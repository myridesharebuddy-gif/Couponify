import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { palette } from '../theme/palette';

type Props = {
  storeName: string;
  couponCount: number;
  categories: string[];
  onPress: () => void;
};

const StoreCard = ({ storeName, couponCount, categories, onPress }: Props) => (
  <Pressable onPress={onPress} style={styles.card}>
    <View style={styles.storeMark}>
      <Text style={styles.storeInitial}>{storeName.slice(0, 1)}</Text>
    </View>
    <View style={styles.copy}>
      <Text style={styles.name} numberOfLines={1}>
        {storeName}
      </Text>
      <Text style={styles.meta} numberOfLines={1}>
        {couponCount} {couponCount === 1 ? 'coupon' : 'coupons'} · {categories.join(', ')}
      </Text>
    </View>
    <Ionicons name="chevron-forward" color={palette.goldMuted} size={20} />
  </Pressable>
);

const styles = StyleSheet.create({
  card: {
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.gold,
    backgroundColor: palette.emeraldDeep,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  storeMark: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: palette.emerald,
  },
  storeInitial: {
    color: palette.gold,
    fontSize: 20,
    fontWeight: '900',
  },
  copy: {
    flex: 1,
  },
  name: {
    color: palette.cream,
    fontSize: 16,
    fontWeight: '800',
  },
  meta: {
    color: palette.goldMuted,
    fontSize: 13,
    marginTop: 4,
  },
});

export default StoreCard;
