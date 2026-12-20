import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import { StatusBar } from 'expo-status-bar';
import {
  Alert,
  ActivityIndicator,
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import AnimatedSplashScreen from './src/screens/AnimatedSplashScreen';
import { palette } from './src/theme/palette';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import CategoryChip from './src/components/CategoryChip';
import CouponCard from './src/components/CouponCard';
import EmptyState from './src/components/EmptyState';
import SearchBar from './src/components/SearchBar';
import StoreCard from './src/components/StoreCard';
import type { Coupon } from './src/data/coupons';
import {
  clearSavedCoupons,
  getExpiredCouponIds,
  getSavedCouponIds,
  getUsedCouponIds,
  markCouponUsed,
  toggleSavedCoupon,
} from './src/lib/couponStorage';
import { filterCoupons, formatExpiration, isCouponExpired } from './src/utils/couponFilters';
import Constants from 'expo-constants';
import { fetchLiveCoupons, getLegalUrl, sendCouponFeedback, submitCouponForReview } from './src/services/liveCoupons';

type RootStackParamList = {
  MainTabs: undefined;
  CouponList:
    | {
        title?: string;
        query?: string;
        category?: string | null;
        storeName?: string | null;
        isOnline?: boolean;
        isInStore?: boolean;
      }
    | undefined;
  CouponDetail: { couponId: string };
  SubmitCoupon: undefined;
};

type CouponStateContextValue = {
  savedCouponIds: string[];
  usedCouponIds: string[];
  expiredCouponIds: string[];
  coupons: Coupon[];
  isLoadingCoupons: boolean;
  couponLoadError: string | null;
  refreshCouponState: () => Promise<void>;
  refreshCoupons: () => Promise<void>;
  toggleSaved: (couponId: string) => Promise<void>;
  markUsed: (couponId: string) => Promise<void>;
  clearSaved: () => Promise<void>;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator();
const CouponStateContext = createContext<CouponStateContextValue | null>(null);

const DISCLAIMER =
  'Couponify is not affiliated with the listed stores unless stated. Offers may change or expire.';

const colors = {
  background: palette.emerald,
  surface: palette.emeraldDeep,
  cream: palette.cream,
  text: palette.cream,
  subtext: palette.goldMuted,
  accent: palette.gold,
  border: palette.gold,
  input: palette.ink,
  muted: palette.goldMuted,
  disabled: '#6B786E',
  danger: '#E49A90',
  dangerSurface: '#5C2825',
};

const useCouponState = () => {
  const context = useContext(CouponStateContext);
  if (!context) {
    throw new Error('useCouponState must be used inside CouponStateProvider');
  }
  return context;
};

const CouponStateProvider = ({ children }: { children: React.ReactNode }) => {
  const [savedCouponIds, setSavedCouponIds] = useState<string[]>([]);
  const [usedCouponIds, setUsedCouponIds] = useState<string[]>([]);
  const [expiredCouponIds, setExpiredCouponIds] = useState<string[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [isLoadingCoupons, setIsLoadingCoupons] = useState(true);
  const [couponLoadError, setCouponLoadError] = useState<string | null>(null);

  const refreshCouponState = useCallback(async () => {
    const [savedIds, usedIds, expiredIds] = await Promise.all([
      getSavedCouponIds(),
      getUsedCouponIds(),
      getExpiredCouponIds(),
    ]);

    setSavedCouponIds(savedIds);
    setUsedCouponIds(usedIds);
    setExpiredCouponIds(expiredIds);
  }, []);

  useEffect(() => {
    refreshCouponState().catch(() => {});
  }, [refreshCouponState]);

  const refreshCoupons = useCallback(async () => {
    setIsLoadingCoupons(true);
    try {
      const liveCoupons = await fetchLiveCoupons();
      setCoupons(liveCoupons);
      setCouponLoadError(null);
    } catch (error) {
      setCoupons([]);
      setCouponLoadError(error instanceof Error ? error.message : 'Coupon service is temporarily unavailable.');
    } finally {
      setIsLoadingCoupons(false);
    }
  }, []);

  useEffect(() => {
    refreshCoupons().catch(() => {});
  }, [refreshCoupons]);

  const toggleSaved = useCallback(async (couponId: string) => {
    const nextIds = await toggleSavedCoupon(couponId);
    setSavedCouponIds(nextIds);
  }, []);

  const markUsed = useCallback(async (couponId: string) => {
    const nextIds = await markCouponUsed(couponId);
    setUsedCouponIds(nextIds);
  }, []);

  const clearSaved = useCallback(async () => {
    const nextIds = await clearSavedCoupons();
    setSavedCouponIds(nextIds);
  }, []);

  const value = useMemo(
    () => ({
      savedCouponIds,
      usedCouponIds,
      expiredCouponIds,
      coupons,
      isLoadingCoupons,
      couponLoadError,
      refreshCouponState,
      refreshCoupons,
      toggleSaved,
      markUsed,
      clearSaved,
    }),
    [
      clearSaved,
      couponLoadError,
      coupons,
      expiredCouponIds,
      isLoadingCoupons,
      markUsed,
      refreshCouponState,
      refreshCoupons,
      savedCouponIds,
      toggleSaved,
      usedCouponIds,
    ],
  );

  return <CouponStateContext.Provider value={value}>{children}</CouponStateContext.Provider>;
};

const getStoreSummaries = (coupons: Coupon[]) =>
  Array.from(
    coupons.reduce((storeMap, coupon) => {
      const current = storeMap.get(coupon.storeName) ?? {
        storeName: coupon.storeName,
        couponCount: 0,
        categories: new Set<string>(),
      };

      current.couponCount += 1;
      current.categories.add(coupon.category);
      storeMap.set(coupon.storeName, current);
      return storeMap;
    }, new Map<string, { storeName: string; couponCount: number; categories: Set<string> }>()),
  )
    .map(([, summary]) => ({
      storeName: summary.storeName,
      couponCount: summary.couponCount,
      categories: Array.from(summary.categories).sort(),
    }))
    .sort((a, b) => a.storeName.localeCompare(b.storeName));

const Screen = ({ children }: { children: React.ReactNode }) => (
  <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
    {children}
  </SafeAreaView>
);

const Header = ({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) => (
  <View style={styles.header}>
    <View style={styles.headerCopy}>
      <Text style={styles.screenTitle}>{title}</Text>
      {subtitle ? <Text style={styles.screenSubtitle}>{subtitle}</Text> : null}
    </View>
    {action}
  </View>
);

const CouponListView = ({
  data,
  navigation,
}: {
  data: Coupon[];
  navigation: { navigate: (screen: string, params: object) => void };
}) => {
  const { savedCouponIds, usedCouponIds, expiredCouponIds, toggleSaved } = useCouponState();

  return (
    <FlatList
      data={data}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.listContent}
      renderItem={({ item }) => (
        <CouponCard
          coupon={item}
          isSaved={savedCouponIds.includes(item.id)}
          isUsed={usedCouponIds.includes(item.id)}
          isExpired={isCouponExpired(item, expiredCouponIds)}
          onToggleSaved={() => {
            toggleSaved(item.id).catch(() => Alert.alert('Save failed', 'Please try again.'));
          }}
          onPress={() => navigation.navigate('CouponDetail', { couponId: item.id })}
        />
      )}
      ListEmptyComponent={
        <EmptyState title="No coupons found" message="Try a different search term or filter." />
      }
    />
  );
};

const CouponFeedState = ({
  isLoading,
  error,
  onRetry,
  emptyTitle = 'No verified coupons yet',
  emptyMessage = 'Check back soon or share a coupon for review.',
}: {
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  emptyTitle?: string;
  emptyMessage?: string;
}) => {
  if (isLoading) {
    return (
      <View style={styles.feedState}>
        <ActivityIndicator color={colors.accent} size="large" />
        <Text style={styles.feedStateTitle}>Loading verified coupons</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.feedState}>
        <EmptyState title="Coupons unavailable" message="Please try again in a moment." icon="cloud-offline-outline" />
        <Pressable onPress={onRetry} style={styles.retryButton}>
          <Text style={styles.retryButtonText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return <EmptyState title={emptyTitle} message={emptyMessage} />;
};

const HomeScreen = ({ navigation }: { navigation: any }) => {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showExpired, setShowExpired] = useState(false);
  const { savedCouponIds, expiredCouponIds, coupons, isLoadingCoupons, couponLoadError, refreshCoupons } = useCouponState();
  const categories = useMemo(() => Array.from(new Set(coupons.map((coupon) => coupon.category))).sort(), [coupons]);

  const filteredCoupons = useMemo(
    () =>
      filterCoupons(coupons, {
        query,
        category: selectedCategory,
        showExpired,
        expiredCouponIds,
      }),
    [coupons, expiredCouponIds, query, selectedCategory, showExpired],
  );
  const featuredCoupons = filteredCoupons.slice(0, 5);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await refreshCoupons();
    } finally {
      setIsRefreshing(false);
    }
  }, [refreshCoupons]);

  return (
    <Screen>
      <FlatList
        data={featuredCoupons}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
        ListHeaderComponent={
          <>
            <Header
              title="Couponify"
              subtitle="Find useful coupons, save favorites, and copy codes when you need them."
              action={
                <View style={styles.headerActions}>
                  <Pressable
                    onPress={() => navigation.navigate('SubmitCoupon')}
                    style={styles.iconButton}
                    accessibilityRole="button"
                    accessibilityLabel="Share a coupon"
                  >
                    <Ionicons name="add" size={24} color={colors.accent} />
                  </Pressable>
                  <Pressable
                    onPress={() => navigation.navigate('CouponList', { title: 'All Coupons' })}
                    style={styles.iconButton}
                    accessibilityRole="button"
                    accessibilityLabel="View all coupons"
                  >
                    <Ionicons name="albums-outline" size={22} color={colors.accent} />
                  </Pressable>
                </View>
              }
            />
            <SearchBar value={query} onChangeText={setQuery} />

            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{coupons.length}</Text>
                <Text style={styles.statLabel}>Coupons</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{categories.length}</Text>
                <Text style={styles.statLabel}>Categories</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{savedCouponIds.length}</Text>
                <Text style={styles.statLabel}>Saved</Text>
              </View>
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Categories</Text>
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Show expired</Text>
                <Switch
                  value={showExpired}
                  onValueChange={setShowExpired}
                  trackColor={{ false: colors.surface, true: colors.accent }}
                  thumbColor={showExpired ? colors.background : colors.cream}
                />
              </View>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              <CategoryChip label="All" selected={!selectedCategory} onPress={() => setSelectedCategory(null)} />
              {categories.map((category) => (
                <CategoryChip
                  key={category}
                  label={category}
                  selected={selectedCategory === category}
                  onPress={() => setSelectedCategory(category)}
                />
              ))}
            </ScrollView>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{query || selectedCategory ? 'Results' : 'Featured coupons'}</Text>
              <Pressable
                onPress={() =>
                  navigation.navigate('CouponList', {
                    title: selectedCategory ?? 'All Coupons',
                    query,
                    category: selectedCategory,
                  })
                }
              >
                <Text style={styles.linkText}>See all</Text>
              </Pressable>
            </View>
          </>
        }
        renderItem={({ item }) => (
          <CouponListCard coupon={item} navigation={navigation} expiredCouponIds={expiredCouponIds} />
        )}
        ListEmptyComponent={
          <CouponFeedState
            isLoading={isLoadingCoupons}
            error={couponLoadError}
            onRetry={refreshCoupons}
            emptyTitle="No matching coupons"
            emptyMessage="Try clearing your search or check back for new verified offers."
          />
        }
      />
    </Screen>
  );
};

const CouponListCard = ({
  coupon,
  navigation,
  expiredCouponIds,
}: {
  coupon: Coupon;
  navigation: any;
  expiredCouponIds: string[];
}) => {
  const { savedCouponIds, usedCouponIds, toggleSaved } = useCouponState();

  return (
    <CouponCard
      coupon={coupon}
      isSaved={savedCouponIds.includes(coupon.id)}
      isUsed={usedCouponIds.includes(coupon.id)}
      isExpired={isCouponExpired(coupon, expiredCouponIds)}
      onToggleSaved={() => {
        toggleSaved(coupon.id).catch(() => Alert.alert('Save failed', 'Please try again.'));
      }}
      onPress={() => navigation.navigate('CouponDetail', { couponId: coupon.id })}
    />
  );
};

const CouponListScreen = ({ route, navigation }: { route: any; navigation: any }) => {
  const params = route.params ?? {};
  const [query, setQuery] = useState(params.query ?? '');
  const [onlineOnly, setOnlineOnly] = useState(Boolean(params.isOnline));
  const [inStoreOnly, setInStoreOnly] = useState(Boolean(params.isInStore));
  const [showExpired, setShowExpired] = useState(false);
  const { expiredCouponIds, coupons } = useCouponState();

  const filteredCoupons = useMemo(
    () =>
      filterCoupons(coupons, {
        query,
        category: params.category ?? null,
        storeName: params.storeName ?? null,
        isOnline: onlineOnly,
        isInStore: inStoreOnly,
        showExpired,
        expiredCouponIds,
      }),
    [coupons, expiredCouponIds, inStoreOnly, onlineOnly, params.category, params.storeName, query, showExpired],
  );

  return (
    <Screen>
      <Header
        title={params.title ?? params.storeName ?? params.category ?? 'Coupons'}
        subtitle={`${filteredCoupons.length} ${filteredCoupons.length === 1 ? 'offer' : 'offers'} available`}
        action={
          <Pressable onPress={() => navigation.goBack()} style={styles.iconButton} accessibilityRole="button">
            <Ionicons name="close" size={22} color={colors.accent} />
          </Pressable>
        }
      />
      <View style={styles.fixedContent}>
        <SearchBar value={query} onChangeText={setQuery} />
        <View style={styles.filterRow}>
          <FilterButton label="Online" active={onlineOnly} onPress={() => setOnlineOnly((value) => !value)} />
          <FilterButton label="In store" active={inStoreOnly} onPress={() => setInStoreOnly((value) => !value)} />
          <FilterButton label="Expired" active={showExpired} onPress={() => setShowExpired((value) => !value)} />
        </View>
      </View>
      <CouponListView data={filteredCoupons} navigation={navigation} />
    </Screen>
  );
};

const FilterButton = ({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) => (
  <Pressable onPress={onPress} style={[styles.filterButton, active && styles.activeFilterButton]}>
    <Text style={[styles.filterText, active && styles.activeFilterText]}>{label}</Text>
  </Pressable>
);

const CouponDetailScreen = ({ route, navigation }: { route: any; navigation: any }) => {
  const { savedCouponIds, usedCouponIds, expiredCouponIds, toggleSaved, markUsed, coupons } = useCouponState();
  const coupon = coupons.find((item) => item.id === route.params?.couponId);

  if (!coupon) {
    return (
      <Screen>
        <Header title="Coupon not found" action={<BackButton navigation={navigation} />} />
        <EmptyState title="Coupon unavailable" message="This coupon could not be found." />
      </Screen>
    );
  }

  const isExpired = isCouponExpired(coupon, expiredCouponIds);
  const isSaved = savedCouponIds.includes(coupon.id);
  const isUsed = usedCouponIds.includes(coupon.id);
  const hasCode = Boolean(coupon.code);

  const sendFeedback = async (kind: 'verify' | 'report') => {
    try {
      await sendCouponFeedback(coupon.id, kind);
      Alert.alert(
        'Thanks for the feedback',
        kind === 'verify'
          ? 'Knowing it worked helps other shoppers.'
          : 'We will take another look at this offer.',
      );
    } catch {
      Alert.alert('Could not send feedback', 'Please try again in a moment.');
    }
  };

  const copyCode = async () => {
    if (isExpired) {
      Alert.alert('Coupon expired', 'This offer has expired, so the code was not copied.');
      return;
    }

    await Clipboard.setStringAsync(coupon.code);
    await markUsed(coupon.id);
    Alert.alert('Code copied', 'Coupon code copied to your clipboard.');
  };

  const openSource = async () => {
    const canOpen = await Linking.canOpenURL(coupon.sourceUrl);
    if (!canOpen) {
      Alert.alert('Link unavailable', 'This coupon link could not be opened.');
      return;
    }

    await Linking.openURL(coupon.sourceUrl);
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.detailContent}>
        <Header title={coupon.storeName} subtitle={coupon.category} action={<BackButton navigation={navigation} />} />
        <View style={styles.detailHero}>
          <View style={styles.detailMark}>
            <Text style={styles.detailInitial}>{coupon.storeName.slice(0, 1)}</Text>
          </View>
          <Text style={styles.detailDiscount}>{coupon.discountText}</Text>
          <Text style={styles.detailTitle}>{coupon.title}</Text>
          <Text style={styles.detailDescription}>{coupon.description}</Text>
          <View style={styles.badgeRow}>
            {coupon.isOnline ? <Text style={styles.detailBadge}>Online</Text> : null}
            {coupon.isInStore ? <Text style={styles.detailBadge}>In store</Text> : null}
            {isUsed ? <Text style={styles.usedBadge}>Used</Text> : null}
            {isExpired ? <Text style={styles.expiredBadge}>Expired</Text> : null}
          </View>
        </View>

        <View style={styles.codePanel}>
          <Text style={styles.panelLabel}>{hasCode ? 'Coupon code' : 'No code needed'}</Text>
          <Text style={styles.codeLarge}>{hasCode ? coupon.code : 'Discount applies automatically'}</Text>
          <Text style={[styles.expirationDetail, isExpired && styles.expirationExpired]}>
            {formatExpiration(coupon)}
          </Text>
          <Pressable
            onPress={hasCode ? copyCode : openSource}
            disabled={isExpired}
            style={[styles.primaryButton, isExpired && styles.disabledButton]}
          >
            <Ionicons name={hasCode ? 'copy-outline' : 'open-outline'} color={colors.input} size={18} />
            <Text style={styles.primaryButtonText}>{isExpired ? 'Expired' : hasCode ? 'Copy code' : 'Shop this deal'}</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              toggleSaved(coupon.id).catch(() => Alert.alert('Save failed', 'Please try again.'));
            }}
            style={styles.secondaryButton}
          >
            <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} color={colors.accent} size={18} />
            <Text style={styles.secondaryButtonText}>{isSaved ? 'Saved' : 'Save coupon'}</Text>
          </Pressable>
        </View>

        <InfoBlock title="Terms" body={coupon.terms} />
        <InfoBlock title="Availability" body={`${coupon.isOnline ? 'Online' : ''}${coupon.isOnline && coupon.isInStore ? ' and ' : ''}${coupon.isInStore ? 'in store' : ''}.`} />
        <InfoBlock title="Disclaimer" body={DISCLAIMER} />

        <Pressable onPress={openSource} style={styles.linkButton}>
          <Text style={styles.linkButtonText}>{hasCode ? 'Go to store' : 'Open offer source'}</Text>
          <Ionicons name="open-outline" color={colors.accent} size={18} />
        </Pressable>

        {!isExpired ? (
          <View style={styles.feedbackCard}>
            <Text style={styles.infoTitle}>Did this offer work?</Text>
            <View style={styles.feedbackRow}>
              <Pressable onPress={() => sendFeedback('verify')} style={styles.feedbackButton} accessibilityRole="button">
                <Ionicons name="thumbs-up-outline" color={colors.accent} size={18} />
                <Text style={styles.secondaryButtonText}>It worked</Text>
              </Pressable>
              <Pressable onPress={() => sendFeedback('report')} style={styles.feedbackButton} accessibilityRole="button">
                <Ionicons name="thumbs-down-outline" color={colors.accent} size={18} />
                <Text style={styles.secondaryButtonText}>Didn't work</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
};

const InfoBlock = ({ title, body }: { title: string; body: string }) => (
  <View style={styles.infoBlock}>
    <Text style={styles.infoTitle}>{title}</Text>
    <Text style={styles.infoBody}>{body}</Text>
  </View>
);

const BackButton = ({ navigation }: { navigation: any }) => (
  <Pressable onPress={() => navigation.goBack()} style={styles.iconButton} accessibilityRole="button">
    <Ionicons name="chevron-back" size={22} color={colors.accent} />
  </Pressable>
);

const StoresScreen = ({ navigation }: { navigation: any }) => {
  const [query, setQuery] = useState('');
  const { coupons } = useCouponState();
  const storeSummaries = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return getStoreSummaries(coupons).filter((store) => {
      if (!normalizedQuery) {
        return true;
      }

      return [store.storeName, store.categories.join(' ')]
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [coupons, query]);

  return (
    <Screen>
      <FlatList
        data={storeSummaries}
        keyExtractor={(item) => item.storeName}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <>
            <Header title="Stores" subtitle="Browse coupons by store." />
            <SearchBar value={query} onChangeText={setQuery} placeholder="Search stores" />
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>All stores</Text>
            </View>
          </>
        }
        renderItem={({ item }) => (
          <StoreCard
            storeName={item.storeName}
            couponCount={item.couponCount}
            categories={item.categories}
            onPress={() =>
              navigation.navigate('CouponList', {
                title: item.storeName,
                storeName: item.storeName,
              })
            }
          />
        )}
        ListEmptyComponent={<EmptyState title="No stores found" message="Try another search term." icon="cart-outline" />}
      />
    </Screen>
  );
};

const SavedCouponsScreen = ({ navigation }: { navigation: any }) => {
  const { savedCouponIds, expiredCouponIds, clearSaved, coupons } = useCouponState();
  const savedCoupons = useMemo(
    () => coupons.filter((coupon) => savedCouponIds.includes(coupon.id)),
    [coupons, savedCouponIds],
  );

  return (
    <Screen>
      <Header
        title="Saved"
        subtitle="Coupons you saved for later."
        action={
          savedCoupons.length ? (
            <Pressable
              onPress={() =>
                Alert.alert('Clear saved coupons?', 'This removes every saved coupon from this device.', [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Clear',
                    style: 'destructive',
                    onPress: () => {
                      clearSaved().catch(() => Alert.alert('Could not clear saved coupons', 'Please try again.'));
                    },
                  },
                ])
              }
              style={styles.iconButton}
              accessibilityRole="button"
            >
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </Pressable>
          ) : null
        }
      />
      <CouponListView data={savedCoupons.filter((coupon) => !isCouponExpired(coupon, expiredCouponIds))} navigation={navigation} />
    </Screen>
  );
};

