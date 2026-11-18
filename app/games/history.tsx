// app/games/history.tsx — "My game history": the player's own activity as charts.
//  - daily activity bars (plays / minutes / coins, last 7 / 14 / 30 days), tap a bar for the value
//  - time spent per game
//  - score trend per game (last 12 plays)
//  - recent plays
// D3 computes scales and paths; react-native-svg draws them. One colour throughout: each
// chart shows a single measure, and labels (not colour) say what it is.
import { Feather } from '@expo/vector-icons';
import { max } from 'd3-array';
import { scaleBand, scaleLinear } from 'd3-scale';
import { area, curveMonotoneX, line } from 'd3-shape';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient as SvgGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import GameIcon from '@/components/games/GameIcon';
import AppBackground from '@/components/ui/AppBackground';
import ScreenHeader, { HeaderChip } from '@/components/ui/ScreenHeader';
import { Brand } from '@/constants/brand';
import { GAMES } from '@/constants/games';
import { GamesApi, type GameHistory } from '@/utils/gamesApi';
import { friendlyError } from '@/utils/friendlyError';
import { resetToLogin } from '@/utils/navigation';

type Metric = 'plays' | 'minutes' | 'coins';
const BAR = '#4F8EF0';        // validated on the dark card: contrast >= 3:1
const BAR_ON = '#A9C8FF';
const GRID = 'rgba(255,255,255,0.10)';
const AXIS = '#9AA6D6';
const METRICS: { key: Metric; label: string; unit: string }[] = [
  { key: 'plays', label: 'Plays', unit: 'plays' },
  { key: 'minutes', label: 'Minutes', unit: 'min' },
  { key: 'coins', label: 'Coins', unit: 'coins' },
];

const fmt = (n: number) => Number(n || 0).toLocaleString('en-IN');
const dur = (sec: number) => {
  const m = Math.round((sec || 0) / 60);
  if (m < 1) return `${Math.round(sec || 0)}s`;
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m} min`;
};
const parseDay = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const dayShort = (s: string) => parseDay(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const dayLong = (s: string) => parseDay(s).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function Chips<T extends string | number>({ value, options, onChange }: { value: T; options: { key: T; label: string }[]; onChange: (k: T) => void }) {
  return (
    <View style={s.chips}>
      {options.map((o) => (
        <Pressable key={String(o.key)} onPress={() => onChange(o.key)} style={[s.chip, value === o.key && s.chipOn]} hitSlop={4}>
          <Text style={[s.chipText, value === o.key && s.chipTextOn]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Daily bars. Tap a bar to select the day. */
function ActivityChart({ data, metric, selected, onSelect }: { data: GameHistory['daily']; metric: Metric; selected: number | null; onSelect: (i: number | null) => void }) {
  const [width, setWidth] = useState(0);
  const H = 190, PAD = { top: 10, right: 6, bottom: 22, left: 30 };
  const geo = useMemo(() => {
    if (!width) return null;
    const x = scaleBand<number>().domain(data.map((_, i) => i)).range([PAD.left, width - PAD.right]).paddingInner(data.length > 16 ? 0.28 : 0.34).paddingOuter(0.1);
    const top = Math.max(4, max(data, (d) => d[metric]) || 0);
    const y = scaleLinear().domain([0, top]).nice(4).range([H - PAD.bottom, PAD.top]);
    const every = Math.ceil(data.length / Math.max(2, Math.floor((width - PAD.left) / 58)));
    return { x, y, ticks: y.ticks(4).filter(Number.isInteger), every };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, metric, width]);

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: H }}>
      {geo ? (
        <Svg width={width} height={H}>
          {geo.ticks.map((t) => (
            <G key={t}>
              <Line x1={PAD.left} x2={width - PAD.right} y1={geo.y(t)} y2={geo.y(t)} stroke={GRID} strokeWidth={1} />
              <SvgText x={PAD.left - 6} y={geo.y(t) + 3.5} fontSize={10} fill={AXIS} textAnchor="end">{fmt(t)}</SvgText>
            </G>
          ))}
          {data.map((d, i) => {
            const bx = geo.x(i) ?? 0, bw = geo.x.bandwidth(), v = d[metric], by = geo.y(v), base = geo.y(0);
            const on = selected === i;
            return (
              <G key={d.date} onPress={() => onSelect(on ? null : i)}>
                {/* full-height hit area so small bars are easy to tap */}
                <Rect x={bx - 2} y={PAD.top} width={bw + 4} height={base - PAD.top} fill="transparent" />
                {v > 0 ? <Rect x={bx} y={by} width={bw} height={Math.max(2, base - by)} rx={Math.min(4, bw / 2)} fill={on ? BAR_ON : BAR} /> : <Rect x={bx} y={base - 2} width={bw} height={2} rx={1} fill="rgba(255,255,255,0.18)" />}
                {i % geo.every === 0 || i === data.length - 1 ? (
                  <SvgText x={bx + bw / 2} y={H - 6} fontSize={9.5} fill={on ? '#fff' : AXIS} textAnchor="middle">{dayShort(d.date)}</SvgText>
                ) : null}
              </G>
            );
          })}
        </Svg>
      ) : null}
    </View>
  );
}

/** Score trend for one game: last plays as a line with a soft fill and an end marker. */
function Spark({ scores, id }: { scores: number[]; id: string }) {
  const W = 120, H = 40, P = 5;
  if (scores.length < 2) return <View style={{ width: W, height: H, justifyContent: 'center' }}><Text style={s.sparkEmpty}>{scores.length ? 'Play again to see a trend' : ''}</Text></View>;
  const x = scaleLinear().domain([0, scores.length - 1]).range([P, W - P]);
  const y = scaleLinear().domain([0, Math.max(1, max(scores) || 0)]).range([H - P, P]);
  const l = line<number>().x((_, i) => x(i)).y((d) => y(d)).curve(curveMonotoneX)(scores) || '';
  const a = area<number>().x((_, i) => x(i)).y0(H - P).y1((d) => y(d)).curve(curveMonotoneX)(scores) || '';
  const last = scores.length - 1;
  return (
    <Svg width={W} height={H}>
      <Defs>
        <SvgGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={BAR} stopOpacity={0.35} />
          <Stop offset="1" stopColor={BAR} stopOpacity={0} />
        </SvgGradient>
      </Defs>
      <Path d={a} fill={`url(#f${id})`} />
      <Path d={l} fill="none" stroke={BAR} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={x(last)} cy={y(scores[last])} r={4} fill={BAR_ON} stroke="#1E2F5C" strokeWidth={2} />
    </Svg>
  );
}

