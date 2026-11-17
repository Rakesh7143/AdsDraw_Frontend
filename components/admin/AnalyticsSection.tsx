// Admin › Analytics: audience (DAU/WAU/MAU), KPI tiles vs the previous period, one-metric
// trend chart (switchable, never dual-axis), retention meters, sign-up funnel, busiest hours
// and top games. Data: GET /api/admin/analytics/?days=7|14|30 (admins excluded server-side).
//
// Dataviz rules applied: single hue (indigo) for magnitude, 2px line + ~10% area wash,
// 8px end/scrub dot with a 2px surface ring, hairline recessive grid, text in ink tokens,
// touch-scrub tooltip on the line, tap tooltip on bars, a table view for every chart.
import { Feather } from '@expo/vector-icons';
import { max } from 'd3-array';
import { scaleBand, scaleLinear } from 'd3-scale';
import { area, curveMonotoneX, line } from 'd3-shape';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, type GestureResponderEvent, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { useTimeFormat } from '@/utils/timeFormat';
import { AdminApi } from './Sheet';
import { A, AdminCard, Btn, CardHeader, EmptyState, inr, SectionLabel, Segmented } from './ui';

const C = { series: '#5E72E4', wash: 'rgba(94,114,228,0.10)', track: '#E6EAFB', grid: '#EEF0F4', axis: '#8898AA', ink: '#172B4D', surface: '#FFFFFF' };
type Range = '7' | '14' | '30';
type MetricKey = 'active' | 'signups' | 'picks' | 'ads' | 'plays' | 'payouts';
const METRICS: { key: MetricKey; label: string; money?: boolean }[] = [
  { key: 'active', label: 'Active users' },
  { key: 'signups', label: 'Sign-ups' },
  { key: 'picks', label: 'Picks' },
  { key: 'ads', label: 'Ads watched' },
  { key: 'plays', label: 'Game plays' },
  { key: 'payouts', label: 'Payouts', money: true },
];

