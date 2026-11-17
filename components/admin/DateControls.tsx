// Shared admin date controls: YYYY-MM-DD helpers, quick-range presets and a day stepper
// with an optional native calendar (used by Picks export and Mini games play view).
import { Feather, Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { A } from './ui';

// Loaded lazily so an app build without the native date picker still works (steppers only).
let DTP: any;
export function datePicker() {
  if (DTP === undefined) {
    try {
      DTP = require('@react-native-community/datetimepicker').default;
    } catch {
      DTP = null;
    }
  }
  return DTP;
}

export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const shift = (s: string, by: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + by);
  return ymd(d);
};
export const todayYmd = () => ymd(new Date());
export const pretty = (s: string) => parse(s).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000) + 1;

export type Preset = { key: string; label: string; range: () => [string, string] };
export const PRESETS: Preset[] = [
  { key: 'today', label: 'Today', range: () => [todayYmd(), todayYmd()] },
  { key: 'yesterday', label: 'Yesterday', range: () => [shift(todayYmd(), -1), shift(todayYmd(), -1)] },
  { key: '7', label: 'Last 7 days', range: () => [shift(todayYmd(), -6), todayYmd()] },
  { key: '30', label: 'Last 30 days', range: () => [shift(todayYmd(), -29), todayYmd()] },
  {
    key: 'month', label: 'This month', range: () => {
      const n = new Date();
      return [ymd(new Date(n.getFullYear(), n.getMonth(), 1)), ymd(n)];
    },
  },
  {
    key: 'lastmonth', label: 'Last month', range: () => {
      const n = new Date();
      return [ymd(new Date(n.getFullYear(), n.getMonth() - 1, 1)), ymd(new Date(n.getFullYear(), n.getMonth(), 0))];
    },
  },
];

/** The native calendar, shown while `open`. Closes itself on pick / dismiss (Android) or stays inline (iOS). */
export function CalendarPopup({ open, value, min, max, onPick, onClose }: {
  open: boolean; value: string; min?: string; max?: string; onPick: (v: string) => void; onClose: () => void;
}) {
  const Picker = datePicker();
  if (!open || !Picker) return null;
  return (
    <Picker
      value={parse(value)}
      mode="date"
      display={Platform.OS === 'ios' ? 'inline' : 'calendar'}
      maximumDate={max ? parse(max) : undefined}
      minimumDate={min ? parse(min) : undefined}
      onChange={(e: any, d?: Date) => {
        if (Platform.OS !== 'ios' || e?.type === 'dismissed') onClose();
        if (d && e?.type !== 'dismissed') onPick(ymd(d));
      }}
    />
  );
}

/** Labelled day stepper: ‹ [calendar date] › */
export function DateField({ label, value, min, max, onChange }: { label: string; value: string; min?: string; max: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const canBack = !min || value > min, canFwd = value < max;
  return (
    <View style={s.field}>
      <Text style={s.fieldLabel}>{label}</Text>
      <View style={s.fieldRow}>
        <Pressable onPress={() => canBack && onChange(shift(value, -1))} style={[s.step, !canBack && { opacity: 0.3 }]} hitSlop={6} accessibilityLabel={`${label}: previous day`}>
          <Feather name="chevron-left" size={18} color={A.title} />
        </Pressable>
        <Pressable onPress={() => datePicker() && setOpen(true)} style={s.dateBox} accessibilityLabel={`${label}: pick a date`}>
          <Ionicons name="calendar-outline" size={16} color={A.indigo} />
          <Text style={s.dateText}>{pretty(value)}</Text>
        </Pressable>
        <Pressable onPress={() => canFwd && onChange(shift(value, 1))} style={[s.step, !canFwd && { opacity: 0.3 }]} hitSlop={6} accessibilityLabel={`${label}: next day`}>
          <Feather name="chevron-right" size={18} color={A.title} />
        </Pressable>
      </View>
      <CalendarPopup open={open} value={value} min={min} max={max} onPick={onChange} onClose={() => setOpen(false)} />
    </View>
  );
}

const s = StyleSheet.create({
  field: { marginTop: 10 },
  fieldLabel: { color: A.text, fontSize: 12.5, fontWeight: '700', marginBottom: 6 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  step: { width: 40, height: 44, borderRadius: 12, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border, alignItems: 'center', justifyContent: 'center' },
  dateBox: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: A.border, backgroundColor: A.card, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  dateText: { color: A.title, fontSize: 14, fontWeight: '800' },
});