function GameDot({ slug, size = 30 }: { slug: string; size?: number }) {
  return <GameIcon slug={slug} size={size} />;
}

export default function GameHistoryScreen() {
  const insets = useSafeAreaInsets();
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const [metric, setMetric] = useState<Metric>('plays');
  const [data, setData] = useState<GameHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [sel, setSel] = useState<number | null>(null);
  const [clearing, setClearing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await GamesApi.history(days));
      setError('');
      setSel(null);
    } catch (e: any) {
      if (e?.message === 'SESSION_EXPIRED') resetToLogin();
      else setError(friendlyError(e, 'Could not load your history.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [days]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const clearHistory = () => {
    if (clearing) return;
    Alert.alert(
      'Clear game history?',
      'Your charts, totals and recent plays on this screen start again from zero. This cannot be undone.\n\nYour coins, wallet, best scores and stages are not changed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear history',
          style: 'destructive',
          onPress: async () => {
            setClearing(true);
            try {
              await GamesApi.clearHistory();
              await load();
            } catch (e: any) {
              if (e?.message === 'SESSION_EXPIRED') resetToLogin();
              else Alert.alert('Could not clear history', friendlyError(e, 'Please try again.'));
            } finally {
              setClearing(false);
            }
          },
        },
      ]
    );
  };

  const t = data?.totals;
  const m = METRICS.find((x) => x.key === metric)!;
  const played = (data?.games || []).filter((g) => g.plays > 0).sort((a, b) => b.seconds - a.seconds);
  const maxSec = Math.max(1, ...played.map((g) => g.seconds));
  const rangeTotal = (data?.daily || []).reduce((sum, d) => sum + d[metric], 0);
  const picked = sel !== null && data ? data.daily[sel] : null;

  return (
    <AppBackground>
      <ScreenHeader
        title="My game history"
        subtitle="Your plays, scores and coins"
        right={<HeaderChip icon={<Feather name="trash-2" size={18} color="#fff" />} onPress={clearHistory} label="Clear my game history" />}
      />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 28 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor="#fff" />}>
        {loading && !data ? <ActivityIndicator color="#fff" style={{ marginTop: 40 }} /> : null}
        {error ? (
          <Pressable onPress={() => { setLoading(true); load(); }} style={s.error}><Text style={s.errorText}>{error.replace(/[.!]+$/, '')}. Tap to retry.</Text></Pressable>
        ) : null}

        {data && t ? (
          <>
            {/* headline numbers */}
            <View style={s.tiles}>
              <View style={s.tile}><Text style={s.tileValue}>{fmt(t.plays)}</Text><Text style={s.tileLabel}>Total plays</Text></View>
              <View style={s.tile}><Text style={s.tileValue}>{dur(t.seconds)}</Text><Text style={s.tileLabel}>Time played</Text></View>
              <View style={s.tile}><Text style={[s.tileValue, { color: '#FFD54A' }]}>{fmt(t.coins_earned)}</Text><Text style={s.tileLabel}>Coins earned</Text></View>
              <View style={s.tile}><Text style={s.tileValue}>{t.streak_days} {t.streak_days === 1 ? 'day' : 'days'}</Text><Text style={s.tileLabel}>Play streak</Text></View>
            </View>
            <Text style={s.foot}>
              {t.goals_met} goals completed
              {t.coins_converted > 0 ? ` · ₹${fmt(t.rupees_converted)} converted to your wallet` : ''}
              {t.best_day ? ` · busiest day ${dayShort(t.best_day.date)} (${t.best_day.plays} plays)` : ''}
            </Text>

            {/* daily activity */}
            <View style={s.card}>
              <View style={s.cardHead}>
                <Text style={s.cardTitle}>Daily activity</Text>
                <Chips<7 | 14 | 30> value={days} onChange={setDays} options={[{ key: 7, label: '7d' }, { key: 14, label: '14d' }, { key: 30, label: '30d' }]} />
              </View>
              <Chips<Metric> value={metric} onChange={(k) => setMetric(k)} options={METRICS.map((x) => ({ key: x.key, label: x.label }))} />
              <Text style={s.readout}>
                {picked ? `${dayLong(picked.date)}: ` : `Last ${data.days} days: `}
                <Text style={s.readoutValue}>{fmt(picked ? picked[metric] : rangeTotal)} {m.unit}</Text>
              </Text>
              <ActivityChart data={data.daily} metric={metric} selected={sel} onSelect={setSel} />
              <Text style={s.hint}>{rangeTotal === 0 ? 'Nothing in this period yet. Play a game to start your chart.' : 'Tap a bar to see that day'}</Text>
            </View>

            {/* time per game */}
            <View style={s.card}>
              <Text style={s.cardTitle}>Time in each game</Text>
              {played.length === 0 ? <Text style={s.empty}>You have not finished a game yet.</Text> : played.map((g) => (
                <View key={g.slug} style={s.gameRow}>
                  <GameDot slug={g.slug} />
                  <View style={{ flex: 1 }}>
                    <View style={s.gameLine}>
                      <Text style={s.gameName} numberOfLines={1}>{g.name}</Text>
                      <Text style={s.gameMeta}>{dur(g.seconds)} · {fmt(g.plays)} {g.plays === 1 ? 'play' : 'plays'}</Text>
                    </View>
                    <View style={s.track}><View style={[s.fill, { width: `${Math.max(3, (g.seconds / maxSec) * 100)}%` }]} /></View>
                  </View>
                </View>
              ))}
            </View>

            {/* score trends */}
            <View style={s.card}>
              <Text style={s.cardTitle}>Score trend</Text>
              <Text style={s.cardSub}>Your last 12 plays in each game</Text>
              {played.length === 0 ? <Text style={s.empty}>Scores appear here after your first game.</Text> : GAMES.filter((g) => played.some((p) => p.slug === g.slug)).map((meta, i, arr) => {
                const g = played.find((p) => p.slug === meta.slug)!;
                return (
                  <Pressable key={g.slug} onPress={() => router.push(`/games/${g.slug}` as any)} style={[s.trendRow, i < arr.length - 1 && s.divider]}>
                    <GameDot slug={g.slug} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={s.gameName} numberOfLines={1}>{g.name}</Text>
                      <Text style={s.gameMeta}>Best {fmt(g.best_score)} · Last {fmt(g.last_score)} · Stage {g.stage}</Text>
                    </View>
                    <Spark scores={g.recent_scores} id={g.slug} />
                  </Pressable>
                );
              })}
            </View>

            {/* recent plays */}
            <View style={s.card}>
              <Text style={s.cardTitle}>Recent plays</Text>
              {data.recent.length === 0 ? <Text style={s.empty}>No plays yet.</Text> : data.recent.map((p, i) => (
                <View key={p.id} style={[s.playRow, i < data.recent.length - 1 && s.divider]}>
                  <GameDot slug={p.game} size={34} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.gameName} numberOfLines={1}>{p.game_name}</Text>
                    <Text style={s.gameMeta} numberOfLines={1}>Stage {p.stage} · {dur(p.duration)} · {when(p.at)}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 3 }}>
                    <Text style={s.playScore}>{fmt(p.score)}</Text>
                    <View style={{ flexDirection: 'row', gap: 5 }}>
                      {p.goal_met ? <View style={[s.tag, { backgroundColor: 'rgba(45,206,137,0.2)' }]}><Text style={[s.tagText, { color: '#7DFFB8' }]}>Goal</Text></View> : null}
                      {p.coins > 0 ? <View style={[s.tag, { backgroundColor: 'rgba(255,213,74,0.18)' }]}><Text style={[s.tagText, { color: '#FFD54A' }]}>+{p.coins} coins</Text></View> : null}
                    </View>
                  </View>
                </View>
              ))}
            </View>
            <Pressable onPress={clearHistory} disabled={clearing} style={({ pressed }) => [s.clearBtn, pressed && { opacity: 0.75 }]} accessibilityLabel="Clear my game history">
              {clearing ? <ActivityIndicator color="#FFD0D8" /> : (
                <>
                  <Feather name="trash-2" size={16} color="#FFD0D8" />
                  <Text style={s.clearText}>Clear my game history</Text>
                </>
              )}
            </Pressable>
            <Text style={s.clearNote}>
              {data.cleared_at ? `Showing plays since ${when(data.cleared_at)}. ` : ''}
              Clearing resets this screen only. Coins, wallet, best scores and stages stay as they are.
            </Text>
          </>
        ) : null}
      </ScrollView>
    </AppBackground>
  );
}

