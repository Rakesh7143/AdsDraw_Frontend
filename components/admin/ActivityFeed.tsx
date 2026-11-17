// Activity timeline (platform-wide or for one user) with type / period filters and paging.
// Also exports the shared pieces (type catalogue, <Timeline/>) used by the per-user activity view.
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { IconShape, IconTone } from '@/constants/brand';
import { AdminApi } from './Sheet';
import { A, AdminCard, EmptyState, inr } from './ui';
import { formatDateTime, TimeFormat, useTimeFormat } from '@/utils/timeFormat';

export const ACTIVITY_TYPES: { key: string; label: string; icon: string }[] = [
  { key: '', label: 'All', icon: 'apps' },
  { key: 'pick', label: 'Picks', icon: 'locate' },
  { key: 'ad', label: 'Ads', icon: 'play-circle' },
  { key: 'game', label: 'Games', icon: 'game-controller' },
  { key: 'win', label: 'Wins', icon: 'trophy' },
  { key: 'spin', label: 'Spins', icon: 'aperture' },
  { key: 'login', label: 'Sign-ins', icon: 'log-in' },
  { key: 'visit', label: 'App opens', icon: 'phone-portrait' },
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

export const when = (iso: string, f: TimeFormat) => {
  const d = new Date(iso);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return formatDateTime(d, f);
};
export const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(); y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
};