const SettingsScreen = () => {
  const { savedCouponIds, usedCouponIds, expiredCouponIds, clearSaved } = useCouponState();

  // Future monetization can be added here with real affiliate disclosures or paid features.
  // No paid features are implemented in this free version.
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.detailContent}>
        <Header title="Settings" subtitle="Device-only coupon preferences." />
        <View style={styles.settingsCard}>
          <Text style={styles.settingsTitle}>Your coupon data</Text>
          <Text style={styles.settingsBody}>
            Saved, used, and expired coupon IDs are stored on this device with AsyncStorage.
          </Text>
          <View style={styles.settingsStats}>
            <Text style={styles.settingsStat}>{savedCouponIds.length} saved</Text>
            <Text style={styles.settingsStat}>{usedCouponIds.length} used</Text>
            <Text style={styles.settingsStat}>{expiredCouponIds.length} manually expired</Text>
          </View>
          <Pressable
            onPress={() =>
              Alert.alert('Clear saved coupons?', 'This removes saved coupons from this device.', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Clear',
                  style: 'destructive',
                  onPress: () => {
                    clearSaved().catch(() => Alert.alert('Could not clear saved coupons', 'Please try again.'));
                  },
                },
              ])
            }
            style={styles.secondaryButton}
          >
            <Ionicons name="trash-outline" size={18} color={colors.accent} />
            <Text style={styles.secondaryButtonText}>Clear saved coupons</Text>
          </Pressable>
        </View>
        <InfoBlock title="Disclaimer" body={DISCLAIMER} />
        <InfoBlock
          title="Payments"
          body="Couponify is free. There are no paid features in this version."
        />
        <SettingsLink label="Privacy policy" page="privacy" icon="shield-checkmark-outline" />
        <SettingsLink label="Help and contact" page="support" icon="help-circle-outline" />
        <Text style={styles.versionText}>Couponify {Constants.expoConfig?.version ?? ''}</Text>
      </ScrollView>
    </Screen>
  );
};