const s = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexBasis: '47%', flexGrow: 1, backgroundColor: Brand.surface, borderRadius: 18, borderWidth: 1, borderColor: Brand.border, paddingVertical: 14, paddingHorizontal: 14 },
  tileValue: { color: '#fff', fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'] },
  tileLabel: { color: Brand.textMuted, fontSize: 11.5, fontWeight: '700', marginTop: 2 },
  foot: { color: Brand.textMuted, fontSize: 12, lineHeight: 17, marginTop: 10 },

  card: { marginTop: 14, backgroundColor: Brand.bgElevated, borderRadius: 20, borderWidth: 1, borderColor: Brand.border, padding: 16 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  cardTitle: { color: '#fff', fontSize: 16, fontWeight: '900' },
  cardSub: { color: Brand.textMuted, fontSize: 12, marginTop: 2, marginBottom: 4 },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  chipOn: { backgroundColor: 'rgba(79,142,240,0.28)', borderColor: BAR },
  chipText: { color: Brand.textMuted, fontSize: 12, fontWeight: '800' },
  chipTextOn: { color: '#fff' },
  readout: { color: Brand.textSecondary, fontSize: 12.5, marginTop: 12, marginBottom: 6 },
  readoutValue: { color: '#fff', fontWeight: '900', fontSize: 14 },
  hint: { color: Brand.textMuted, fontSize: 11, textAlign: 'center', marginTop: 4 },
  empty: { color: Brand.textMuted, fontSize: 13, marginTop: 10 },

  gameRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  gameLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 6 },
  gameName: { color: '#fff', fontSize: 13.5, fontWeight: '800', flexShrink: 1 },
  gameMeta: { color: Brand.textMuted, fontSize: 11.5, marginTop: 1 },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: BAR },

  trendRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  sparkEmpty: { color: Brand.textMuted, fontSize: 10.5, textAlign: 'right' },

  playRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  playScore: { color: '#fff', fontSize: 16, fontWeight: '900', fontVariant: ['tabular-nums'] },
  tag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  tagText: { fontSize: 10.5, fontWeight: '800' },

  clearBtn: { marginTop: 18, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: 13, borderRadius: 16, backgroundColor: Brand.dangerSoft, borderWidth: 1, borderColor: Brand.danger },
  clearText: { color: '#FFD0D8', fontSize: 14.5, fontWeight: '800' },
  clearNote: { color: Brand.textMuted, fontSize: 12, lineHeight: 17, marginTop: 8, textAlign: 'center' },
  error: { marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: Brand.dangerSoft, borderWidth: 1, borderColor: Brand.danger },
  errorText: { color: '#FFD0D8', fontWeight: '700', textAlign: 'center' },
});
