// Activity timeline (platform-wide or for one user) with type / period filters and paging.
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { IconShape, IconTone } from '@/constants/brand';
import { AdminApi } from './Sheet';
import { A, AdminCard, EmptyState, inr } from './ui';
import { formatDateTime, TimeFormat, useTimeFormat } from '@/utils/timeFormat';

const TYPES: { key: string; label: string; icon: string }[] = [
  { key: '', label: 'All', icon: 'apps' },
  { key: 'pick', label: 'Picks', icon: 'locate' },
  { key: 'win', label: 'Wins', icon: 'trophy' },
  { key: 'ad', label: 'Ads', icon: 'play-circle' },
  { key: 'spin', label: 'Spins', icon: 'aperture' },
  { key: 'payout', label: 'Payouts', icon: 'card' },
  { key: 'referral', label: 'Referrals', icon: 'people' },
  { key: 'joined', label: 'Sign-ups', icon: 'person-add' },
];
const PERIODS = [
  { key: '1', label: 'Today' },
  { key: '7', label: '7 days' },
  { key: '30', label: '30 days' },
  { key: '', label: 'All time' },
];

const when = (iso: string, f: TimeFormat) => {
  const d = new Date(iso);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return formatDateTime(d, f);
};
const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(); y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
};

export default function ActivityFeed({ api, userId, limit = 40, showUser = true, onOpenUser }: {
  api: AdminApi;
  userId?: number | null;
  limit?: number;
  showUser?: boolean;
  onOpenUser?: (id: number) => void;
}) {
  const [type, setType] = useState('');
  const tf = useTimeFormat();
  const [period, setPeriod] = useState(userId ? '' : '7');
  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');

  const query = useCallback(
    (before?: string) =>
      `/api/admin/activity/?limit=${limit}${userId ? `&user_id=${userId}` : ''}${type ? `&type=${type}` : ''}${period ? `&days=${period}` : ''}${before ? `&before=${encodeURIComponent(before)}` : ''}`,
    [limit, userId, type, period]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const r = await api(query());
    if (r.ok) {
      setItems(r.data.items || []);
      setNext(r.data.next_before || null);
      setSummary(r.data.summary || null);
    } else setError(r.data?.error || 'Could not load activity');
    setLoading(false);
  }, [api, query]);

  useEffect(() => {
    load();
  }, [load]);

  const loadMore = async () => {
    if (!next) return;
    setMore(true);
    const r = await api(query(next));
    if (r.ok) {
      setItems((list) => [...list, ...(r.data.items || [])]);
      setNext(r.data.next_before || null);
    }
    setMore(false);
  };

  let lastDay = '';

  return (
    <View>
      {summary ? (
        <View style={styles.summary}>
          <Sum label="Picks" value={summary.picks} />
          <Sum label="Wins" value={summary.wins} />
          <Sum label="Ads" value={summary.ads} sub={`${summary.ads_today} today`} />
          <Sum label="Active" value={summary.active_days_30} sub="days / 30" />
        </View>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {TYPES.map((t) => {
          const on = type === t.key;
          return (
            <Pressable key={t.key || 'all'} onPress={() => setType(t.key)} style={[styles.chip, on && styles.chipOn]}>
              <Ionicons name={t.icon as any} size={13} color={on ? '#FFFFFF' : A.muted} />
              <Text style={[styles.chipText, on && { color: '#FFFFFF' }]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={styles.periods}>
        {PERIODS.map((p) => (
          <Pressable key={p.key || 'all'} onPress={() => setPeriod(p.key)} style={[styles.period, period === p.key && styles.periodOn]}>
            <Text style={[styles.periodText, period === p.key && { color: A.indigo }]}>{p.label}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <AdminCard><View style={{ paddingVertical: 30 }}><ActivityIndicator color={A.indigo} /></View></AdminCard>
      ) : error ? (
        <AdminCard><EmptyState icon="cloud-offline-outline" title="Couldn’t load activity" text={error} tone="danger" /></AdminCard>
      ) : items.length === 0 ? (
        <AdminCard><EmptyState icon="pulse-outline" title="No activity" text="Nothing matches these filters." /></AdminCard>
      ) : (
        <AdminCard padded={false}>
          {items.map((e, i) => {
            const day = dayLabel(e.at);
            const header = day !== lastDay;
            lastDay = day;
            const tone = (IconShape[e.tone as IconTone] ? e.tone : 'default') as IconTone;
            return (
              <View key={`${e.type}-${e.at}-${i}`}>
                {header ? <Text style={styles.day}>{day}</Text> : null}
                <Pressable
                  disabled={!onOpenUser || !showUser}
                  onPress={() => onOpenUser?.(e.user.id)}
                  style={({ pressed }) => [styles.row, pressed && { backgroundColor: A.soft }]}
                >
                  <View style={styles.rail}>
                    <View style={[styles.dot, { backgroundColor: IconShape[tone].bg }]}>
                      <Ionicons name={e.icon as any} size={15} color={IconShape[tone].fg} />
                    </View>
                    {i < items.length - 1 ? <View style={styles.line} /> : null}
                  </View>
                  <View style={{ flex: 1, paddingBottom: 12 }}>
                    <Text style={styles.title} numberOfLines={1}>
                      {showUser ? <Text style={styles.who}>{e.user.username} </Text> : null}
                      {e.title.charAt(0).toLowerCase() + e.title.slice(1)}
                    </Text>
                    <Text style={styles.meta} numberOfLines={1}>{[e.detail, when(e.at, tf.format)].filter(Boolean).join(' · ')}</Text>
                  </View>
                  {e.amount !== null && e.amount !== undefined ? (
                    <Text style={[styles.amount, e.type === 'win' && { color: A.greenDark }]}>{inr(e.amount)}</Text>
                  ) : null}
                </Pressable>
              </View>
            );
          })}
          {next ? (
            <Pressable onPress={loadMore} style={styles.more}>
              {more ? <ActivityIndicator color={A.indigo} /> : <Text style={styles.moreText}>Load more</Text>}
            </Pressable>
          ) : null}
        </AdminCard>
      )}
    </View>
  );
}

function Sum({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <View style={styles.sum}>
      <Text style={styles.sumValue}>{value ?? 0}</Text>
      <Text style={styles.sumLabel}>{label}</Text>
      {sub ? <Text style={styles.sumSub}>{sub}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 16, paddingVertical: 12, marginBottom: 10, shadowColor: '#32325D', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  sum: { flex: 1, alignItems: 'center' },
  sumValue: { color: A.title, fontSize: 18, fontWeight: '900' },
  sumLabel: { color: A.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  sumSub: { color: A.muted, fontSize: 10.5 },
  chips: { gap: 8, paddingVertical: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: A.border },
  chipOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  chipText: { color: A.text, fontSize: 12.5, fontWeight: '700' },
  periods: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 12, padding: 4, marginVertical: 10, borderWidth: 1, borderColor: A.border },
  period: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 9 },
  periodOn: { backgroundColor: 'rgba(94,114,228,0.1)' },
  periodText: { color: A.muted, fontWeight: '800', fontSize: 12.5 },
  day: { color: A.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 14, paddingTop: 4 },
  rail: { alignItems: 'center', width: 32 },
  dot: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1, width: 2, backgroundColor: A.divider, marginTop: 2, minHeight: 14 },
  title: { color: A.title, fontSize: 14, fontWeight: '600', marginTop: 6 },
  who: { fontWeight: '900' },
  meta: { color: A.muted, fontSize: 12, marginTop: 1 },
  amount: { color: A.title, fontWeight: '900', fontSize: 14, marginTop: 6 },
  more: { alignItems: 'center', paddingVertical: 14, borderTopWidth: 1, borderTopColor: A.divider },
  moreText: { color: A.indigo, fontWeight: '800' },
});
