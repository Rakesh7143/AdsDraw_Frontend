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
