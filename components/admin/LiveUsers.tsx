// Admin › Live users: who has the app open right now, how many are signed in,
// and daily visitors over time (D3 chart). Refreshes itself every 30 seconds.
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { AdminApi } from './Sheet';
import { A, AdminCard, Badge, CardHeader, EmptyState, Initials, SectionLabel, Segmented, SkeletonList, StatTile } from './ui';
import VisitorsChart, { type VisitorPoint } from './VisitorsChart';

type Range = '7' | '30' | '90';
type ActiveUser = {
  id: number;
  username: string;
  name: string;
  email?: string | null;
  profile_pic?: string | null;
  last_seen: string;
  online_since?: string | null;
  opens_today: number;
  device?: string;
};
type LiveData = {
  generated_at: string;
  active_window_minutes: number;
  summary: {
    active_now: number;
    logged_in_users: number;
    logged_in_sessions: number;
    today_visitors: number;
    today_opens: number;
    yesterday_visitors: number;
    avg_visitors: number;
    peak: { date: string; visitors: number } | null;
    total_users: number;
  };
  series: VisitorPoint[];
  active_users: ActiveUser[];
};

const REFRESH_MS = 30_000;
const LIST_PREVIEW = 15;

const fmt = (n: any) => Number(n || 0).toLocaleString('en-IN');
const ago = (iso: string, now: number) => {
  const sec = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (sec < 45) return 'just now';
  const min = Math.round(sec / 60);
  return min <= 1 ? '1 min ago' : `${min} min ago`;
};
const since = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '';
const dayLabel = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

function LiveDot() {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1400, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <View style={s.dotWrap}>
      <Animated.View
        style={[
          s.dotPulse,
          {
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.4] }) }],
          },
        ]}
      />
      <View style={s.dot} />
    </View>
  );
}

