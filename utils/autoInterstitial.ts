// utils/autoInterstitial.ts — timed interstitial ads ("auto ads").
//
// Rules:
//  1. The time of the last ad is saved in AsyncStorage (`lastAdShownTime`), so the gap
//     survives closing and reopening the app.
//  2. On launch and on every return from background, an ad is shown if the interval
//     (EXPO_PUBLIC_AUTO_AD_INTERVAL_MINUTES, default 60) has passed, or none was ever shown.
//  3. While the app is open, a timer re-checks regularly (every minute at most).
//  4. Never during a game: blocked routes (splash, auth, admin, number pick), the spin
//     wheel, the rewarded-ad flow, or the app-lock screen. It waits and shows once the
//     user is back on a normal screen.
//  5. The next ad is preloaded so it shows instantly. Load failures retry with back-off
//     and never throw. Ads older than 50 minutes are reloaded, because AdMob expires them.
//  6. Any ad (including a rewarded one, via markAdShown) restarts the interval, so two ads
//     never appear within one interval of each other.
//  7. Dev builds use Google's test unit. Release builds use EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID
//     and switch auto ads off if it is missing.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useId } from 'react';
import { AppState, type AppStateStatus, type NativeEventSubscription, Platform } from 'react-native';
import mobileAds, { AdEventType, InterstitialAd, TestIds } from 'react-native-google-mobile-ads';

import {
  ADMOB_INTERSTITIAL_ID,
  AUTO_AD_INTERVAL_MINUTES,
  AUTO_AD_INTERVAL_MS,
  AUTO_ADS_ENABLED,
} from '@/constants/config';

const STORAGE_KEY = 'lastAdShownTime';

const AD_UNIT_ID = __DEV__ ? TestIds.INTERSTITIAL : ADMOB_INTERSTITIAL_ID;
const ENABLED = AUTO_ADS_ENABLED && Platform.OS !== 'web' && !!AD_UNIT_ID;

/** How often the open-app timer checks. 1 minute, or faster when testing short intervals. */
const TICK_MS = Math.min(60_000, Math.max(10_000, Math.round(AUTO_AD_INTERVAL_MS / 4)));
/** Short pause after resume, route change or unblock so screen transitions finish first. */
const SETTLE_MS = 1500;
/** Load retry back-off: 30s, 1m, 2m, then every 5m. */
const RETRY_DELAYS_MS = [30_000, 60_000, 120_000, 300_000];
/** AdMob preloaded ads expire after about 1 hour; refresh before that. */
const AD_MAX_AGE_MS = 50 * 60_000;

/** Routes where an ad must never pop up (prefix match). */
const BLOCKED_ROUTE_PREFIXES = ['/auth', '/admin', '/draw'];

const log = (...args: unknown[]) => {
  if (__DEV__) console.log('[AutoAds]', ...args);
};

// ─── State ──────────────────────────────────────────────────────────────────────
let started = false;
let ad: InterstitialAd | null = null;
let adUnsubs: (() => void)[] = [];
let loaded = false;
let loading = false;
let loadedAt = 0;
let showing = false;
let checking = false;
let retryCount = 0;

let retryTimer: ReturnType<typeof setTimeout> | null = null;
let settleTimer: ReturnType<typeof setTimeout> | null = null;
let tickTimer: ReturnType<typeof setInterval> | null = null;
let appStateSub: NativeEventSubscription | null = null;
let appActive = AppState.currentState === 'active';

/** undefined = not read from storage yet; null = no ad has ever been shown. */
let lastShown: number | null | undefined;
let route = '';
const blocks = new Set<string>();

// ─── SDK init (shared with the rewarded ads on the dashboard) ──────────────────────
let initPromise: Promise<unknown> | null = null;
let sdkReady = false;
export function initMobileAds() {
  if (!initPromise) {
    initPromise = mobileAds()
      .initialize()
      .catch((e) => console.warn('[Ads] mobileAds().initialize() failed', e))
      .finally(() => {
        sdkReady = true; // even on failure: loads then fail normally and retry
      });
  }
  return initPromise;
}

