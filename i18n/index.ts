// i18n/index.ts — app language (English, हिन्दी, తెలుగు, தமிழ், ಕನ್ನಡ).
//
// * Saved on this phone; every screen using useT() re-renders the moment it changes.
// * First launch follows the phone's language when we support it, else English.
// * A key missing in a language falls back to English, so a half-translated screen never breaks.
// * Legal documents, emails and server messages stay in English (the legal text is authoritative).
//
// Usage:  const { t } = useT();   t('settings.title')   t('wallet.minWithdraw', { amount: '₹300' })
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

import en, { type TKey } from './en';
import hi from './hi';
import kn from './kn';
import ta from './ta';
import te from './te';

export type Lang = 'en' | 'hi' | 'te' | 'ta' | 'kn';
export type { TKey };

export const LANGUAGES: { code: Lang; native: string; english: string }[] = [
  { code: 'en', native: 'English', english: 'English' },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi' },
  { code: 'te', native: 'తెలుగు', english: 'Telugu' },
  { code: 'ta', native: 'தமிழ்', english: 'Tamil' },
  { code: 'kn', native: 'ಕನ್ನಡ', english: 'Kannada' },
];

const DICTS: Record<Lang, Partial<Record<TKey, string>>> = { en, hi, te, ta, kn };
const KEY = 'pref_language';
export const DEFAULT_LANG: Lang = 'en';

function deviceLang(): Lang {
  try {
    const code = Intl.DateTimeFormat().resolvedOptions().locale.slice(0, 2).toLowerCase();
    return (LANGUAGES.some((l) => l.code === code) ? code : 'en') as Lang;
  } catch {
    return 'en';
  }
}

let current: Lang = deviceLang();
let loaded = false;
const listeners = new Set<(l: Lang) => void>();

async function load() {
  if (loaded) return current;
  loaded = true;
  try {
    const v = await AsyncStorage.getItem(KEY);
    if (v && v in DICTS) current = v as Lang;
  } catch {}
  listeners.forEach((l) => l(current));
  return current;
}
load();

export const getLang = () => current;

/** Locale for dates/numbers in the chosen language, e.g. toLocaleDateString(localeOf(lang)). */
export const localeOf = (lang: Lang = current) => `${lang}-IN`;

/** The language a fresh install would use (the phone's, when supported). */
export const defaultLang = () => deviceLang();

export async function setLang(lang: Lang) {
  current = lang;
  loaded = true;
  listeners.forEach((l) => l(lang));
  try {
    await AsyncStorage.setItem(KEY, lang);
  } catch {}
}

/** Translate outside components (alerts in helpers). Components should use useT(). */
export function translate(key: TKey, vars?: Record<string, string | number>, lang: Lang = current): string {
  let s = DICTS[lang][key] ?? en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function useT() {
  const [lang, setLangState] = useState<Lang>(current);
  useEffect(() => {
    listeners.add(setLangState);
    load().then(setLangState);
    return () => {
      listeners.delete(setLangState);
    };
  }, []);
  return {
    lang,
    setLang,
    t: (key: TKey, vars?: Record<string, string | number>) => translate(key, vars, lang),
  };
}
