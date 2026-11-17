// Admin › Activity › one user: profile header, date-range filter (presets or custom from/to),
// KPIs for the range, a tappable daily-activity chart, type chips and the full timeline.
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TypeChips, Timeline } from './ActivityFeed';
import { DateField, parse, pretty, PRESETS, shift, todayYmd, ymd } from './DateControls';
import Sheet, { AdminApi, CloseChip } from './Sheet';
import { A, AdminCard, Btn, EmptyState, inr, SectionLabel } from './ui';

// ── date ranges (shared with the users directory) ─────────
export type RangeKey = 'today' | 'yesterday' | '7' | '30' | 'month' | 'lastmonth' | 'all' | 'custom';
export type Range = { key: RangeKey; from?: string; to?: string };

export const RANGE_CHIPS: { key: RangeKey; label: string }[] = [
  ...PRESETS.map((p) => ({ key: p.key as RangeKey, label: p.label })),
  { key: 'all', label: 'All time' },
  { key: 'custom', label: 'Custom' },
];

export function rangeFor(key: RangeKey, prev?: Range): Range {
  if (key === 'all') return { key };
  if (key === 'custom') return { key, from: prev?.from ?? shift(todayYmd(), -6), to: prev?.to ?? todayYmd() };
  const [from, to] = PRESETS.find((p) => p.key === key)!.range();
  return { key, from, to };
}

export const rangeQuery = (r: Range) => `${r.from ? `&from=${r.from}` : ''}${r.to ? `&to=${r.to}` : ''}`;

