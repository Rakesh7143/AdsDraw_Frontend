/**
 * Central app config. Values come from .env / .env.local (EXPO_PUBLIC_* only).
 * Expo inlines EXPO_PUBLIC_* at bundle time, so restart Metro after changing them.
 * Never put secrets here: everything in this file ships inside the app.
 */

const stripTrailingSlash = (url: string) => url.replace(/\/+$/, '');

/** Django backend base URL, e.g. https://adsdraw.in or http://localhost:8000 */
export const BASE_URL = stripTrailingSlash(
  process.env.EXPO_PUBLIC_API_URL || 'https://adsdraw.in'
);

/** Public website, used in share messages and legal pages (stays the real site even when API_URL is localhost) */
export const WEBSITE_URL = stripTrailingSlash(
  process.env.EXPO_PUBLIC_WEBSITE_URL || 'https://adsdraw.in'
);

/** Support contact shown in Privacy Policy / Terms */
export const SUPPORT_EMAIL =
  process.env.EXPO_PUBLIC_SUPPORT_EMAIL || 'support@adsdraw.in';

/** Google OAuth "Web application" client ID (used by GoogleSignin.configure) */
export const GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
  '597545200439-234kvfn6ehi5ka53rqs82u6p40jbv0sg.apps.googleusercontent.com';

/** AdMob rewarded ad unit ID (test ads are used automatically in __DEV__) */
export const ADMOB_REWARDED_ID =
  process.env.EXPO_PUBLIC_ADMOB_REWARDED_ID ||
  'ca-app-pub-2829094250438709/7999410522';

// ─── Auto interstitial ads (see utils/autoInterstitial.ts) ──────────────────────

/** AdMob INTERSTITIAL ad unit ID for release builds (dev builds always use Google's test unit).
 *  Must be a separate interstitial unit from AdMob; a rewarded unit ID will not work here. */
export const ADMOB_INTERSTITIAL_ID = process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID || '';

/** Master switch for the timed interstitial. Set EXPO_PUBLIC_AUTO_ADS_ENABLED=false to turn it off. */
export const AUTO_ADS_ENABLED = process.env.EXPO_PUBLIC_AUTO_ADS_ENABLED !== 'false';

/** Fallback when the .env value is missing or invalid: 1 hour. */
const DEFAULT_AUTO_AD_INTERVAL_MIN = 60;
/** Dev builds can go as low as 30 seconds for testing. */
const MIN_DEV_AUTO_AD_INTERVAL_MIN = 0.5;
/** Release builds never go below this, so a leftover test value (e.g. 2) can't ship
 *  and spam real users with ads (an AdMob policy risk). */
const MIN_RELEASE_AUTO_AD_INTERVAL_MIN = 15;

const parsedAutoAdMinutes = parseFloat(process.env.EXPO_PUBLIC_AUTO_AD_INTERVAL_MINUTES ?? '');
const autoAdMinutes =
  Number.isFinite(parsedAutoAdMinutes) && parsedAutoAdMinutes > 0
    ? parsedAutoAdMinutes
    : DEFAULT_AUTO_AD_INTERVAL_MIN;

/** Minimum gap between two ads, in minutes (decimals allowed, e.g. 1.5). */
export const AUTO_AD_INTERVAL_MINUTES = Math.max(
  __DEV__ ? MIN_DEV_AUTO_AD_INTERVAL_MIN : MIN_RELEASE_AUTO_AD_INTERVAL_MIN,
  autoAdMinutes
);
export const AUTO_AD_INTERVAL_MS = Math.round(AUTO_AD_INTERVAL_MINUTES * 60_000);
