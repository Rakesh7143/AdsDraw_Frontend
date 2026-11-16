// User preference: 12-hour or 24-hour clock. Saved on the device; every screen
// using useTimeFormat() updates instantly when it changes.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

export type TimeFormat = '12h' | '24h';
const KEY = 'pref_time_format';

let current: TimeFormat = '12h';
let loaded = false;
const listeners = new Set<(f: TimeFormat) => void>();

async function load() {
  if (loaded) return current;
  loaded = true;
  try {
    const v = await AsyncStorage.getItem(KEY);
    if (v === '12h' || v === '24h') current = v;
  } catch {}
  listeners.forEach((l) => l(current));
  return current;
}

/** Current choice, for plain helper functions (components should use useTimeFormat). */
export const getTimeFormatNow = () => current;

export async function setTimeFormat(f: TimeFormat) {
  current = f;
  loaded = true;
  listeners.forEach((l) => l(f));
  try {
    await AsyncStorage.setItem(KEY, f);
  } catch {}
}

/** Format a Date or "HH:MM" string in the given clock style. */
export function formatClock(value: Date | string, f: TimeFormat, withSeconds = false) {
  let d: Date;
  if (typeof value === 'string') {
    const [h, m] = value.split(':').map(Number);
    d = new Date();
    d.setHours(h || 0, m || 0, 0, 0);
  } else d = value;
  const H = d.getHours(), M = String(d.getMinutes()).padStart(2, '0'), S = String(d.getSeconds()).padStart(2, '0');
  if (f === '24h') return `${String(H).padStart(2, '0')}:${M}${withSeconds ? `:${S}` : ''}`;
  const h12 = H % 12 === 0 ? 12 : H % 12;
  return `${h12}:${M}${withSeconds ? `:${S}` : ''} ${H < 12 ? 'AM' : 'PM'}`;
}

/** "15 Nov, 11:15 PM" / "15 Nov, 23:15" (add year with { year: true }). */
export function formatDateTime(value: Date | string, f: TimeFormat, opts: { year?: boolean; weekday?: boolean } = {}) {
  const d = typeof value === 'string' ? new Date(value) : value;
  if (isNaN(d.getTime())) return String(value);
  const date = d.toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', ...(opts.year ? { year: 'numeric' } : {}), ...(opts.weekday ? { weekday: 'short' } : {}),
  });
  return `${date}, ${formatClock(d, f)}`;
}

/** Hour (0–23) as a clock label, e.g. 17 -> "5:00 PM" / "17:00". */
export const formatHour = (h: number, f: TimeFormat) => formatClock(`${h}:00`, f);

export function useTimeFormat() {
  const [format, setFormat] = useState<TimeFormat>(current);
  useEffect(() => {
    listeners.add(setFormat);
    load().then(setFormat);
    return () => {
      listeners.delete(setFormat);
    };
  }, []);
  return {
    format,
    setFormat: setTimeFormat,
    toggle: () => setTimeFormat(format === '12h' ? '24h' : '12h'),
    clock: (v: Date | string, withSeconds = false) => formatClock(v, format, withSeconds),
    hour: (h: number) => formatHour(h, format),
    dateTime: (v: Date | string, opts?: { year?: boolean; weekday?: boolean }) => formatDateTime(v, format, opts),
  };
}
