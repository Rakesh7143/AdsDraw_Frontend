// Phone location for the admin profile view: city, state and country only.
// - Asks once, with a short explanation first; never nags after a "No".
// - Uses approximate (city-level) location; coordinates stay on the phone. Only the place
//   names from the phone's reverse geocoder are sent to /api/auth/location/.
// - Refreshes at most every 12 hours. Never throws: location must not break the app.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { Alert, Linking } from 'react-native';

import ApiService from './api';

const ASKED_KEY = 'pref:location_asked';
const SENT_AT_KEY = 'pref:location_sent_at';
const REFRESH_MS = 12 * 60 * 60 * 1000;

// expo-location is a native module: an app build without it must still run (no location).
// Check the native side first. Requiring the JS package in a build that lacks it makes Metro log
// "Cannot find native module 'ExpoLocation'" even though we catch it. Fix: rebuild the dev client.
let loaded: typeof import('expo-location') | null | undefined;
function loadModule(): typeof import('expo-location') | null {
  if (loaded !== undefined) return loaded;
  loaded = null;
  if (!requireOptionalNativeModule('ExpoLocation')) {
    if (__DEV__) console.warn('[location] Not in this build: run `npm run phone:build` to include expo-location.');
    return loaded;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = require('expo-location');
  } catch {
    loaded = null;
  }
  return loaded ?? null;
}

export type LocationStatus = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export async function locationStatus(): Promise<LocationStatus> {
  const Location = loadModule();
  if (!Location) return 'unavailable';
  try {
    const p = await Location.getForegroundPermissionsAsync();
    return p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'unavailable';
  }
}

function explain(): Promise<boolean> {
  return new Promise((resolve) =>
    Alert.alert(
      'Share your city?',
      'Roz Pick uses your approximate city and state to keep accounts safe and stop fraud. We never store your exact location.',
      [
        { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Continue', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    )
  );
}

async function send(Location: NonNullable<ReturnType<typeof loadModule>>, force: boolean): Promise<boolean> {
  if (!force) {
    const last = Number(await AsyncStorage.getItem(SENT_AT_KEY).catch(() => null)) || 0;
    if (Date.now() - last < REFRESH_MS) return true;
  }
  const pos =
    (await Location.getLastKnownPositionAsync({ maxAge: 6 * 60 * 60 * 1000 }).catch(() => null)) ||
    (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }).catch(() => null));
  if (!pos) return false;
  const places = await Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }).catch(() => []);
  const p = places?.[0];
  if (!p) return false;
  const body = {
    city: p.city || p.subregion || p.district || '',
    region: p.region || '',
    country: p.country || '',
    country_code: p.isoCountryCode || '',
  };
  if (!body.city && !body.region && !body.country) return false;
  const res = await ApiService.post('/api/auth/location/', body);
  if (res.ok) await AsyncStorage.setItem(SENT_AT_KEY, String(Date.now())).catch(() => {});
  return res.ok;
}

/**
 * Call after sign-in (e.g. on the dashboard). `ask`: show the one-time explanation + system
 * prompt if the user has never been asked. Sends the city if permission is (or becomes) granted.
 */
export async function shareLocationIfAllowed({ ask = true, force = false } = {}): Promise<LocationStatus> {
  const Location = loadModule();
  if (!Location) return 'unavailable';
  try {
    let perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted && ask && perm.canAskAgain) {
      const asked = await AsyncStorage.getItem(ASKED_KEY).catch(() => null);
      if (!asked || force) {
        await AsyncStorage.setItem(ASKED_KEY, '1').catch(() => {});
        if (await explain()) perm = await Location.requestForegroundPermissionsAsync();
      }
    }
    if (!perm.granted) return perm.canAskAgain ? 'undetermined' : 'denied';
    await send(Location, force);
    return 'granted';
  } catch {
    return 'unavailable';
  }
}

/** Settings row: turn location on (asks, or opens system settings after a permanent "No"). */
export async function enableLocationFromSettings(): Promise<LocationStatus> {
  const status = await locationStatus();
  if (status === 'denied') {
    Alert.alert('Location is off', 'Turn on location for Roz Pick in your phone’s app settings.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Open settings', onPress: () => Linking.openSettings() },
    ]);
    return status;
  }
  return shareLocationIfAllowed({ ask: true, force: true });
}