const compact = (n: number) => (n >= 100000 ? `${(n / 100000).toFixed(1)}L` : n >= 10000 ? `${(n / 1000).toFixed(1)}K` : Math.round(n).toLocaleString('en-IN'));
const parseDay = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const short = (s: string) => parseDay(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export default function AnalyticsSection({ api }: { api: AdminApi }) {
  const [range, setRange] = useState<Range>('7');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [metric, setMetric] = useState<MetricKey>('active');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const r = await api(`/api/admin/analytics/?days=${range}`);
    if (r.ok) setData(r.data);
    else setError(r.data?.error || 'Could not load analytics');
    setLoading(false);
  }, [api, range]);

  useEffect(() => {
    load();
  }, [load]);

  const k = data?.kpis;
  const ch = data?.change || {};
  const label = `vs previous ${data?.days ?? range} days`;

  return (
    <>
      <View style={s.rangeRow}>
        <View style={{ flex: 1 }}>
          <Segmented<Range> value={range} onChange={setRange} options={[{ key: '7', label: '7 days' }, { key: '14', label: '14 days' }, { key: '30', label: '30 days' }]} />
        </View>
        {loading && data ? <ActivityIndicator color={A.indigo} /> : null}
      </View>
      {data?.capped_to_retention ? (
        <Text style={s.note}>History is kept for {data.days} days (Storage settings), so the range is limited to that.</Text>
      ) : null}

      {!data && loading ? (
        <AdminCard><View style={{ paddingVertical: 40 }}><ActivityIndicator color={A.indigo} /></View></AdminCard>
      ) : error && !data ? (
        <AdminCard>
          <EmptyState icon="cloud-offline-outline" title="Couldn’t load analytics" text={error} tone="danger" />
          <Btn title="Try again" icon="refresh" variant="soft" onPress={load} />
        </AdminCard>
      ) : data ? (
        <>
          {/* audience */}
          <AdminCard>
            <CardHeader icon="people-outline" title="Audience" subtitle={`${data.audience.total_users.toLocaleString('en-IN')} users in total`} />
            <View style={s.audRow}>
              <Aud label="Today" value={data.audience.dau} hint="DAU" />
              <View style={s.vr} />
              <Aud label="7 days" value={data.audience.wau} hint="WAU" />
              <View style={s.vr} />
              <Aud label="30 days" value={data.audience.mau} hint="MAU" />
            </View>
            <Meter label="Stickiness (today ÷ 30-day users)" value={data.audience.stickiness} caption={`${data.audience.stickiness}% of monthly users came today`} />
          </AdminCard>

          {/* KPIs */}
          <SectionLabel title={`Last ${data.days} days`} right={<Text style={s.muted}>{short(data.range.from)} – {short(data.range.to)}</Text>} />
          <View style={s.tiles}>
            <Tile label="Active users" value={compact(k.active_users)} delta={ch.active_users} period={label} />
            <Tile label="New sign-ups" value={compact(k.new_users)} delta={ch.new_users} period={label} />
            <Tile label="Picks" value={compact(k.picks)} delta={ch.picks} period={label} />
            <Tile label="Ads watched" value={compact(k.ads)} delta={ch.ads} period={label} sub={`${k.ads_per_active} per active user`} />
            <Tile label="Game plays" value={compact(k.game_plays)} delta={ch.game_plays} period={label} />
            <Tile label="Coins earned" value={compact(k.coins_earned)} delta={ch.coins_earned} period={label}
              sub={k.coins_converted ? `${compact(k.coins_converted)} cashed out (${inr(k.coins_converted_rupees)})` : 'none cashed out'} />
            <Tile label="Payouts paid" value={inr(k.payouts_paid)} delta={ch.payouts_paid} period={label} neutral sub={`${k.payouts_count} payout(s)`} />
            <Tile label="Prizes paid" value={inr(k.prizes_paid)} delta={ch.prizes_paid} period={label} neutral
              sub={k.prize_pool ? `${Math.round((k.prizes_paid / k.prize_pool) * 100)}% of ${inr(k.prize_pool)} pools` : undefined} />
            <Tile label="Referral sign-ups" value={compact(k.referral_signups)} delta={ch.referral_signups} period={label}
              sub={k.referral_signups ? `${k.referral_activated} became active` : undefined} />
          </View>

          {/* trend */}
          <SectionLabel title="Trend" />
          <AdminCard>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.metricChips}>
              {METRICS.map((m) => {
                const on = metric === m.key;
                return (
                  <Pressable key={m.key} onPress={() => setMetric(m.key)} style={[s.chip, on && s.chipOn]}>
                    <Text style={[s.chipText, on && { color: '#FFFFFF' }]}>{m.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <TrendChart series={data.series} metric={metric} money={!!METRICS.find((m) => m.key === metric)?.money}
              title={METRICS.find((m) => m.key === metric)!.label} />
          </AdminCard>

          {/* retention */}
          <SectionLabel title="Do new users come back?" />
          <AdminCard>
            {data.retention.cohort ? (
              <>
                <Text style={s.cardText}>{data.retention.cohort} user(s) joined in this period.</Text>
                <Meter label="Came back the next day" value={data.retention.d1}
                  caption={data.retention.d1 === null ? 'Not measurable yet (joined today)' : `Out of ${data.retention.d1_base} who joined at least a day ago`} />
                <Meter label="Came back within a week" value={data.retention.d7}
                  caption={data.retention.d7 === null ? 'Needs users who joined 7+ days ago' : `Out of ${data.retention.d7_base} who joined 7+ days ago`} />
              </>
            ) : (
              <EmptyState icon="person-add-outline" title="No new users in this period" text="Retention is measured on users who sign up in the selected range." />
            )}
          </AdminCard>

          {/* funnel */}
          <SectionLabel title="New user journey" />
          <AdminCard>
            <Funnel steps={data.funnel} />
          </AdminCard>

          {/* hours */}
          <SectionLabel title="Busiest hours" />
          <AdminCard>
            <HoursChart hours={data.hours} />
          </AdminCard>

          {/* games */}
          <SectionLabel title="Top games" />
          <AdminCard padded={false}>
            {data.games.length ? data.games.map((g: any, i: number) => {
              const top = data.games[0].plays || 1;
              return (
                <View key={g.game} style={[s.gameRow, i < data.games.length - 1 && s.divider]}>
                  <Text style={s.rank}>{i + 1}</Text>
                  <View style={{ flex: 1 }}>
                    <View style={s.gameHead}>
                      <Text style={s.gameName} numberOfLines={1}>{g.name}</Text>
                      <Text style={s.gameVal}>{g.plays} play{g.plays === 1 ? '' : 's'}</Text>
                    </View>
                    <View style={s.track}><View style={[s.fill, { width: `${Math.max(3, (g.plays / top) * 100)}%` }]} /></View>
                    <Text style={s.muted}>{g.players} player{g.players === 1 ? '' : 's'} · avg {Math.round(g.avg_seconds / 60) || '<1'} min · {g.coins} coins</Text>
                  </View>
                </View>
              );
            }) : <EmptyState icon="game-controller-outline" title="No game plays in this period" />}
          </AdminCard>
          <View style={{ height: 8 }} />
        </>
      ) : null}
    </>
  );
}

// ── pieces ────────────────────────────────────────────────
function Aud({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={s.audVal}>{compact(value)}</Text>
      <Text style={s.audLabel}>{label}</Text>
      <Text style={s.audHint}>{hint}</Text>
    </View>
  );
}

/** Stat tile: label · value · signed delta vs previous period (green up / red down; neutral for money out). */
function Tile({ label, value, delta, period, sub, neutral }: { label: string; value: string; delta: number | null; period: string; sub?: string; neutral?: boolean }) {
  const up = (delta ?? 0) > 0, flat = delta === null || delta === 0;
  const color = flat || neutral ? A.muted : up ? A.greenDark : A.red;
  return (
    <View style={s.tile} accessibilityLabel={`${label}: ${value}${flat ? '' : `, ${up ? 'up' : 'down'} ${Math.abs(delta!)}% ${period}`}`}>
      <Text style={s.tileLabel} numberOfLines={1}>{label}</Text>
      <Text style={s.tileVal} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <View style={s.deltaRow}>
        {delta === null ? <Text style={s.deltaText}>new</Text> : (
          <>
            <Feather name={flat ? 'minus' : up ? 'arrow-up-right' : 'arrow-down-right'} size={12} color={color} />
            <Text style={[s.deltaText, { color }]}>{Math.abs(delta)}%</Text>
          </>
        )}
      </View>
      {sub ? <Text style={s.tileSub} numberOfLines={2}>{sub}</Text> : null}
    </View>
  );
}

/** Meter: a ratio against 100%, same-hue track. */
function Meter({ label, value, caption }: { label: string; value: number | null; caption?: string }) {
  return (
    <View style={{ marginTop: 14 }}>
      <View style={s.meterHead}>
        <Text style={s.meterLabel}>{label}</Text>
        <Text style={s.meterVal}>{value === null ? '—' : `${value}%`}</Text>
      </View>
      <View style={s.meterTrack}><View style={[s.meterFill, { width: `${value ? Math.max(2, Math.min(100, value)) : 0}%` }]} /></View>
      {caption ? <Text style={s.muted}>{caption}</Text> : null}
    </View>
  );
}

function Funnel({ steps }: { steps: { step: string; users: number }[] }) {
  const top = steps[0]?.users || 0;
  if (!top) return <EmptyState icon="funnel-outline" title="No sign-ups in this period" text="The journey starts from users who joined in the selected range." />;
  return (
    <>
      {steps.map((st, i) => {
        const pct = Math.round((st.users / top) * 100);
        return (
          <View key={st.step} style={{ marginBottom: i < steps.length - 1 ? 12 : 0 }} accessibilityLabel={`${st.step}: ${st.users} users, ${pct}%`}>
            <View style={s.meterHead}>
              <Text style={s.meterLabel}>{st.step}</Text>
              <Text style={s.funnelVal}>{st.users.toLocaleString('en-IN')} <Text style={s.muted}>· {pct}%</Text></Text>
            </View>
            <View style={s.barTrack}><View style={[s.barFill, { width: `${Math.max(st.users ? 2 : 0, pct)}%` }]} /></View>
          </View>
        );
      })}
      <Text style={[s.muted, { marginTop: 10 }]}>Share of users who signed up in this period that went on to each step.</Text>
    </>
  );
}

const H = 200, PAD = { top: 18, right: 14, bottom: 24, left: 38 };

/** One metric over time: 2px line + 10% wash, touch-scrub crosshair & tooltip, table view. */
function TrendChart({ series, metric, money, title }: { series: any[]; metric: MetricKey; money: boolean; title: string }) {
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const pw = Math.max(0, w - PAD.left - PAD.right), ph = H - PAD.top - PAD.bottom;
  const vals = series.map((d) => Number(d[metric]) || 0);
  const total = vals.reduce((a, b) => a + b, 0);
  const fmt = (n: number) => (money ? inr(n) : compact(n));

  useEffect(() => setSel(null), [metric, series]);

  const geo = useMemo(() => {
    if (!series.length || pw <= 0) return null;
    const x = scaleLinear().domain([0, Math.max(1, series.length - 1)]).range([0, pw]);
    const y = scaleLinear().domain([0, Math.max(money ? 100 : 4, max(vals) ?? 0)]).nice(4).range([ph, 0]);
    const ln = line<number>().x((_, i) => x(i)).y((v) => y(v)).curve(curveMonotoneX)(vals) || '';
    const ar = area<number>().x((_, i) => x(i)).y0(ph).y1((v) => y(v)).curve(curveMonotoneX)(vals) || '';
    const step = Math.max(1, Math.ceil(series.length / Math.max(2, Math.floor(pw / 60))));
    const xt = series.map((_, i) => i).filter((i) => i % step === 0 || i === series.length - 1);
    return { x, y, ln, ar, yt: y.ticks(4), xt };
  }, [series, vals, pw, ph, money]);

  const pick = (e: GestureResponderEvent) => {
    if (!geo) return;
    const i = Math.round(geo.x.invert(Math.min(pw, Math.max(0, e.nativeEvent.locationX - PAD.left))));
    setSel(Math.min(series.length - 1, Math.max(0, i)));
  };
  const ref = useRef(pick);
  ref.current = pick;
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: (e) => ref.current(e),
    onPanResponderMove: (e) => ref.current(e),
    onPanResponderTerminationRequest: () => true,
  }), []);

  const last = series.length - 1;
  const focus = sel ?? last;

  return (
    <View>
      <View style={s.trendHead}>
        <View style={{ flex: 1 }}>
          <Text style={s.trendTitle}>{title}</Text>
          <Text style={s.muted}>{sel === null ? `${metric === 'active' ? `Peak ${fmt(Math.max(0, ...vals))} a day` : `Total ${fmt(total)}`} · tap or drag the chart` : `${parseDay(series[sel].date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}: ${fmt(vals[sel])}`}</Text>
        </View>
        <View style={s.toggle}>
          {(['chart', 'table'] as const).map((v) => (
            <Pressable key={v} onPress={() => setView(v)} style={[s.toggleBtn, view === v && s.toggleOn]} hitSlop={6}>
              <Text style={[s.toggleText, view === v && { color: A.title }]}>{v === 'chart' ? 'Chart' : 'Table'}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {view === 'table' ? (
        <View style={s.table}>
          {series.slice().reverse().map((d, i) => (
            <View key={d.date} style={[s.tRow, i % 2 === 1 && { backgroundColor: A.soft }]}>
              <Text style={s.tDate}>{parseDay(d.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
              <Text style={s.tVal}>{fmt(Number(d[metric]) || 0)}</Text>
            </View>
          ))}
        </View>
      ) : (
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)} {...responder.panHandlers} style={{ height: H }}>
          {geo ? (
            <Svg width={w} height={H}>
              {geo.yt.map((t) => (
                <React.Fragment key={t}>
                  <Line x1={PAD.left} x2={PAD.left + pw} y1={PAD.top + geo.y(t)} y2={PAD.top + geo.y(t)} stroke={C.grid} strokeWidth={1} />
                  <SvgText x={PAD.left - 6} y={PAD.top + geo.y(t) + 4} fontSize={10} fill={C.axis} textAnchor="end">{money ? compact(t) : compact(t)}</SvgText>
                </React.Fragment>
              ))}
              {geo.xt.map((i) => (
                <SvgText key={i} x={PAD.left + geo.x(i)} y={H - 6} fontSize={10} fill={C.axis}
                  textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'}>{short(series[i].date)}</SvgText>
              ))}
              <Path d={geo.ar} fill={C.wash} transform={`translate(${PAD.left},${PAD.top})`} />
              <Path d={geo.ln} fill="none" stroke={C.series} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" transform={`translate(${PAD.left},${PAD.top})`} />
              {sel !== null ? (
                <Line x1={PAD.left + geo.x(sel)} x2={PAD.left + geo.x(sel)} y1={PAD.top} y2={PAD.top + ph} stroke={C.axis} strokeWidth={1} />
              ) : null}
              <Circle cx={PAD.left + geo.x(focus)} cy={PAD.top + geo.y(vals[focus])} r={6} fill={C.surface} />
              <Circle cx={PAD.left + geo.x(focus)} cy={PAD.top + geo.y(vals[focus])} r={4} fill={C.series} />
              {sel === null ? (
                <SvgText x={PAD.left + geo.x(last) - 6} y={PAD.top + geo.y(vals[last]) - 10} fontSize={11} fontWeight="700" fill={C.ink} textAnchor="end">{fmt(vals[last])}</SvgText>
              ) : null}
            </Svg>
          ) : null}
          {geo && sel !== null ? (
            <View pointerEvents="none" style={[s.tip, { left: Math.min(Math.max(0, PAD.left + geo.x(sel) - 60), w - 120) }]}>
              <Text style={s.tipDate}>{parseDay(series[sel].date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
              <Text style={s.tipVal}>{fmt(vals[sel])}</Text>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

/** Activity by hour of day: one-hue columns, tap a column for its value; peak labelled. */
function HoursChart({ hours }: { hours: number[] }) {
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const tf = useTimeFormat();
  const h = 150, top = 20, bottom = 22;
  const total = hours.reduce((a, b) => a + b, 0);
  const peak = hours.indexOf(Math.max(...hours));
  const x = useMemo(() => scaleBand<number>().domain(hours.map((_, i) => i)).range([0, w]).paddingInner(0.2), [hours, w]);
  const y = useMemo(() => scaleLinear().domain([0, Math.max(1, ...hours)]).range([h - top - bottom, 0]), [hours]);
  const bw = Math.min(24, x.bandwidth());
  const label = (i: number) => tf.hour(i);

  if (!total) return <EmptyState icon="time-outline" title="No activity in this period" />;
  const focus = sel ?? peak;
  return (
    <View>
      <Text style={s.muted}>
        {sel === null ? `Busiest: ${label(peak)} – ${label((peak + 1) % 24)} (${hours[peak]} actions). Tap a bar.` : `${label(sel)} – ${label((sel + 1) % 24)}: ${hours[sel]} picks, ads & plays`}
      </Text>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: h, marginTop: 8 }}>
        {w ? (
          <Svg width={w} height={h}>
            <Line x1={0} x2={w} y1={h - bottom} y2={h - bottom} stroke={C.grid} strokeWidth={1} />
            {hours.map((v, i) => {
              const bh = (h - top - bottom) - y(v);
              const bx = (x(i) ?? 0) + (x.bandwidth() - bw) / 2;
              const r = Math.min(4, bw / 2, bh);
              const yTop = top + y(v);
              // 4px rounded data-end, square at the baseline
              const d = bh <= 0 ? '' : `M${bx},${h - bottom} V${yTop + r} Q${bx},${yTop} ${bx + r},${yTop} H${bx + bw - r} Q${bx + bw},${yTop} ${bx + bw},${yTop + r} V${h - bottom} Z`;
              return (
                <React.Fragment key={i}>
                  {d ? <Path d={d} fill={C.series} opacity={i === focus ? 1 : 0.45} /> : null}
                  <Rect x={x(i) ?? 0} y={0} width={x.step()} height={h} fill="transparent" onPress={() => setSel(sel === i ? null : i)} />
                </React.Fragment>
              );
            })}
            {[0, 6, 12, 18].map((i) => (
              <SvgText key={i} x={(x(i) ?? 0) + x.bandwidth() / 2} y={h - 6} fontSize={10} fill={C.axis} textAnchor={i === 0 ? 'start' : 'middle'}>{label(i).replace(':00', '')}</SvgText>
            ))}
            <SvgText x={(x(focus) ?? 0) + x.bandwidth() / 2} y={top + y(hours[focus]) - 6} fontSize={11} fontWeight="700" fill={C.ink} textAnchor="middle">{hours[focus]}</SvgText>
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  rangeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  note: { color: A.muted, fontSize: 12, marginBottom: 10 },
  muted: { color: A.muted, fontSize: 12, marginTop: 3 },
  cardText: { color: A.text, fontSize: 13 },
  audRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  vr: { width: 1, alignSelf: 'stretch', backgroundColor: A.divider },
  audVal: { color: A.title, fontSize: 26, fontWeight: '900' },
  audLabel: { color: A.text, fontSize: 12, fontWeight: '800' },
  audHint: { color: A.muted, fontSize: 10.5, fontWeight: '700' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%', flexGrow: 1, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: A.border },
  tileLabel: { color: A.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
  tileVal: { color: A.title, fontSize: 22, fontWeight: '900', marginTop: 4 },
  deltaRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  deltaText: { color: A.muted, fontSize: 12, fontWeight: '800' },
  tileSub: { color: A.text, fontSize: 11.5, marginTop: 4 },
  metricChips: { gap: 8, paddingBottom: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border },
  chipOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  chipText: { color: A.text, fontSize: 12.5, fontWeight: '700' },
  trendHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 6 },
  trendTitle: { color: A.title, fontSize: 15, fontWeight: '800' },
  toggle: { flexDirection: 'row', backgroundColor: A.soft, borderRadius: 9, padding: 3, borderWidth: 1, borderColor: A.border },
  toggleBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 7 },
  toggleOn: { backgroundColor: '#FFFFFF' },
  toggleText: { color: A.muted, fontSize: 12, fontWeight: '800' },
  table: { borderWidth: 1, borderColor: A.border, borderRadius: 12, overflow: 'hidden', marginTop: 6 },
  tRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8 },
  tDate: { color: A.text, fontSize: 13 },
  tVal: { color: A.title, fontSize: 13, fontWeight: '800' },
  tip: { position: 'absolute', top: 0, width: 120, backgroundColor: '#172B4D', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  tipDate: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '700' },
  tipVal: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  meterHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 },
  meterLabel: { color: A.title, fontSize: 13.5, fontWeight: '800', flex: 1 },
  meterVal: { color: A.title, fontSize: 15, fontWeight: '900' },
  meterTrack: { height: 8, borderRadius: 4, backgroundColor: C.track, overflow: 'hidden' },
  meterFill: { height: 8, borderRadius: 4, backgroundColor: C.series },
  funnelVal: { color: A.title, fontSize: 13.5, fontWeight: '900' },
  barTrack: { height: 14, borderRadius: 4, backgroundColor: A.soft },
  barFill: { height: 14, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: C.series },
  gameRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  rank: { width: 22, color: A.muted, fontSize: 15, fontWeight: '900', textAlign: 'center' },
  gameHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  gameName: { color: A.title, fontSize: 14, fontWeight: '800', flex: 1 },
  gameVal: { color: A.title, fontSize: 13, fontWeight: '900' },
  track: { height: 6, borderRadius: 3, backgroundColor: C.track, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: C.series },
});
