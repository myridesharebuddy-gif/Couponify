import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  AppState,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { palette } from '../theme/palette';

export const STERLING_BLUE_ARTIST_URL =
  'https://distrokid.com/hyperfollow/sterlingblue1/sterling-blues';

const SONG = require('../../assets/audio/infinity-pool-sunset.mp3');
const SETTINGS_KEY = 'couponify.musicSettings';
// Subtle by default: the music sits quietly under the app.
const DEFAULT_SETTINGS = { enabled: true, volume: 0.18 };

type MusicSettings = typeof DEFAULT_SETTINGS;
type MusicContextValue = MusicSettings & {
  setEnabled: (enabled: boolean) => void;
  setVolume: (volume: number) => void;
};

const MusicContext = createContext<MusicContextValue | null>(null);

type ExpoAudioModule = typeof import('expo-audio');
let expoAudio: ExpoAudioModule | null | undefined;

// Load expo-audio lazily: if native audio fails, the app still opens, just without music.
const getExpoAudio = () => {
  if (expoAudio !== undefined) return expoAudio;
  try {
    expoAudio = require('expo-audio') as ExpoAudioModule;
  } catch (error) {
    console.warn('Sterling Blue music is unavailable.', error);
    expoAudio = null;
  }
  return expoAudio;
};

const clamp = (value: number) => Math.max(0, Math.min(1, value));

export const MusicProvider = ({ children }: { children: React.ReactNode }) => {
  const [settings, setSettings] = useState<MusicSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(SETTINGS_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        setSettings({
          enabled:
            typeof parsed.enabled === 'boolean'
              ? parsed.enabled
              : DEFAULT_SETTINGS.enabled,
          volume:
            typeof parsed.volume === 'number'
              ? clamp(parsed.volume)
              : DEFAULT_SETTINGS.volume,
        });
      })
      .catch(() => undefined)
      .finally(() => setLoaded(true));
  }, []);

  const update = useCallback((next: Partial<MusicSettings>) => {
    setSettings((current) => {
      const merged = { ...current, ...next };
      AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(merged)).catch(() => undefined);
      return merged;
    });
  }, []);

  const value = useMemo(
    () => ({
      ...settings,
      setEnabled: (enabled: boolean) => update({ enabled }),
      setVolume: (volume: number) => update({ volume: clamp(volume) }),
    }),
    [settings, update]
  );

  const audio = loaded ? getExpoAudio() : null;

  return (
    <MusicContext.Provider value={value}>
      {audio ? (
        <MusicPlayer audio={audio} enabled={settings.enabled} volume={settings.volume} />
      ) : null}
      {children}
    </MusicContext.Provider>
  );
};

export const useMusic = () => {
  const context = useContext(MusicContext);
  if (!context) throw new Error('useMusic must be used inside MusicProvider');
  return context;
};

const MusicPlayer = ({
  audio,
  enabled,
  volume,
}: {
  audio: ExpoAudioModule;
  enabled: boolean;
  volume: number;
}) => {
  const player = audio.useAudioPlayer(SONG, { updateInterval: 1000 });
  const status = audio.useAudioPlayerStatus(player);
  const [isActive, setIsActive] = useState(AppState.currentState === 'active');

  useEffect(() => {
    // Plays alongside anything else the person is listening to, and stops when they leave the app.
    audio
      .setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: false,
        interruptionMode: 'mixWithOthers',
      })
      .catch(() => undefined);
    const subscription = AppState.addEventListener('change', (state) =>
      setIsActive(state === 'active')
    );
    return () => subscription.remove();
  }, [audio]);

  useEffect(() => {
    player.loop = true;
    player.volume = clamp(volume);
    if (enabled && isActive && status.isLoaded) player.play();
    else player.pause();
  }, [enabled, isActive, player, status.isLoaded, volume]);

  // Web browsers block sound until the first tap; start then. (iPhones don't need this.)
  useEffect(() => {
    if (Platform.OS !== 'web' || !enabled || typeof document === 'undefined') return;
    const start = () => {
      if (status.isLoaded) player.play();
    };
    document.addEventListener('pointerdown', start, { once: true });
    return () => document.removeEventListener('pointerdown', start);
  }, [enabled, player, status.isLoaded]);

  return null;
};