const SettingsLink = ({ label, page, icon }: { label: string; page: 'privacy' | 'support'; icon: string }) => (
  <Pressable
    accessibilityRole="link"
    onPress={() => {
      const url = getLegalUrl(page);
      if (!url) {
        Alert.alert('Unavailable', 'This page is not available right now.');
        return;
      }
      Linking.openURL(url).catch(() => Alert.alert('Unavailable', 'This page could not be opened.'));
    }}
    style={styles.linkButton}
  >
    <Ionicons name={icon as any} color={colors.accent} size={18} />
    <Text style={styles.linkButtonText}>{label}</Text>
  </Pressable>
);

const SubmitCouponScreen = ({ navigation }: { navigation: any }) => {
  const [website, setWebsite] = useState('');
  const [code, setCode] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitCoupon = async () => {
    const normalizedWebsite = website.trim();
    const normalizedCode = code.trim().toUpperCase();
    if (!/^https:\/\//i.test(normalizedWebsite)) {
      Alert.alert('Offer URL required', 'Enter the secure link to the store or offer page.');
      return;
    }
    if (normalizedCode.length < 4 || /\s/.test(normalizedCode)) {
      Alert.alert('Valid code required', 'Enter the coupon code exactly as the store provides it.');
      return;
    }
    if (notes.trim().length < 5) {
      Alert.alert('Offer details required', 'Describe what the coupon offers so it can be reviewed.');
      return;
    }

    setIsSubmitting(true);
    try {
      await submitCouponForReview({
        website: normalizedWebsite,
        code: normalizedCode,
        notes: notes.trim(),
      });
      Alert.alert('Submitted for review', 'We will verify the offer before it appears in Couponify.');
      navigation.goBack();
    } catch {
      Alert.alert('Could not submit coupon', 'Please try again in a moment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.detailContent} keyboardShouldPersistTaps="handled">
        <Header title="Share a coupon" subtitle="Only verified offers appear in Couponify." action={<BackButton navigation={navigation} />} />
        <View style={styles.submitCard}>
          <Text style={styles.submitLabel}>Offer URL</Text>
          <TextInput
            value={website}
            onChangeText={setWebsite}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder="https://store.com/offer"
            placeholderTextColor={colors.subtext}
            style={styles.textInput}
          />
          <Text style={styles.submitLabel}>Coupon code</Text>
          <TextInput
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="SAVE20"
            placeholderTextColor={colors.subtext}
            style={styles.textInput}
          />
          <Text style={styles.submitLabel}>Offer details</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder="What does the offer include?"
            placeholderTextColor={colors.subtext}
            style={[styles.textInput, styles.notesInput]}
          />
          <Pressable disabled={isSubmitting} onPress={submitCoupon} style={[styles.primaryButton, isSubmitting && styles.disabledButton]}>
            {isSubmitting ? <ActivityIndicator color={colors.input} /> : <Text style={styles.primaryButtonText}>Submit for review</Text>}
          </Pressable>
        </View>
      </ScrollView>
    </Screen>
  );
};

const MainTabs = () => (
  <Tabs.Navigator
    initialRouteName="Home"
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: colors.accent,
      tabBarInactiveTintColor: colors.muted,
      tabBarStyle: styles.tabBar,
      tabBarLabelStyle: styles.tabLabel,
      tabBarIcon: ({ color, size, focused }) => {
        const iconName =
          route.name === 'Home'
            ? focused
              ? 'home'
              : 'home-outline'
            : route.name === 'Stores'
              ? focused
                ? 'storefront'
                : 'storefront-outline'
              : route.name === 'Saved'
                ? focused
                  ? 'bookmark'
                  : 'bookmark-outline'
                : focused
                  ? 'settings'
                  : 'settings-outline';
        return <Ionicons name={iconName as any} size={size} color={color} />;
      },
    })}
  >
    <Tabs.Screen name="Home" component={HomeScreen} />
    <Tabs.Screen name="Stores" component={StoresScreen} />
    <Tabs.Screen name="Saved" component={SavedCouponsScreen} />
    <Tabs.Screen name="Settings" component={SettingsScreen} />
  </Tabs.Navigator>
);

