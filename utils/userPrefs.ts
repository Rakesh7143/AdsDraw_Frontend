// User-side app preferences stored on this phone, and "Reset settings" back to defaults.
// Account, wallet, picks and game progress live on the server and are never touched here.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { isAppLockEnabled, setAppLock } from '@/components/AppLockGate';
import { defaultLang, getLang, LANGUAGES, setLang } from '@/i18n';
import { getTimeFormatNow, setTimeFormat } from './timeFormat';

/** Keys/prefixes of device preferences. Ad-pacing timers are NOT preferences (anti-abuse) and stay. */
const PREF_PREFIXES = ['games_sound', 'games_gfx_simple', 'games_gfx_tier', 'games_map_'];

export const DEFAULT_PREFS = { timeFormat: '12h' as const, appLock: false, gameSound: true, simpleGraphics: false };

/** What differs from the defaults right now (for the confirmation text). */
export async function changedPreferences(): Promise<string[]> {
  const out: string[] = [];
  if (getLang() !== defaultLang()) out.push(LANGUAGES.find((l) => l.code === getLang())?.native || 'Language');
  if (getTimeFormatNow() !== DEFAULT_PREFS.timeFormat) out.push('24-hour clock');
  if (await isAppLockEnabled().catch(() => false)) out.push('App lock');
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => PREF_PREFIXES.some((p) => k.startsWith(p)));
    if (keys.length) out.push('Game sound, graphics & map choices');
  } catch {}
  return out;
}

/** Put every device preference back to its default. */
export async function resetUserPreferences() {
  await setTimeFormat(DEFAULT_PREFS.timeFormat);
  await setLang(defaultLang());
  await setAppLock(false); // turning it off never needs a biometric check
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => PREF_PREFIXES.some((p) => k.startsWith(p)));
    if (keys.length) await AsyncStorage.multiRemove(keys);
  } catch {}
}