/** Type filter chips; shows counts on each chip when `counts` is given. */
export function TypeChips({ value, onChange, counts, hide = [] }: {
  value: string; onChange: (k: string) => void; counts?: Record<string, number> | null; hide?: string[];
}) {
  const total = counts ? Object.entries(counts).filter(([k]) => !hide.includes(k)).reduce((a, [, n]) => a + n, 0) : undefined;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {ACTIVITY_TYPES.filter((t) => !hide.includes(t.key)).map((t) => {
        const on = value === t.key;
        const n = counts ? (t.key ? counts[t.key] ?? 0 : total) : undefined;
        if (counts && t.key && !n && !on) return null; // hide empty kinds once counts are known
        return (
          <Pressable key={t.key || 'all'} onPress={() => onChange(t.key)} style={[styles.chip, on && styles.chipOn]}>
            <Ionicons name={t.icon as any} size={13} color={on ? '#FFFFFF' : A.muted} />
            <Text style={[styles.chipText, on && { color: '#FFFFFF' }]}>{t.label}</Text>
            {n !== undefined ? (
              <View style={[styles.chipCount, on && { backgroundColor: 'rgba(255,255,255,0.22)' }]}>
                <Text style={[styles.chipCountText, on && { color: '#FFFFFF' }]}>{n > 999 ? '999+' : n}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export default function ActivityFeed({ api, userId, limit = 40, showUser = true, onOpenUser }: {
  api: AdminApi;
  userId?: number | null;
  limit?: number;
  showUser?: boolean;
  onOpenUser?: (id: number) => void;
}) {
  const [type, setType] = useState('');
  const [period, setPeriod] = useState(userId ? '' : '7');
  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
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
      setCounts(r.data.type_counts || null); // per-kind totals for the period (independent of the type filter)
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

      <TypeChips value={type} onChange={setType} counts={counts} hide={userId ? ['joined'] : []} />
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
        <Timeline items={items} showUser={showUser} onOpenUser={onOpenUser} hasMore={!!next} loadingMore={more} onLoadMore={loadMore} />
      )}
    </View>
  );
}

/** Day-grouped, rail-style event list with an optional "Load more" footer. */
export function Timeline({ items, showUser = true, onOpenUser, hasMore, loadingMore, onLoadMore }: {
  items: any[];
  showUser?: boolean;
  onOpenUser?: (id: number) => void;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
}) {
  const tf = useTimeFormat();
  const days = items.map((e) => dayLabel(e.at));
  const perDay: Record<string, number> = {};
  days.forEach((d) => { perDay[d] = (perDay[d] || 0) + 1; });
  const lastLoadedDay = days[days.length - 1];

  return (
    <AdminCard padded={false}>
      {items.map((e, i) => {
        const day = days[i];
        const header = i === 0 || days[i - 1] !== day;
        const nextSameDay = i < items.length - 1 && days[i + 1] === day;
        const tone = (IconShape[e.tone as IconTone] ? e.tone : 'default') as IconTone;
        const n = perDay[day];
        return (
          <View key={`${e.type}-${e.at}-${i}`}>
            {header ? (
              <View style={styles.dayRow}>
                <Text style={styles.day}>{day}</Text>
                <Text style={styles.dayCount}>{n}{hasMore && day === lastLoadedDay ? '+' : ''} {n === 1 ? 'event' : 'events'}</Text>
              </View>
            ) : null}
            <Pressable
              disabled={!onOpenUser || !showUser}
              onPress={() => onOpenUser?.(e.user.id)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: A.soft }]}
            >
              <View style={styles.rail}>
                <View style={[styles.dot, { backgroundColor: IconShape[tone].bg }]}>
                  <Ionicons name={e.icon as any} size={15} color={IconShape[tone].fg} />
                </View>
                {nextSameDay ? <View style={styles.line} /> : null}
              </View>
              <View style={{ flex: 1, paddingBottom: 12 }}>
                <Text style={styles.title} numberOfLines={1}>
                  {showUser ? <Text style={styles.who}>{e.user.username} </Text> : null}
                  {showUser ? e.title.charAt(0).toLowerCase() + e.title.slice(1) : e.title}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>{[e.detail, when(e.at, tf.format)].filter(Boolean).join(' · ')}</Text>
              </View>
              {e.amount !== null && e.amount !== undefined ? (
                <Text style={[styles.amount, (e.type === 'win' || e.tone === 'success') && { color: A.greenDark }]}>{inr(e.amount)}</Text>
              ) : e.coins ? (
                <View style={styles.coins}>
                  <Ionicons name="ellipse" size={8} color={A.gold} />
                  <Text style={styles.coinsText}>+{e.coins}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        );
      })}
      {hasMore ? (
        <Pressable onPress={onLoadMore} style={styles.more} disabled={loadingMore}>
          {loadingMore ? <ActivityIndicator color={A.indigo} /> : <Text style={styles.moreText}>Load more</Text>}
        </Pressable>
      ) : null}
    </AdminCard>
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
  chipCount: { minWidth: 18, paddingHorizontal: 5, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: A.soft },
  chipCountText: { color: A.text, fontSize: 10.5, fontWeight: '800' },
  periods: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 12, padding: 4, marginVertical: 10, borderWidth: 1, borderColor: A.border },
  period: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 9 },
  periodOn: { backgroundColor: 'rgba(94,114,228,0.1)' },
  periodText: { color: A.muted, fontWeight: '800', fontSize: 12.5 },
  dayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  day: { color: A.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  dayCount: { color: A.muted, fontSize: 11, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 14, paddingTop: 4 },
  rail: { alignItems: 'center', width: 32 },
  dot: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1, width: 2, backgroundColor: A.divider, marginTop: 2, minHeight: 14 },
  title: { color: A.title, fontSize: 14, fontWeight: '600', marginTop: 6 },
  who: { fontWeight: '900' },
  meta: { color: A.muted, fontSize: 12, marginTop: 1 },
  amount: { color: A.title, fontWeight: '900', fontSize: 14, marginTop: 6 },
  coins: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 7, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, backgroundColor: 'rgba(255,214,0,0.16)' },
  coinsText: { color: '#B7791F', fontSize: 12, fontWeight: '900' },
  more: { alignItems: 'center', paddingVertical: 14, borderTopWidth: 1, borderTopColor: A.divider },
  moreText: { color: A.indigo, fontWeight: '800' },
});