// ─── lastAdShownTime persistence ────────────────────────────────────────────────
async function getLastShown(): Promise<number | null> {
  if (lastShown !== undefined) return lastShown;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const n = raw ? Number(raw) : NaN;
    lastShown = Number.isFinite(n) && n > 0 ? n : null;
  } catch (e) {
    log('could not read lastAdShownTime', e);
    lastShown = null;
  }
  return lastShown;
}

async function setLastShown(t: number | null) {
  lastShown = t;
  try {
    if (t == null) await AsyncStorage.removeItem(STORAGE_KEY);
    else await AsyncStorage.setItem(STORAGE_KEY, String(t));
  } catch (e) {
    log('could not save lastAdShownTime', e); // in-memory value still protects this session
  }
}

/** Milliseconds until the next ad is allowed (0 = allowed now). */
async function msUntilDue(): Promise<number> {
  const last = await getLastShown();
  if (last == null) return 0;
  const now = Date.now();
  if (last > now) {
    // Device clock went backwards: restart the gap from now instead of blocking for days.
    await setLastShown(now);
    return AUTO_AD_INTERVAL_MS;
  }
  return Math.max(0, last + AUTO_AD_INTERVAL_MS - now);
}

/**
 * Record that some ad just appeared (e.g. a rewarded ad on the dashboard), so the timed
 * interstitial waits a full interval after it.
 */
export function markAdShown() {
  setLastShown(Date.now());
}

/** Dev helper: forget the last ad time so the next check shows an ad immediately. */
export async function resetAutoAdTimer() {
  await setLastShown(null);
  scheduleCheck('timer reset', 0);
}

// ─── Blocking (games, rewarded flow, app lock, routes) ────────────────────────────
function isBlockedRoute(path: string) {
  if (!path || path === '/') return true; // unknown yet or splash screen
  return BLOCKED_ROUTE_PREFIXES.some((p) => path === p || path.startsWith(p + '/'));
}

function blockReason(): string | null {
  if (!appActive) return 'app not in foreground';
  if (showing) return 'an ad is already showing';
  if (blocks.size) return `blocked by ${[...blocks].join(', ')}`;
  if (isBlockedRoute(route)) return `blocked route "${route || '(none)'}"`;
  return null;
}

export function setAutoAdBlocked(key: string, blocked: boolean) {
  if (blocked) {
    blocks.add(key);
  } else if (blocks.delete(key) && blocks.size === 0) {
    scheduleCheck('unblocked');
  }
}

/** Keep auto ads away while `active` is true (e.g. while a game/modal is open). */
export function useAutoAdBlock(name: string, active: boolean) {
  const id = useId();
  useEffect(() => {
    if (!active) return;
    const key = `${name}${id}`;
    setAutoAdBlocked(key, true);
    return () => setAutoAdBlocked(key, false);
  }, [name, id, active]);
}

export function setAutoAdRoute(path: string) {
  if (path === route) return;
  route = path;
  if (!isBlockedRoute(path)) scheduleCheck(`route ${path}`);
}

// ─── Loading / preloading ──────────────────────────────────────────────────────
function releaseAd() {
  adUnsubs.forEach((u) => {
    try {
      u();
    } catch {}
  });
  adUnsubs = [];
  ad = null;
  loaded = false;
  loading = false;
}

function scheduleRetry() {
  if (!started) return;
  if (retryTimer) clearTimeout(retryTimer);
  const delay = RETRY_DELAYS_MS[Math.min(retryCount, RETRY_DELAYS_MS.length - 1)];
  retryCount++;
  log(`load failed, retrying in ${delay / 1000}s`);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    load();
  }, delay);
}

function load() {
  if (!ENABLED || !started || !sdkReady || loaded || loading || showing) return;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  releaseAd();
  loading = true;
  try {
    const a = InterstitialAd.createForAdRequest(AD_UNIT_ID, { requestNonPersonalizedAdsOnly: false });
    adUnsubs = [
      a.addAdEventListener(AdEventType.LOADED, () => {
        loading = false;
        loaded = true;
        loadedAt = Date.now();
        retryCount = 0;
        log('ad preloaded');
        scheduleCheck('ad loaded', 0);
      }),
      a.addAdEventListener(AdEventType.ERROR, (error) => {
        log('ad error', error);
        const wasShowing = showing;
        showing = false;
        releaseAd();
        if (wasShowing) load();
        else scheduleRetry();
      }),
      a.addAdEventListener(AdEventType.CLOSED, () => {
        log('ad closed, preloading the next one');
        showing = false;
        releaseAd();
        load();
      }),
    ];
    ad = a;
    a.load();
  } catch (e) {
    log('could not create ad request', e);
    releaseAd();
    scheduleRetry();
  }
}