export default function LiveUsers({ api, onOpenUser }: { api: AdminApi; onOpenUser?: (id: number) => void }) {
  const [range, setRange] = useState<Range>('30');
  const [data, setData] = useState<LiveData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [now, setNow] = useState(Date.now());

  const load = useCallback(async () => {
    try {
      const r = await api(`/api/admin/live-users/?days=${range}`);
      if (r.ok) {
        setData(r.data);
        setError(false);
      } else setError(true);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      setNow(Date.now());
    }
  }, [api, range]);

  // initial + range change
  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  // auto refresh while the console is on screen
  useEffect(() => {
    let t: ReturnType<typeof setInterval> | null = setInterval(load, REFRESH_MS);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        load();
        if (!t) t = setInterval(load, REFRESH_MS);
      } else if (t) {
        clearInterval(t);
        t = null;
      }
    });
    return () => {
      if (t) clearInterval(t);
      sub.remove();
    };
  }, [load]);

  // keep "x min ago" labels fresh between fetches
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  if (loading && !data) return <SkeletonList rows={5} />;
  if (!data) {
    return (
      <AdminCard>
        <EmptyState icon="cloud-offline-outline" tone="danger" title="Couldn’t load live users" text="Check the connection and pull to refresh." />
      </AdminCard>
    );
  }

  const sm = data.summary;
  const users = data.active_users || [];
  const shown = showAll ? users : users.slice(0, LIST_PREVIEW);
  const diff = sm.today_visitors - sm.yesterday_visitors;

  return (
    <>
      {/* live status strip */}
      <View style={s.liveStrip}>
        <LiveDot />
        <Text style={s.liveText}>Live · updates every 30s</Text>
        <View style={{ flex: 1 }} />
        <Text style={s.updated}>
          {error ? 'Offline, showing last data · ' : ''}
          {new Date(data.generated_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
        </Text>
        <Pressable onPress={load} hitSlop={10} style={{ marginLeft: 8 }}>
          <Ionicons name="refresh" size={16} color={A.indigo} />
        </Pressable>
      </View>

      <View style={s.grid}>
        <StatTile
          style={s.cell}
          label="Active now"
          value={fmt(sm.active_now)}
          icon="radio"
          colors={['#2DCE89', '#2DCECC']}
          foot={`App open, last ${data.active_window_minutes} min`}
        />
        <StatTile
          style={s.cell}
          label="Logged in"
          value={fmt(sm.logged_in_users)}
          icon="key"
          colors={['#5E72E4', '#825EE4']}
          foot={`${fmt(sm.logged_in_sessions)} device session${sm.logged_in_sessions === 1 ? '' : 's'}`}
        />
        <StatTile
          style={s.cell}
          label="Visitors today"
          value={fmt(sm.today_visitors)}
          icon="people"
          colors={['#11CDEF', '#1171EF']}
          foot={diff === 0 ? 'Same as yesterday' : `${diff > 0 ? '+' : '−'}${fmt(Math.abs(diff))} vs yesterday`}
        />
        <StatTile
          style={s.cell}
          label="App opens today"
          value={fmt(sm.today_opens)}
          icon="phone-portrait"
          colors={['#FB6340', '#FBB140']}
          foot={`of ${fmt(sm.total_users)} users`}
        />
      </View>

      <AdminCard>
        <CardHeader icon="analytics-outline" title="Daily visitors" subtitle="Unique users who opened the app each day" />
        <Segmented<Range>
          value={range}
          onChange={(r) => setRange(r)}
          options={[
            { key: '7', label: '7 days' },
            { key: '30', label: '30 days' },
            { key: '90', label: '90 days' },
          ]}
        />
        <View style={{ height: 12 }} />
        <VisitorsChart data={data.series || []} />
        <View style={s.chartFoot}>
          <View style={s.footItem}>
            <Text style={s.footLabel}>Average / day</Text>
            <Text style={s.footValue}>{fmt(sm.avg_visitors)}</Text>
          </View>
          <View style={s.footDivider} />
          <View style={s.footItem}>
            <Text style={s.footLabel}>Busiest day</Text>
            <Text style={s.footValue}>{sm.peak ? `${fmt(sm.peak.visitors)} · ${dayLabel(sm.peak.date)}` : '—'}</Text>
          </View>
        </View>
      </AdminCard>

      <SectionLabel title={`Active right now (${fmt(sm.active_now)})`} />
      <AdminCard padded={false}>
        {users.length === 0 ? (
          <EmptyState icon="moon-outline" title="Nobody is using the app right now" text={`Users show up here while the app is open on their phone (seen in the last ${data.active_window_minutes} min).`} />
        ) : (
          <>
            {shown.map((u, i) => (
              <Pressable
                key={u.id}
                onPress={onOpenUser ? () => onOpenUser(u.id) : undefined}
                style={({ pressed }) => [s.row, i < shown.length - 1 && s.rowDivider, pressed && { backgroundColor: A.soft }]}>
                <View>
                  {u.profile_pic ? (
                    <Image source={{ uri: u.profile_pic }} style={s.avatar} />
                  ) : (
                    <Initials name={u.name} size={40} />
                  )}
                  <View style={s.onlineBadge} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.name} numberOfLines={1}>{u.name}</Text>
                  <Text style={s.meta} numberOfLines={1}>
                    @{u.username}
                    {u.device ? ` · ${u.device}` : ''}
                  </Text>
                  {u.online_since ? (
                    <Text style={s.meta} numberOfLines={1}>First open today {since(u.online_since)}</Text>
                  ) : null}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={s.seen}>{ago(u.last_seen, now)}</Text>
                  {u.opens_today > 0 ? <Badge label={`${u.opens_today}× today`} tone="info" /> : null}
                </View>
              </Pressable>
            ))}
            {users.length > LIST_PREVIEW ? (
              <Pressable onPress={() => setShowAll((v) => !v)} style={s.more}>
                <Text style={s.moreText}>{showAll ? 'Show less' : `Show all ${users.length}`}</Text>
              </Pressable>
            ) : null}
          </>
        )}
      </AdminCard>

      <Text style={s.note}>
        Active now: app open on screen within the last {data.active_window_minutes} min. Logged in: signed in on a
        device and not logged out (sessions last 15 days). Visitor: opened the app at least once that day. Admin accounts
        are not counted.
      </Text>
    </>
  );
}

const s = StyleSheet.create({
  liveStrip: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, paddingHorizontal: 2 },
  liveText: { color: A.greenDark, fontWeight: '800', fontSize: 12.5, marginLeft: 8 },
  updated: { color: A.muted, fontSize: 11.5 },
  dotWrap: { width: 10, height: 10, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: A.green },
  dotPulse: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: A.green },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 12 },
  cell: { flexBasis: '47%', flexGrow: 1 },

  chartFoot: { flexDirection: 'row', marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: A.divider },
  footItem: { flex: 1, alignItems: 'center' },
  footDivider: { width: 1, backgroundColor: A.divider },
  footLabel: { color: A.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  footValue: { color: A.title, fontSize: 15, fontWeight: '800', marginTop: 2 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: A.soft },
  onlineBadge: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: A.green,
    borderWidth: 2,
    borderColor: A.card,
  },
  name: { color: A.title, fontWeight: '800', fontSize: 14 },
  meta: { color: A.muted, fontSize: 12, marginTop: 1 },
  seen: { color: A.greenDark, fontSize: 11.5, fontWeight: '700' },
  more: { paddingVertical: 12, alignItems: 'center', borderTopWidth: 1, borderTopColor: A.divider },
  moreText: { color: A.indigo, fontWeight: '800', fontSize: 13 },
  note: { color: A.muted, fontSize: 11.5, lineHeight: 16, marginTop: 10, paddingHorizontal: 4 },
});