const App = () => {
  const [showStartupScreen, setShowStartupScreen] = useState(true);
  const finishStartupScreen = useCallback(() => setShowStartupScreen(false), []);
  const navigationTheme = {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      background: colors.background,
      card: colors.surface,
      primary: colors.accent,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <SafeAreaProvider>
      {showStartupScreen ? <AnimatedSplashScreen onDone={finishStartupScreen} /> : null}
      {!showStartupScreen ? (
      <CouponStateProvider>
        <StatusBar style="light" />
        <NavigationContainer theme={navigationTheme}>
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="CouponList" component={CouponListScreen} />
            <Stack.Screen name="CouponDetail" component={CouponDetailScreen} />
            <Stack.Screen name="SubmitCoupon" component={SubmitCouponScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </CouponStateProvider>
      ) : null}
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
  },
  fixedContent: {
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 14,
    marginBottom: 16,
  },
  headerCopy: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  screenTitle: {
    color: colors.accent,
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 0,
  },
  screenSubtitle: {
    color: colors.subtext,
    fontSize: 15,
    lineHeight: 21,
    marginTop: 6,
  },
  iconButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  statBox: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 12,
  },
  statValue: {
    color: colors.accent,
    fontSize: 24,
    fontWeight: '900',
  },
  statLabel: {
    color: colors.subtext,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 22,
    marginBottom: 10,
  },
  sectionTitle: {
    color: colors.accent,
    fontSize: 18,
    fontWeight: '900',
  },
  linkText: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: '800',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toggleLabel: {
    color: colors.subtext,
    fontSize: 13,
    fontWeight: '700',
  },
  chipRow: {
    gap: 8,
    paddingRight: 16,
  },
  feedState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
  },
  feedStateTitle: {
    color: colors.subtext,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 14,
  },
  retryButton: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 8,
    paddingHorizontal: 16,
  },
  retryButtonText: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: '900',
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  filterButton: {
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
  },
  activeFilterButton: {
    borderColor: colors.accent,
    backgroundColor: colors.background,
  },
  filterText: {
    color: colors.text,
    fontWeight: '800',
  },
  activeFilterText: {
    color: colors.accent,
  },
  detailContent: {
    padding: 16,
    paddingBottom: 28,
  },
  detailHero: {
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
  },
  detailMark: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: colors.background,
  },
  detailInitial: {
    color: colors.accent,
    fontSize: 26,
    fontWeight: '900',
  },
  detailDiscount: {
    color: colors.accent,
    fontSize: 36,
    fontWeight: '900',
    marginTop: 18,
  },
  detailTitle: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '900',
    marginTop: 6,
  },
  detailDescription: {
    color: colors.subtext,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  detailBadge: {
    color: colors.accent,
    backgroundColor: colors.background,
    borderRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    fontWeight: '800',
  },
  usedBadge: {
    color: colors.accent,
    backgroundColor: colors.surface,
    borderRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    fontWeight: '800',
  },
  expiredBadge: {
    color: colors.danger,
    backgroundColor: colors.dangerSurface,
    borderRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    fontWeight: '800',
  },
  codePanel: {
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    marginTop: 12,
  },
  panelLabel: {
    color: colors.subtext,
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  codeLarge: {
    color: colors.accent,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 0,
    marginTop: 6,
  },
  expirationDetail: {
    color: colors.subtext,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 6,
  },
  expirationExpired: {
    color: colors.danger,
  },
  primaryButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 8,
    backgroundColor: colors.accent,
    marginTop: 16,
  },
  disabledButton: {
    backgroundColor: colors.disabled,
  },
  primaryButtonText: {
    color: colors.input,
    fontSize: 16,
    fontWeight: '900',
  },
  secondaryButton: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.surface,
    marginTop: 10,
  },
  secondaryButtonText: {
    color: colors.accent,
    fontSize: 15,
    fontWeight: '900',
  },
  infoBlock: {
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginTop: 12,
  },
  infoTitle: {
    color: colors.accent,
    fontSize: 16,
    fontWeight: '900',
  },
  infoBody: {
    color: colors.subtext,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 6,
  },
  linkButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 8,
    backgroundColor: colors.background,
    marginTop: 12,
  },
  linkButtonText: {
    color: colors.accent,
    fontSize: 15,
    fontWeight: '900',
  },
  settingsCard: {
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  settingsTitle: {
    color: colors.accent,
    fontSize: 18,
    fontWeight: '900',
  },
  settingsBody: {
    color: colors.subtext,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 6,
  },
  settingsStats: {
    gap: 6,
    marginTop: 14,
  },
  settingsStat: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  submitCard: {
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  submitLabel: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 7,
    marginTop: 14,
  },
  textInput: {
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    color: colors.text,
    fontSize: 16,
    paddingHorizontal: 12,
  },
  notesInput: {
    minHeight: 108,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  feedbackCard: {
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginTop: 12,
  },
  feedbackRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  feedbackButton: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  versionText: {
    color: colors.muted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 18,
  },
  tabBar: {
    height: 62,
    paddingBottom: 6,
    paddingTop: 6,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '800',
  },
});

export default App;
