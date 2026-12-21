import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  Animated,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette } from '../theme/palette';

export type StoreOption = { name: string; category: string };

export const OTHER_STORE = "I don't see my store";

const ITEM_HEIGHT = 40;
const VISIBLE_ROWS = 5; // odd, so one row sits in the middle
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ROWS;
const SIDE_PADDING = ITEM_HEIGHT * Math.floor(VISIBLE_ROWS / 2);

type Props = {
  visible: boolean;
  stores: StoreOption[];
  selected: string | null;
  onSelect: (name: string) => void;
  onClose: () => void;
};

/**
 * iPhone-style scroll wheel for choosing a store, in a sheet that slides up from the bottom.
 * A search box narrows the wheel; the row in the middle band is the one picked by Done.
 */
const StorePickerWheel = ({ visible, stores, selected, onSelect, onClose }: Props) => {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<any>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    const names = stores
      .filter((store) => !q || store.name.toLowerCase().includes(q) || store.category.toLowerCase().includes(q))
      .map((store) => store.name);
    return [...names, OTHER_STORE];
  }, [query, stores]);

  const scrollToIndex = useCallback((next: number, animated: boolean) => {
    const clamped = Math.max(0, Math.min(next, options.length - 1));
    setIndex(clamped);
    scrollRef.current?.scrollTo({ y: clamped * ITEM_HEIGHT, animated });
  }, [options.length]);

  // Open on the current choice; after a search, start at the top of the results.
  useEffect(() => {
    if (!visible) return;
    const start = selected ? Math.max(0, options.indexOf(selected)) : 0;
    const timer = setTimeout(() => scrollToIndex(start, false), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    if (visible) scrollToIndex(0, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  useEffect(() => {
    if (!visible) setQuery('');
  }, [visible]);

  const settle = (offsetY: number) => {
    const next = Math.round(offsetY / ITEM_HEIGHT);
    setIndex(Math.max(0, Math.min(next, options.length - 1)));
    // The web has no native snapping, so line the row up with the band once scrolling stops.
    if (Platform.OS === 'web') scrollToIndex(next, true);
  };

  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
    useNativeDriver: Platform.OS !== 'web',
    listener: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      if (settleTimer.current) clearTimeout(settleTimer.current);
      settleTimer.current = setTimeout(() => settle(y), Platform.OS === 'web' ? 140 : 60);
    },
  });

  const current = options[index];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close store picker" />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.toolbar}>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button">
            <Text style={styles.toolbarCancel}>Cancel</Text>
          </Pressable>
          <Text style={styles.toolbarTitle}>Choose a store</Text>
          <Pressable
            onPress={() => {
              if (current) onSelect(current);
            }}
            hitSlop={10}
            accessibilityRole="button"
          >
            <Text style={styles.toolbarDone}>Done</Text>
          </Pressable>
        </View>

        <View style={styles.search}>
          <Ionicons name="search" size={16} color={palette.goldMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search stores or categories"
            placeholderTextColor={palette.goldMuted}
            autoCorrect={false}
            autoCapitalize="none"
            style={styles.searchInput}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={16} color={palette.goldMuted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.wheel}>
          <View pointerEvents="none" style={styles.band} />
          <Animated.ScrollView
            ref={scrollRef}
            showsVerticalScrollIndicator={false}
            snapToInterval={ITEM_HEIGHT}
            decelerationRate="fast"
            scrollEventThrottle={16}
            onScroll={onScroll}
            contentContainerStyle={{ paddingVertical: SIDE_PADDING }}
            keyboardShouldPersistTaps="handled"
          >
            {options.map((name, i) => {
              const center = i * ITEM_HEIGHT;
              const range = [center - ITEM_HEIGHT * 2, center - ITEM_HEIGHT, center, center + ITEM_HEIGHT, center + ITEM_HEIGHT * 2];
              const opacity = scrollY.interpolate({ inputRange: range, outputRange: [0.25, 0.55, 1, 0.55, 0.25], extrapolate: 'clamp' });
              const scale = scrollY.interpolate({ inputRange: range, outputRange: [0.86, 0.93, 1, 0.93, 0.86], extrapolate: 'clamp' });
              const rotateX = scrollY.interpolate({
                inputRange: range,
                outputRange: ['50deg', '25deg', '0deg', '-25deg', '-50deg'],
                extrapolate: 'clamp',
              });
              return (
                <Pressable key={name} onPress={() => scrollToIndex(i, true)} accessibilityRole="button" accessibilityLabel={name}>
                  <Animated.View style={[styles.row, { opacity, transform: [{ perspective: 600 }, { rotateX }, { scale }] }]}>
                    <Text
                      numberOfLines={1}
                      style={[styles.rowText, name === OTHER_STORE && styles.otherText, i === index && styles.rowTextActive]}
                    >
                      {name}
                    </Text>
                  </Animated.View>
                </Pressable>
              );
            })}
          </Animated.ScrollView>
        </View>
        <Text style={styles.hint}>
          {options.length - 1} {options.length - 1 === 1 ? 'store' : 'stores'} · flick the wheel or tap a name
        </Text>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 20, 16, 0.55)',
  },
  sheet: {
    backgroundColor: palette.emeraldDeep,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderTopWidth: 1,
    borderColor: palette.gold,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
  },
  toolbarTitle: {
    color: palette.cream,
    fontSize: 15,
    fontWeight: '600',
  },
  toolbarCancel: {
    color: palette.goldMuted,
    fontSize: 15,
  },
  toolbarDone: {
    color: palette.gold,
    fontSize: 15,
    fontWeight: '700',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.goldMuted,
    backgroundColor: palette.emerald,
    paddingHorizontal: 10,
    marginTop: 6,
  },
  searchInput: {
    flex: 1,
    color: palette.cream,
    fontSize: 16,
    minHeight: 38,
  },
  wheel: {
    height: WHEEL_HEIGHT,
    marginTop: 8,
    overflow: 'hidden',
  },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: SIDE_PADDING,
    height: ITEM_HEIGHT,
    borderRadius: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: palette.gold,
    backgroundColor: 'rgba(216, 194, 138, 0.10)',
  },
  row: {
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    color: palette.cream,
    fontSize: 17,
  },
  rowTextActive: {
    color: palette.gold,
    fontWeight: '600',
  },
  otherText: {
    fontStyle: 'italic',
  },
  hint: {
    color: palette.goldMuted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 4,
  },
});

export default StorePickerWheel;
