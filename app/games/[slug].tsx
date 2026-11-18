// app/games/[slug].tsx — one mini game: menu (Continue / New Game / map / sound / how to play)
// and the full-screen player. The game runs in a WebView; this screen is the bridge to the server:
// it starts a play session, sends the result, and passes the coins the server awarded back to the game.
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, BackHandler, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import GameIcon from '@/components/games/GameIcon';
import AppBackground from '@/components/ui/AppBackground';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { Brand } from '@/constants/brand';
import { gameMeta } from '@/constants/games';
import { buildGameHtml, hasGame, scriptJson, type GameConfig } from '@/games/html';
import { useAutoAdBlock } from '@/utils/autoInterstitial';
import { GamesApi, type GameStats } from '@/utils/gamesApi';
import { friendlyError } from '@/utils/friendlyError';
import { resetToLogin } from '@/utils/navigation';

const SOUND_KEY = 'games_sound';
const GFX_SIMPLE_KEY = 'games_gfx_simple';
/** quality tier the in-game FPS monitor settled on for this phone */
const GFX_TIER_KEY = 'games_gfx_tier';
const MAP_KEY = 'games_map_';
const fmt = (n: number) => Number(n || 0).toLocaleString('en-IN');

export default function GameScreen() {
  const { slug: rawSlug } = useLocalSearchParams<{ slug: string }>();
  const slug = String(rawSlug || '');
  const meta = gameMeta(slug);
  const insets = useSafeAreaInsets();

  const [stats, setStats] = useState<GameStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [sound, setSound] = useState(true);
  const [simpleGfx, setSimpleGfx] = useState(false);
  const [ready, setReady] = useState(false); // the game page posted 'ready'
  const gfxTier = useRef<number | undefined>(undefined);
  const [map, setMap] = useState<string | undefined>(meta?.maps?.[0]?.key);
  const [html, setHtml] = useState<string | null>(null); // non-null = playing

  const web = useRef<WebView>(null);
  const session = useRef<string | null>(null);
  const playing = html !== null;

  // no timed interstitial on top of a running game; it waits for the menu
  useAutoAdBlock('mini-game', playing || starting);

  const loadStats = useCallback(async () => {
    try {
      const home = await GamesApi.home();
      setStats(home.games.find((g) => g.slug === slug) || null);
    } catch (e: any) {
      if (e?.message === 'SESSION_EXPIRED') resetToLogin();
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadStats();
    AsyncStorage.getItem(SOUND_KEY).then((v) => v !== null && setSound(v === '1')).catch(() => {});
    AsyncStorage.getItem(GFX_SIMPLE_KEY).then((v) => setSimpleGfx(v === '1')).catch(() => {});
    AsyncStorage.getItem(GFX_TIER_KEY)
      .then((v) => {
        const n = v === null ? NaN : Number(v);
        if (n === 0 || n === 1 || n === 2) gfxTier.current = n;
      })
      .catch(() => {});
    AsyncStorage.getItem(MAP_KEY + slug).then((v) => v && meta?.maps?.some((m) => m.key === v) && setMap(v)).catch(() => {});
  }, [loadStats, slug, meta]);

  const toggleSound = (on: boolean) => {
    setSound(on);
    AsyncStorage.setItem(SOUND_KEY, on ? '1' : '0').catch(() => {});
  };
  const toggleSimpleGfx = (on: boolean) => {
    setSimpleGfx(on);
    AsyncStorage.setItem(GFX_SIMPLE_KEY, on ? '1' : '0').catch(() => {});
  };
  const chooseMap = (key: string) => {
    setMap(key);
    AsyncStorage.setItem(MAP_KEY + slug, key).catch(() => {});
  };

  const run = (js: string) => web.current?.injectJavaScript(`try{${js}}catch(e){};true;`);

  /** Ask the server for a play session and return the config the game needs. */
  const newSession = useCallback(
    async (mode: 'continue' | 'new'): Promise<GameConfig> => {
      const st = await GamesApi.start(slug, mode);
      session.current = st.session;
      return {
        name: meta?.name || slug, goal: st.goal, stage: st.stage, sound, plan: st.plan, map, topInset: insets.top,
        gfx: { simple: simpleGfx, tier: gfxTier.current },
      };
    },
    [slug, meta, sound, map, insets.top, simpleGfx]
  );

  const play = async (mode: 'continue' | 'new') => {
    if (starting) return;
    setStarting(true);
    try {
      const config = await newSession(mode);
      setReady(false);
      setTimeout(() => setReady(true), 6000); // never leave the cover up if 'ready' is lost
      setHtml(buildGameHtml(slug, config));
    } catch (e: any) {
      if (e?.message === 'SESSION_EXPIRED') resetToLogin();
      else Alert.alert('Could not start the game', friendlyError(e, 'Please try again.'));
    } finally {
      setStarting(false);
    }
  };

  const confirmNew = () => {
    if ((stats?.stage || 1) <= 1) return play('new');
    Alert.alert('Start a new game?', `You are on stage ${stats?.stage}. A new game starts again from stage 1. Your best score is kept.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'New game', style: 'destructive', onPress: () => play('new') },
    ]);
  };

  const exitGame = useCallback(() => {
    session.current = null;
    setHtml(null);
    loadStats();
  }, [loadStats]);

  const onMessage = async (e: WebViewMessageEvent) => {
    let m: any;
    try {
      m = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (m.type === 'haptic') {
      const map2: Record<string, () => Promise<void>> = {
        light: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
        medium: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
        heavy: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy),
        success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
        error: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
      };
      (map2[m.style] || map2.light)().catch(() => {});
    } else if (m.type === 'finish') {
      const id = session.current;
      session.current = null;
      if (!id) return run(`RZ.onResult(${scriptJson({ error: 'This play was not saved.' })})`);
      try {
        const result = await GamesApi.finish(id, {
          score: Number(m.score) || 0,
          duration: Number(m.duration) || 0,
          goal_met: !!m.goal_met,
          collected: Array.isArray(m.collected) ? m.collected : [],
        });
        run(`RZ.onResult(${scriptJson(result)})`);
      } catch (err: any) {
        run(`RZ.onResult(${scriptJson({ error: friendlyError(err, 'Could not save this play. Please try again.') })})`);
      }
    } else if (m.type === 'replay') {
      try {
        run(`RZ.restart(${scriptJson(await newSession('continue'))})`);
      } catch (err: any) {
        Alert.alert('Could not start the game', friendlyError(err, 'Please try again.'));
        exitGame();
      }
    } else if (m.type === 'ready') {
      setReady(true);
    } else if (m.type === 'quality') {
      // the game lowered (or raised) its 3D quality after measuring FPS; start there next time
      const tier = Number(m.tier);
      if (tier === 0 || tier === 1 || tier === 2) {
        gfxTier.current = tier;
        AsyncStorage.setItem(GFX_TIER_KEY, String(tier)).catch(() => {});
      }
    } else if (m.type === 'sound') {
      toggleSound(!!m.on); // the in-game mute button
    } else if (m.type === 'exit') {
      exitGame();
    } else if (m.type === 'error') {
      console.warn('[game]', slug, m.message, m.line);
    }
  };

  // Android back button and leaving the app pause the game instead of dropping the run
  useEffect(() => {
    if (!playing) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      run('RZ.pause()');
      return true;
    });
    const app = AppState.addEventListener('change', (st) => {
      if (st !== 'active') run('RZ.pause()');
    });
    return () => {
      back.remove();
      app.remove();
    };
  }, [playing]);

  if (!meta || !hasGame(slug)) {
    return (
      <AppBackground>
        <ScreenHeader title="Game" />
        <Text style={s.missing}>This game is not available.</Text>
      </AppBackground>
    );
  }

  if (playing) {
    return (
      <View style={s.player}>
        <StatusBar hidden />
        <WebView
          ref={web}
          source={{ html: html!, baseUrl: 'about:blank' }}
          originWhitelist={['*']}
          onMessage={onMessage}
          javaScriptEnabled
          domStorageEnabled={false}
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          textZoom={100}
          setSupportMultipleWindows={false}
          mediaPlaybackRequiresUserAction={false}
          allowsInlineMediaPlayback
          androidLayerType="hardware"
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          // the page is self-contained: block every navigation away from it
          onShouldStartLoadWithRequest={(req) => !/^(https?|intent|market|tel|mailto):/i.test(req.url)}
          style={s.web}
        />
        {!ready ? (
          <View style={s.boot} pointerEvents="none">
            <GameIcon slug={slug} size={84} />
            <Text style={s.bootName}>{meta.name}</Text>
            <ActivityIndicator color="#FFD54A" style={{ marginTop: 14 }} />
          </View>
        ) : null}
      </View>
    );
  }

  const stage = stats?.stage || 1;
  const bigReward = !!stats && stats.goal_reward_left_today > 0 && stage >= stats.best_stage;

  return (
    <AppBackground>
      <ScreenHeader title={meta.name} subtitle={meta.tagline} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={meta.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
          <MaterialCommunityIcons name={meta.icon as any} size={170} color="rgba(255,255,255,0.14)" style={s.heroGhost} />
          <View style={s.heroIcon}>
            <GameIcon slug={slug} size={88} />
          </View>
          <Text style={s.heroName}>{meta.name}</Text>
          <View style={s.statRow}>
            <View style={s.stat}><Text style={s.statValue}>{loading ? '—' : fmt(stats?.best_score || 0)}</Text><Text style={s.statLabel}>Best score</Text></View>
            <View style={s.stat}><Text style={s.statValue}>{loading ? '—' : stage}</Text><Text style={s.statLabel}>Stage</Text></View>
            <View style={s.stat}><Text style={s.statValue}>{loading ? '—' : fmt(stats?.plays || 0)}</Text><Text style={s.statLabel}>Plays</Text></View>
          </View>
        </LinearGradient>

        {stats ? (
          <View style={s.goal}>
            <MaterialCommunityIcons name="flag-checkered" size={20} color="#FFD54A" />
            <View style={{ flex: 1 }}>
              <Text style={s.goalTitle}>Goal: {stats.goal}</Text>
              <Text style={s.goalSub}>
                {bigReward
                  ? `Reward today: ${stats.goal_coins[0]} to ${stats.goal_coins[1]} coins for clearing stage ${stage}`
                  : stats.goal_reward_left_today > 0
                    ? `Beat your highest stage (${stats.best_stage}) for the full reward. Replays pay 1 to 3 coins.`
                    : 'Today’s goal reward is claimed. More wins pay 1 to 3 coins.'}
              </Text>
            </View>
          </View>
        ) : null}

        {meta.maps ? (
          <>
            <Text style={s.section}>Choose a map</Text>
            <View style={s.maps}>
              {meta.maps.map((m) => (
                <Pressable key={m.key} onPress={() => chooseMap(m.key)} style={[s.mapWrap, map === m.key && s.mapOn]}>
                  <LinearGradient colors={m.colors} style={s.map}>
                    {map === m.key ? <Feather name="check-circle" size={18} color="#fff" /> : null}
                  </LinearGradient>
                  <Text style={[s.mapLabel, map === m.key && { color: '#fff' }]} numberOfLines={1}>{m.label}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}

        <Pressable onPress={() => play('continue')} disabled={starting} style={({ pressed }) => [s.primary, pressed && { transform: [{ translateY: 3 }] }]}>
          {starting ? <ActivityIndicator color="#1B1340" /> : (
            <>
              <Feather name="play" size={20} color="#1B1340" />
              <Text style={s.primaryText}>{stage > 1 ? `Continue · Stage ${stage}` : 'Play'}</Text>
            </>
          )}
        </Pressable>
        {stage > 1 ? (
          <Pressable onPress={confirmNew} disabled={starting} style={({ pressed }) => [s.secondary, pressed && { opacity: 0.75 }]}>
            <Feather name="rotate-ccw" size={17} color="#fff" />
            <Text style={s.secondaryText}>New game (stage 1)</Text>
          </Pressable>
        ) : null}

        <View style={s.option}>
          <Feather name={sound ? 'volume-2' : 'volume-x'} size={19} color="#fff" />
          <Text style={s.optionText}>Sound effects</Text>
          <Switch value={sound} onValueChange={toggleSound} trackColor={{ true: Brand.primary, false: 'rgba(255,255,255,0.25)' }} thumbColor="#fff" />
        </View>
        <View style={s.option}>
          <Feather name="zap" size={19} color="#fff" />
          <View style={{ flex: 1 }}>
            <Text style={s.optionText}>Simple graphics</Text>
            <Text style={s.optionSub}>Smoother play on older phones</Text>
          </View>
          <Switch value={simpleGfx} onValueChange={toggleSimpleGfx} trackColor={{ true: Brand.primary, false: 'rgba(255,255,255,0.25)' }} thumbColor="#fff" />
        </View>

        <Text style={s.section}>How to play</Text>
        <View style={s.how}>
          {meta.howTo.map((line, i) => (
            <View key={i} style={s.howRow}>
              <View style={s.howNum}><Text style={s.howNumText}>{i + 1}</Text></View>
              <Text style={s.howText}>{line}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </AppBackground>
  );
}

const s = StyleSheet.create({
  player: { flex: 1, backgroundColor: '#05070F' },
  web: { flex: 1, backgroundColor: '#05070F' },
  missing: { color: '#fff', textAlign: 'center', marginTop: 40 },

  hero: { borderRadius: 24, padding: 20, overflow: 'hidden', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  heroGhost: { position: 'absolute', right: -30, top: -20 },
  heroIcon: { width: 88, height: 88, borderRadius: 21, elevation: 8, backgroundColor: 'rgba(0,0,0,0.2)' },
  heroName: { color: '#fff', fontSize: 24, fontWeight: '900', marginTop: 12 },
  statRow: { flexDirection: 'row', marginTop: 16, backgroundColor: 'rgba(0,0,0,0.22)', borderRadius: 16, paddingVertical: 12, alignSelf: 'stretch' },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { color: '#fff', fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
  statLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '700', marginTop: 2 },

  goal: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginTop: 14, padding: 14, borderRadius: 16, backgroundColor: 'rgba(255,213,74,0.1)', borderWidth: 1, borderColor: 'rgba(255,213,74,0.35)' },
  goalTitle: { color: '#fff', fontWeight: '800', fontSize: 14 },
  goalSub: { color: '#FFE9A3', fontSize: 12.5, marginTop: 3, lineHeight: 17 },

  section: { color: '#fff', fontSize: 16, fontWeight: '900', marginTop: 20, marginBottom: 10 },
  maps: { flexDirection: 'row', gap: 10 },
  mapWrap: { flex: 1, borderRadius: 16, padding: 4, borderWidth: 2, borderColor: 'transparent' },
  mapOn: { borderColor: '#FFD54A' },
  map: { height: 64, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  mapLabel: { color: Brand.textMuted, fontSize: 12, fontWeight: '800', textAlign: 'center', marginTop: 6 },

  primary: { marginTop: 20, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFD54A', paddingVertical: 17, borderRadius: 18, borderBottomWidth: 5, borderBottomColor: '#C78F00' },
  primaryText: { color: '#1B1340', fontSize: 17, fontWeight: '900' },
  secondary: { marginTop: 10, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 16, backgroundColor: Brand.surfaceStrong, borderWidth: 1, borderColor: Brand.borderStrong },
  secondaryText: { color: '#fff', fontSize: 15, fontWeight: '800' },

  option: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border },
  optionText: { flex: 1, color: '#fff', fontSize: 14.5, fontWeight: '700' },
  optionSub: { color: Brand.textMuted, fontSize: 12, marginTop: 1 },
  boot: { ...StyleSheet.absoluteFillObject, backgroundColor: '#05070F', alignItems: 'center', justifyContent: 'center' },
  bootName: { color: '#fff', fontSize: 20, fontWeight: '900', marginTop: 14 },

  how: { backgroundColor: Brand.surface, borderRadius: 18, borderWidth: 1, borderColor: Brand.border, padding: 14, gap: 12 },
  howRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  howNum: { width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  howNumText: { color: '#fff', fontWeight: '900', fontSize: 12 },
  howText: { flex: 1, color: Brand.textSecondary, fontSize: 13.5, lineHeight: 19 },
});
