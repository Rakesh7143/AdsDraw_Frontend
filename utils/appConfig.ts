// Public app configuration (maintenance, min version, support, fair-play rules).
import * as Application from 'expo-application';

import { BASE_URL } from '@/constants/config';

export type AppConfig = {
  maintenance: { enabled: boolean; message: string };
  min_app_version: string;
  broadcast: string;
  support: { email: string; hours: string; payout_sla_hours: number };
  company: { name: string; address: string; gstin: string };
  rules: {
    pick_close_hour: number;
    number_range: [number, number];
    auto_draw: boolean;
    auto_draw_time: string;
    winner_share_percent: number;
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

export const appVersion = Application.nativeApplicationVersion || '0.0.0';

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