// ─── Checking / showing ─────────────────────────────────────────────────────────
function scheduleCheck(reason: string, delay = SETTLE_MS) {
  if (!ENABLED || !started) return;
  if (settleTimer) clearTimeout(settleTimer);
  settleTimer = setTimeout(() => {
    settleTimer = null;
    check(reason);
  }, delay);
}

async function check(reason: string) {
  if (!ENABLED || !started || checking || showing) return;
  checking = true;
  try {
    const wait = await msUntilDue();
    if (wait > 0) {
      log(`${reason}: next ad allowed in ${Math.ceil(wait / 1000)}s`);
      return;
    }
    const blocked = blockReason();
    if (blocked) {
      log(`${reason}: ad is due but waiting (${blocked})`);
      return;
    }
    if (!loaded || !ad) {
      log(`${reason}: ad is due but none is loaded yet`);
      load();
      return;
    }
    if (Date.now() - loadedAt > AD_MAX_AGE_MS) {
      log(`${reason}: preloaded ad is too old, reloading`);
      releaseAd();
      load();
      return;
    }

    // Save the time BEFORE showing: if the app is killed during the ad,
    // reopening it still won't show a second ad.
    const previous = lastShown ?? null;
    await setLastShown(Date.now());
    if (blockReason()) {
      // something blocked us while saving; undo and wait for the next chance
      await setLastShown(previous);
      return;
    }
    showing = true;
    log(`${reason}: showing interstitial`);
    try {
      await ad.show();
    } catch (e) {
      log('show failed', e);
      showing = false;
      await setLastShown(previous); // nothing was seen, so don't use up the interval
      releaseAd();
      load();
    }
  } catch (e) {
    log('check failed', e); // never crash the app over an ad
  } finally {
    checking = false;
  }
}

// ─── Lifecycle ──────────────────────────────────────────────────────────────────
function startTick() {
  if (tickTimer) return;
  tickTimer = setInterval(() => check('timer'), TICK_MS);
}

function stopTick() {
  if (tickTimer) clearInterval(tickTimer);
  tickTimer = null;
}

function onAppStateChange(state: AppStateStatus) {
  const wasActive = appActive;
  appActive = state === 'active';
  if (appActive && !wasActive) {
    startTick();
    load(); // no-op if one is already loaded/loading
    scheduleCheck('app resumed');
  } else if (!appActive && wasActive) {
    stopTick();
    if (settleTimer) clearTimeout(settleTimer);
    settleTimer = null;
  }
}

export function startAutoInterstitials() {
  if (started) return;
  started = true;
  if (!ENABLED) {
    log(
      `disabled (enabled flag: ${AUTO_ADS_ENABLED}, platform: ${Platform.OS}, ` +
        `ad unit: ${AD_UNIT_ID ? 'set' : 'missing EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID'})`
    );
    if (!__DEV__ && AUTO_ADS_ENABLED && !AD_UNIT_ID) {
      console.warn('[AutoAds] EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID is not set; auto ads are off.');
    }
    return;
  }
  log(`started: interval ${AUTO_AD_INTERVAL_MINUTES} min, check every ${TICK_MS / 1000}s`);
  appActive = AppState.currentState === 'active';
  appStateSub = AppState.addEventListener('change', onAppStateChange);
  initMobileAds().then(() => load());
  if (appActive) startTick();
  scheduleCheck('app launch');
}

export function stopAutoInterstitials() {
  started = false;
  appStateSub?.remove();
  appStateSub = null;
  stopTick();
  if (settleTimer) clearTimeout(settleTimer);
  if (retryTimer) clearTimeout(retryTimer);
  settleTimer = retryTimer = null;
  if (!showing) releaseAd();
}