export const rangeText = (r: Range) => {
  if (!r.from) return 'All time';
  const short = (s: string) => parse(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return r.from === r.to ? pretty(r.from) : `${short(r.from)} – ${short(r.to!)}`;
};

export const timeAgo = (iso?: string | null) => {
  if (!iso) return 'never';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const hm = (sec: number) => {
  if (!sec) return '0m';
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
};
const num = (n: any) => Number(n || 0).toLocaleString('en-IN');

// ── component ─────────────────────────────────────────────
export default function UserActivitySheet({ visible, userId, initialRange, api, onClose, onOpenProfile }: {
  visible: boolean;
  userId: number | null;
  initialRange?: Range;
  api: AdminApi;
  onClose: () => void;
  onOpenProfile?: (id: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const [range, setRange] = useState<Range>(initialRange ?? rangeFor('30'));
  const [type, setType] = useState('');
  const [data, setData] = useState<any>(null); // first-page payload: user, range_summary, series, type_counts
  const [items, setItems] = useState<any[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const reqId = useRef(0);

  // fresh state each time the sheet opens for a user
  useEffect(() => {
    if (visible) {
      setRange(initialRange ?? rangeFor('30'));
      setType('');
    } else {
      setData(null);
      setItems([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, userId]);

  const base = useMemo(
    () => (userId ? `/api/admin/activity/?user_id=${userId}&limit=40${type ? `&type=${type}` : ''}${rangeQuery(range)}` : null),
    [userId, type, range]
  );

  const load = useCallback(async () => {
    if (!visible || !base) return;
    const id = ++reqId.current;
    setLoading(true);
    setError('');
    try {
      const r = await api(`${base}&detail=1`);
      if (id !== reqId.current) return;
      if (r.ok) {
        setItems(r.data.items || []);
        setNext(r.data.next_before || null);
        setData(r.data); // KPIs, series and type counts cover the whole range (the server ignores `type` for them)
      } else setError(r.data?.error || 'Could not load activity');
    } catch {
      if (id === reqId.current) setError('Check your connection and try again.');
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [api, base, visible]);

  useEffect(() => {
    load();
  }, [load]);

  const loadMore = async () => {
    if (!next || !base) return;
    setMore(true);
    const r = await api(`${base}&before=${encodeURIComponent(next)}`);
    if (r.ok) {
      setItems((l) => [...l, ...(r.data.items || [])]);
      setNext(r.data.next_before || null);
    }
    setMore(false);
  };

  const pickRange = (key: RangeKey) => setRange((prev) => rangeFor(key, prev));
  const setCustom = (from: string, to: string) => setRange({ key: 'custom', from, to: to < from ? from : to });

  const user = data?.user;
  const sum = data?.range_summary;
  const name = user?.name || user?.username || '';

  const share = () => {
    if (!user || !sum) return;
    const lines = [
      `Activity report · ${user.name} (@${user.username})`,
      `Period: ${rangeText(range)}`,
      '',
      `Picks: ${sum.picks}`,
      `Ads watched: ${sum.ads}`,
      `Games played: ${sum.games} (${hm(sum.game_seconds)})`,
      `Coins earned: ${num(sum.coins)}`,
      `Wins: ${sum.wins} (${inr(sum.won_amount)})`,
      `Active days: ${sum.active_days} · app opens: ${sum.app_opens}`,
      `Sign-ins: ${sum.logins}`,
      `Withdrawn: ${inr(sum.withdrawn)}`,
      `Last seen: ${user.online ? 'online now' : timeAgo(user.last_seen)}`,
    ];
    Share.share({ message: lines.join('\n') }).catch(() => {});
  };

  const header = (
    <LinearGradient
      colors={user?.is_active === false ? ['#8898AA', '#525F7F'] : ['#172B4D', '#3A4FB8', '#5E72E4']}
      start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}
    >
      <View style={[s.circle, { width: 220, height: 220, right: -70, top: -90 }]} />
      <View style={[s.circle, { width: 120, height: 120, left: -40, bottom: -60 }]} />
      <View style={s.heroBar}>
        <View style={s.handle} />
        <CloseChip light onPress={onClose} />
      </View>
      <View style={s.heroBody}>
        <View>
          {user?.profile_pic ? (
            <Image source={{ uri: user.profile_pic }} style={s.avatar} />
          ) : (
            <View style={[s.avatar, s.initials]}>
              <Text style={s.initialsText}>{(name[0] || '?').toUpperCase()}</Text>
            </View>
          )}
          {user?.online ? <View style={s.onlineDot} /> : null}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.heroName} numberOfLines={1}>{user ? name : 'Loading…'}</Text>
          {user ? <Text style={s.heroSub} numberOfLines={1}>@{user.username}{user.device ? ` · ${user.device}` : ''}</Text> : null}
          {user ? (
            <View style={s.badges}>
              <HeroBadge label={user.online ? 'Online now' : `Seen ${timeAgo(user.last_seen)}`} dot={user.online ? '#2DCE89' : undefined} />
              {user.is_active ? null : <HeroBadge label="Blocked" dot="#F5365C" />}
              {user.is_staff ? <HeroBadge label="Staff" /> : null}
              <HeroBadge label={`Joined ${new Date(user.date_joined).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}`} />
            </View>
          ) : null}
        </View>
      </View>
      {user ? (
        <View style={s.heroActions}>
          {onOpenProfile ? (
            <Pressable onPress={() => onOpenProfile(user.id)} style={s.heroAction}>
              <Feather name="user" size={14} color="#FFFFFF" />
              <Text style={s.heroActionText}>Full profile</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={share} style={s.heroAction} disabled={!sum}>
            <Feather name="share-2" size={14} color="#FFFFFF" />
            <Text style={s.heroActionText}>Share report</Text>
          </Pressable>
        </View>
      ) : null}
    </LinearGradient>
  );

  return (
    <Sheet visible={visible} onClose={onClose} header={header} contentStyle={{ paddingBottom: insets.bottom + 30 }}>
      {/* date range */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.ranges}>
        {RANGE_CHIPS.map((c) => {
          const on = range.key === c.key;
          return (
            <Pressable key={c.key} onPress={() => pickRange(c.key)} style={[s.range, on && s.rangeOn]}>
              {c.key === 'custom' ? <Ionicons name="calendar" size={12} color={on ? '#FFFFFF' : A.indigo} /> : null}
              <Text style={[s.rangeText, on && { color: '#FFFFFF' }]}>{c.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {range.key === 'custom' ? (
        <AdminCard style={{ marginTop: 6, paddingTop: 6 }}>
          <DateField label="From" value={range.from!} max={todayYmd()} onChange={(v) => setCustom(v, range.to!)} />
          <DateField label="To" value={range.to!} min={range.from} max={todayYmd()} onChange={(v) => setCustom(range.from!, v)} />
        </AdminCard>
      ) : null}
      <View style={s.periodLine}>
        <Ionicons name="time-outline" size={13} color={A.muted} />
        <Text style={s.periodLineText}>{rangeText(range)}</Text>
        {loading && data ? <ActivityIndicator size="small" color={A.indigo} style={{ marginLeft: 6 }} /> : null}
      </View>

      {!data && loading ? (
        <View style={{ paddingVertical: 60 }}><ActivityIndicator color={A.indigo} size="large" /></View>
      ) : error && !data ? (
        <AdminCard>
          <EmptyState icon="cloud-offline-outline" title="Couldn’t load activity" text={error} tone="danger" />
          <Btn title="Try again" icon="refresh" variant="soft" onPress={load} />
        </AdminCard>
      ) : data ? (
        <>
          {/* KPIs */}
          {sum ? (
            <View style={s.kpis}>
              <Kpi icon="locate" tone={A.indigo} label="Picks" value={num(sum.picks)} />
              <Kpi icon="play-circle" tone={A.orange} label="Ads" value={num(sum.ads)} />
              <Kpi icon="game-controller" tone={A.cyan} label="Games" value={num(sum.games)}
                sub={`${hm(sum.game_seconds)}${sum.games_started > sum.games ? ` · ${sum.games_started - sum.games} unfinished` : ''}`} />
              <Kpi icon="ellipse" tone={A.gold} label="Coins" value={num(sum.coins)} />
              <Kpi icon="trophy" tone={A.green} label="Won" value={inr(sum.won_amount)} sub={`${sum.wins} win${sum.wins === 1 ? '' : 's'}`} />
              <Kpi icon="calendar" tone={A.purple} label="Active days" value={num(sum.active_days)} sub={`${sum.app_opens} opens`} />
              <Kpi icon="log-in" tone={A.indigo} label="Sign-ins" value={num(sum.logins)} />
              <Kpi icon="card" tone={A.red} label="Withdrawn" value={inr(sum.withdrawn)} />
              <Kpi icon="pulse" tone={A.title} label="Events" value={num(data.type_counts ? Object.entries(data.type_counts).filter(([k]) => k !== 'joined').reduce((a, [, n]) => a + (n as number), 0) : 0)} />
            </View>
          ) : null}

          {/* chart */}
          {data.series?.length ? (
            <ActivityChart series={data.series} onPick={(from, to) => setCustom(from, to)} />
          ) : null}

          <SectionLabel title="Timeline" right={type ? <Pressable onPress={() => setType('')}><Text style={s.clear}>Show all</Text></Pressable> : undefined} />
          <TypeChips value={type} onChange={setType} counts={data.type_counts} hide={['joined']} />
          <View style={{ height: 10 }} />
          {loading && !items.length ? (
            <AdminCard><View style={{ paddingVertical: 30 }}><ActivityIndicator color={A.indigo} /></View></AdminCard>
          ) : items.length === 0 ? (
            <AdminCard><EmptyState icon="pulse-outline" title="No activity" text={`Nothing ${type ? 'of this kind ' : ''}in ${rangeText(range).toLowerCase() === 'all time' ? 'their history' : 'this period'}.`} /></AdminCard>
          ) : (
            <Timeline items={items} showUser={false} hasMore={!!next} loadingMore={more} onLoadMore={loadMore} />
          )}
        </>
      ) : null}
    </Sheet>
  );
}

// ── pieces ────────────────────────────────────────────────
function HeroBadge({ label, dot }: { label: string; dot?: string }) {
  return (
    <View style={s.badge}>
      {dot ? <View style={[s.badgeDot, { backgroundColor: dot }]} /> : null}
      <Text style={s.badgeText}>{label}</Text>
    </View>
  );
}

function Kpi({ icon, tone, label, value, sub }: { icon: string; tone: string; label: string; value: string; sub?: string }) {
  return (
    <View style={s.kpi}>
      <View style={[s.kpiIcon, { backgroundColor: tone + '1F' }]}>
        <Ionicons name={icon as any} size={14} color={tone} />
      </View>
      <Text style={s.kpiValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={s.kpiLabel} numberOfLines={1}>{label}</Text>
      {sub ? <Text style={s.kpiSub} numberOfLines={1}>{sub}</Text> : null}
    </View>
  );
}

type Point = { date: string; count: number };
type Bucket = { from: string; to: string; count: number };

/** Daily bars (weekly once the range is longer than ~2 months). Tap a bar to zoom the range to it. */
function ActivityChart({ series, onPick }: { series: Point[]; onPick: (from: string, to: string) => void }) {
  const [sel, setSel] = useState<number | null>(null);
  const weekly = series.length > 62;
  const buckets: Bucket[] = useMemo(() => {
    if (!weekly) return series.map((p) => ({ from: p.date, to: p.date, count: p.count }));
    const out: Bucket[] = [];
    for (let i = 0; i < series.length; i += 7) {
      const chunk = series.slice(i, i + 7);
      out.push({ from: chunk[0].date, to: chunk[chunk.length - 1].date, count: chunk.reduce((a, p) => a + p.count, 0) });
    }
    return out;
  }, [series, weekly]);

  useEffect(() => setSel(null), [series]);

  const max = Math.max(1, ...buckets.map((b) => b.count));
  const total = series.reduce((a, p) => a + p.count, 0);
  const activeDays = series.filter((p) => p.count > 0).length;
  const peak = buckets.reduce((best, b) => (b.count > best.count ? b : best), buckets[0]);
  const short = (d: string) => parse(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const label = (b: Bucket) => (b.from === b.to ? pretty(b.from) : `${short(b.from)} – ${short(b.to)}`);
  const chosen = sel !== null ? buckets[sel] : null;
  const today = ymd(new Date());

  return (
    <AdminCard style={{ marginTop: 14 }}>
      <View style={s.chartHead}>
        <View style={{ flex: 1 }}>
          <Text style={s.chartTitle}>{weekly ? 'Weekly activity' : 'Daily activity'}</Text>
          <Text style={s.chartSub}>
            {chosen ? `${label(chosen)} · ${chosen.count} events` : `${total} events · active ${activeDays}/${series.length} days`}
          </Text>
        </View>
        {chosen ? (
          <Btn small title="Zoom in" icon="search" variant="soft" onPress={() => onPick(chosen.from, chosen.to)} />
        ) : peak && peak.count > 0 ? (
          <View style={s.peak}>
            <Text style={s.peakLabel}>PEAK</Text>
            <Text style={s.peakValue}>{peak.count}</Text>
          </View>
        ) : null}
      </View>

      <View style={s.bars}>
        {buckets.map((b, i) => {
          const h = b.count ? Math.max(4, (b.count / max) * 100) : 2;
          const on = sel === i;
          return (
            <Pressable key={b.from} onPress={() => setSel(on ? null : i)} style={s.barSlot} hitSlop={{ top: 10, bottom: 10 }}>
              <View
                style={[
                  s.bar,
                  { height: `${h}%` },
                  b.count === 0 && { backgroundColor: A.divider },
                  b.count > 0 && { backgroundColor: b === peak ? A.purple : A.indigo, opacity: sel === null || on ? 1 : 0.35 },
                  b.to === today && b.count > 0 && sel === null && { backgroundColor: A.green },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={s.axis}>
        <Text style={s.axisText}>{short(buckets[0].from)}</Text>
        {buckets.length > 2 ? <Text style={s.axisText}>{short(buckets[Math.floor(buckets.length / 2)].from)}</Text> : null}
        <Text style={s.axisText}>{buckets[buckets.length - 1].to === today ? 'Today' : short(buckets[buckets.length - 1].to)}</Text>
      </View>
      <Text style={s.hint}>Tap a bar to see that {weekly ? 'week' : 'day'}, then zoom in to filter the timeline.</Text>
    </AdminCard>
  );
}

const s = StyleSheet.create({
  hero: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 16, overflow: 'hidden', borderTopLeftRadius: 26, borderTopRightRadius: 26 },
  circle: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)' },
  heroBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  handle: { width: 42, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)' },
  heroBody: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 64, height: 64, borderRadius: 32, borderWidth: 3, borderColor: 'rgba(255,255,255,0.35)' },
  initials: { backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  initialsText: { color: '#FFFFFF', fontSize: 26, fontWeight: '900' },
  onlineDot: { position: 'absolute', right: 2, bottom: 2, width: 16, height: 16, borderRadius: 8, backgroundColor: '#2DCE89', borderWidth: 3, borderColor: '#3A4FB8' },
  heroName: { color: '#FFFFFF', fontSize: 21, fontWeight: '900' },
  heroSub: { color: 'rgba(255,255,255,0.75)', fontSize: 13, marginTop: 1 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.16)' },
  badgeDot: { width: 7, height: 7, borderRadius: 4 },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  heroAction: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 9, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  heroActionText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },

  ranges: { gap: 8, paddingVertical: 2 },
  range: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: A.border },
  rangeOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  rangeText: { color: A.text, fontSize: 12.5, fontWeight: '800' },
  periodLine: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10, marginBottom: 10 },
  periodLineText: { color: A.muted, fontSize: 12.5, fontWeight: '700' },

  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kpi: { width: '31.6%', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 10, borderWidth: 1, borderColor: A.border },
  kpiIcon: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  kpiValue: { color: A.title, fontSize: 17, fontWeight: '900' },
  kpiLabel: { color: A.muted, fontSize: 10.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 1 },
  kpiSub: { color: A.text, fontSize: 10.5, marginTop: 1 },

  chartHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  chartTitle: { color: A.title, fontSize: 15, fontWeight: '800' },
  chartSub: { color: A.muted, fontSize: 12, marginTop: 1 },
  peak: { alignItems: 'flex-end' },
  peakLabel: { color: A.muted, fontSize: 9.5, fontWeight: '900', letterSpacing: 0.8 },
  peakValue: { color: A.purple, fontSize: 18, fontWeight: '900' },
  bars: { height: 110, flexDirection: 'row', alignItems: 'flex-end', gap: 2, borderBottomWidth: 1, borderBottomColor: A.border },
  barSlot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: A.indigo },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  axisText: { color: A.muted, fontSize: 10.5, fontWeight: '700' },
  hint: { color: A.muted, fontSize: 11, marginTop: 8 },
  clear: { color: A.indigo, fontSize: 12.5, fontWeight: '800' },
});