export const MusicSettingsSection = () => {
  const { enabled, volume, setEnabled, setVolume } = useMusic();
  const [trackWidth, setTrackWidth] = useState(1);
  const percent = Math.round(clamp(volume) * 100);

  const setFromTouch = (event: GestureResponderEvent) => {
    const x = Math.max(0, Math.min(trackWidth, event.nativeEvent.locationX));
    setVolume(Number((x / trackWidth).toFixed(2)));
  };

  return (
    <View style={styles.section}>
      <View style={styles.titleRow}>
        <Text style={styles.musicIcon}>♪</Text>
        <Text style={styles.sectionTitle}>Music</Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Background music</Text>
        <View style={styles.rowRight}>
          <Text style={styles.value}>{enabled ? 'ON' : 'OFF'}</Text>
          <Switch
            value={enabled}
            onValueChange={setEnabled}
            accessibilityLabel="Background music"
            thumbColor={enabled ? palette.cream : palette.goldMuted}
            trackColor={{ false: palette.ink, true: palette.gold }}
          />
        </View>
      </View>

      <View style={[styles.volumeBlock, !enabled && styles.dimmed]}>
        <View style={styles.volumeHeader}>
          <Text style={styles.label}>Music volume</Text>
          <Text style={styles.value}>{percent}%</Text>
        </View>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Music volume"
          accessibilityValue={{ min: 0, max: 100, now: percent, text: `${percent}%` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'increment') setVolume(volume + 0.05);
            if (event.nativeEvent.actionName === 'decrement') setVolume(volume - 0.05);
          }}
          onLayout={(event: LayoutChangeEvent) =>
            setTrackWidth(Math.max(1, event.nativeEvent.layout.width))
          }
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={setFromTouch}
          onResponderMove={setFromTouch}
          style={styles.sliderTrack}
        >
          <View
            pointerEvents="none"
            style={[styles.sliderFill, { width: `${percent}%` }]}
          />
          <View
            pointerEvents="none"
            style={[styles.sliderThumb, { left: `${percent}%` }]}
          />
        </View>
        <View style={styles.sliderLabels}>
          <Text style={styles.sliderLabel}>0%</Text>
          <Text style={styles.sliderLabel}>100%</Text>
        </View>
      </View>

      <View style={styles.creditCard}>
        <Text style={styles.creditTitle}>♪ App & Music provided by Sterling Blue</Text>
        <Text style={styles.creditCopy}>
          Enjoy smooth jazz, relaxing instrumentals, and elegant originals from Sterling
          Blue. Now playing: "Infinity Pool Sunset."
        </Text>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Open Sterling Blue artist page"
          onPress={() => Linking.openURL(STERLING_BLUE_ARTIST_URL).catch(() => undefined)}
          style={({ pressed }) => [
            styles.artistButton,
            pressed && styles.artistButtonPressed,
          ]}
        >
          <Text style={styles.artistButtonText}>Open Artist Page</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.gold,
    backgroundColor: palette.emeraldDeep,
    padding: 12,
    gap: 10,
    marginTop: 12,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  musicIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.gold,
    color: palette.gold,
    textAlign: 'center',
    lineHeight: 22,
    fontSize: 14,
    fontWeight: '700',
  },
  sectionTitle: { color: palette.gold, fontSize: 15, fontWeight: '700' },
  row: {
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(216, 194, 138, 0.45)',
    backgroundColor: palette.emerald,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { color: palette.cream, fontSize: 13, fontWeight: '600' },
  value: { color: palette.gold, fontSize: 12, fontWeight: '700' },
  volumeBlock: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(216, 194, 138, 0.45)',
    backgroundColor: palette.emerald,
    padding: 10,
    gap: 8,
  },
  dimmed: { opacity: 0.55 },
  volumeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sliderTrack: {
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: palette.gold,
    backgroundColor: palette.ink,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sliderFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(216, 194, 138, 0.42)',
  },
  sliderThumb: {
    position: 'absolute',
    width: 18,
    height: 18,
    marginLeft: -9,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: palette.ink,
    backgroundColor: palette.cream,
  },
  sliderLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  sliderLabel: { color: palette.goldMuted, fontSize: 11, fontWeight: '600' },
  creditCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.gold,
    backgroundColor: palette.ink,
    padding: 12,
    gap: 8,
  },
  creditTitle: {
    color: palette.gold,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  creditCopy: { color: palette.cream, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  artistButton: {
    minHeight: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.gold,
    backgroundColor: 'rgba(216, 194, 138, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  artistButtonPressed: { backgroundColor: 'rgba(216, 194, 138, 0.26)' },
  artistButtonText: { color: palette.gold, fontSize: 14, fontWeight: '700' },
});
