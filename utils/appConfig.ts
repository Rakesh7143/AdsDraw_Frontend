// Public app configuration (maintenance, min version, support, fair-play rules).
import * as Application from 'expo-application';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { BASE_URL } from '@/constants/config';

export type AppConfig = {
  maintenance: { enabled: boolean; message: string };
  min_app_version: string;
  /** Version name set by the admin for display ('' or missing = show the installed version). */
  app_version?: string;
  broadcast: string;
  support: { email: string; hours: string; payout_sla_hours: number };
  company: { name: string; address: string; gstin: string; grievance_officer?: string };
  /** Timed interstitial ("auto ads") settings from the admin console. Missing on older servers. */
  ads?: { auto_enabled: boolean; interval_minutes: number; max_per_day: number; open_delay_seconds: number };
  rules: {
    pick_close_hour: number;
    /** minute of the result time (newer servers) */
    pick_close_minute?: number;
    /** "HH:MM" result time: picking closes and results can be published (newer servers) */
    pick_close_time?: string;
    number_range: [number, number];
    /** "HH:MM" when results are announced */
    result_time?: string;
    winner_share_percent: number;
    /** tiered split by who picked first: % for ranks 1-10, rest_percent shared by the others */
    prize_tiers?: { top: number[]; rest_percent: number };
    min_withdrawal: string;
    ads_for_daily_pick: number;
    referral: { signup_bonus: string; active_bonus: string; active_days: number; first_withdrawal_bonus: string };
  };
};

let cached: { at: number; data: AppConfig } | null = null;

export async function getAppConfig(force = false): Promise<AppConfig | null> {
  if (!force && cached && Date.now() - cached.at < 60_000) return cached.data;
  try {
    const res = await fetch(`${BASE_URL}/api/app-config/`);
    if (!res.ok) return cached?.data ?? null;
    const data = await res.json();
    cached = { at: Date.now(), data };
    return data;
  } catch {
    return cached?.data ?? null;
  }
}

/** Result time (picking closes) as { h, m }; falls back to 17:00 when the server is older or unreachable. */
export function pickCloseTime(c: AppConfig | null | undefined) {
  const t = c?.rules?.pick_close_time;
  if (t && /^\d{1,2}:\d{2}$/.test(t)) {
    const [h, m] = t.split(':').map(Number);
    return { h, m, hhmm: t };
  }
  const h = c?.rules?.pick_close_hour ?? 17;
  const m = c?.rules?.pick_close_minute ?? 0;
  return { h, m, hhmm: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` };
}

/** Installed (native) version. Use this for update checks, never the display name. */
export const appVersion = Application.nativeApplicationVersion || '0.0.0';

/** Version to SHOW users: the admin's name if set, else the installed version. */
export const displayVersion = (c: AppConfig | null | undefined) => (c?.app_version || '').trim() || appVersion;

/** Display version that follows the admin setting. Re-checked every time the screen comes into
 *  view (tabs like Settings stay mounted), using the cached config (at most 1 minute old). */
export function useAppVersion() {
  const [v, setV] = useState(() => displayVersion(cached?.data));
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getAppConfig().then((c) => { if (alive) setV(displayVersion(c)); });
      return () => { alive = false; };
    }, []),
  );
  return v;
}

/** true if `current` is lower than `min` (simple dotted-number compare). */
export function isOlderVersion(current: string, min: string) {
  if (!min) return false;
  const a = current.split('.').map((n) => parseInt(n, 10) || 0);
  const b = min.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) < (b[i] || 0);
  }
  return false;
}

export const hourLabel = (h: number) => {
  const d = new Date();
  d.setHours(h, 0, 0, 0);
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
};
export const timeLabel = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
};
