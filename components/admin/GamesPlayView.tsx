// Admin › Mini games › Play view.
//   DayPlayView      — everyone who played on a chosen day: time spent, plays, coins, games, contact details.
//   PlayerHistorySheet — tap a player: their plays with score, coins and date, filtered by date range and game.
import { Feather, Ionicons } from '@expo/vector-icons';
import { max } from 'd3-array';
import { scaleLinear } from 'd3-scale';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';

import GameIcon from '@/components/games/GameIcon';
import { GAMES } from '@/constants/games';

import { CalendarPopup, DateField, datePicker, daysBetween, parse, shift, todayYmd, ymd } from './DateControls';
import { useDebounced, usePaged } from './hooks';
import type { AdminApi } from './Sheet';
import { A, AdminCard, Badge, EmptyState, Initials, SearchBar, SectionLabel, Segmented, SkeletonList, StatTile } from './ui';

// ── formatting ───────────────────────────────────────────
const fmt = (n: any) => Number(n || 0).toLocaleString('en-IN');
/** seconds → "2h 05m" · "14m 20s" · "45s" */
export const hm = (sec: number) => {
  const t = Math.round(sec || 0);
  if (t < 60) return `${t}s`;
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return s && m < 10 ? `${m}m ${String(s).padStart(2, '0')}s` : `${m}m`;
};
const clock = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '—');
const dayName = (d: string) => {
  const t = todayYmd();
  if (d === t) return 'Today';
  if (d === shift(t, -1)) return 'Yesterday';
  return parse(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: parse(d).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
};
const longDay = (d: string) => parse(d).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortDay = (d: string) => parse(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const hourLabel = (h: number) => (h === 0 ? '12 am' : h < 12 ? `${h} am` : h === 12 ? '12 pm' : `${h - 12} pm`);

function Delta({ now, before, unit = '' }: { now: number; before: number; unit?: string }) {
  if (!before && !now) return null;
  const diff = now - before;
  const up = diff >= 0;
  const text = before ? `${up ? '+' : ''}${Math.round((diff / before) * 100)}%` : 'new';
  return (
    <View style={[s.delta, { backgroundColor: up ? 'rgba(45,206,137,0.22)' : 'rgba(245,54,92,0.22)' }]}>
      <Ionicons name={up ? 'arrow-up' : 'arrow-down'} size={10} color="#FFFFFF" />
      <Text style={s.deltaText}>{text}{unit}</Text>
    </View>
  );
}

// ── activity by hour: one measure, one colour, peak labelled ──
function HourlyChart({ hourly }: { hourly: number[] }) {
  const [width, setWidth] = useState(0);
  const H = 96, AXIS = 18, GAP = 3;
  const top = max(hourly) || 0;
  const y = scaleLinear().domain([0, Math.max(1, top)]).range([0, H - 16]);
  const bw = width > 0 ? (width - GAP * 23) / 24 : 0;
  const peak = top > 0 ? hourly.indexOf(top) : -1;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={H + AXIS}>
          {hourly.map((v, h) => {
            const x = h * (bw + GAP), bh = v > 0 ? Math.max(3, y(v)) : 2;
            return (
              <Rect key={h} x={x} y={H - bh} width={bw} height={bh} rx={Math.min(3, bw / 2)}
                fill={v > 0 ? A.indigo : A.divider} opacity={v > 0 && h !== peak ? 0.55 : 1} />
            );
          })}
          {peak >= 0 ? (
            <SvgText x={Math.min(width - 4, Math.max(4, peak * (bw + GAP) + bw / 2))} y={H - y(top) - 5} fontSize={10.5} fontWeight="800" fill={A.title}
              textAnchor={peak < 3 ? 'start' : peak > 20 ? 'end' : 'middle'}>{top}</SvgText>
          ) : null}
          {[0, 6, 12, 18].map((h) => (
            <SvgText key={h} x={h * (bw + GAP)} y={H + 14} fontSize={10} fill={A.muted}>{hourLabel(h)}</SvgText>
          ))}
          <SvgText x={width} y={H + 14} fontSize={10} fill={A.muted} textAnchor="end">11 pm</SvgText>
        </Svg>
      ) : <View style={{ height: H + AXIS }} />}
    </View>
  );
}

// ── one player on the day list ───────────────────────────
function DayPlayerRow({ p, rank, maxSeconds, last, onPress }: { p: any; rank: number; maxSeconds: number; last: boolean; onPress: () => void }) {
  const share = maxSeconds > 0 ? p.seconds / maxSeconds : 0;
  const shown = p.games.slice(0, 4);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.prow, !last && s.divider, pressed && { backgroundColor: A.soft }]}
      accessibilityRole="button" accessibilityLabel={`${p.name}, ${hm(p.seconds)} played. Open play history`}>
      <View style={s.prowTop}>
        <View>
          <Initials name={p.name} size={44} tone={rank <= 3 ? 'gold' : 'primary'} />
          <View style={[s.rankDot, rank <= 3 && { backgroundColor: A.gold }]}><Text style={s.rankDotText}>{rank}</Text></View>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.title} numberOfLines={1}>{p.name}</Text>
          <Text style={s.sub} numberOfLines={1}>@{p.username || '—'}{p.phone ? `  ·  ${p.phone}` : ''}</Text>
          {p.email ? <Text style={s.sub} numberOfLines={1}>{p.email}</Text> : null}
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={s.timeBig}>{hm(p.seconds)}</Text>
          <Text style={s.timeLabel}>time spent</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={A.muted} />
      </View>

      <View style={s.track}><View style={[s.fill, { width: `${Math.max(3, share * 100)}%` }]} /></View>

      <View style={s.prowBottom}>
        <View style={s.icons}>
          {shown.map((g: any, i: number) => (
            <View key={g.slug} style={[s.iconWrap, i > 0 && { marginLeft: -6 }]}><GameIcon slug={g.slug} size={22} /></View>
          ))}
          {p.games.length > shown.length ? <Text style={s.moreGames}>+{p.games.length - shown.length}</Text> : null}
        </View>
        <View style={s.pills}>
          <Badge label={`${p.plays} play${p.plays === 1 ? '' : 's'}`} tone="primary" />
          <Badge label={`+${fmt(p.coins)}`} tone="gold" icon="ellipse" />
          <Badge label={`Best ${fmt(p.best_score)}`} tone="default" />
        </View>
      </View>
      <Text style={s.window}>
        <Feather name="clock" size={11} color={A.muted} /> {clock(p.first_at)} – {clock(p.last_at)}
        {p.goals_met ? `  ·  ${p.goals_met} goal${p.goals_met === 1 ? '' : 's'} met` : ''}  ·  holds {fmt(p.wallet_coins)} coins
      </Text>
    </Pressable>
  );
}

type DaySort = 'time' | 'coins' | 'plays' | 'score' | 'recent';

export function DayPlayView({ api }: { api: AdminApi }) {
  const today = todayYmd();
  const [date, setDate] = useState(today);
  const [sort, setSort] = useState<DaySort>('time');
  const [search, setSearch] = useState('');
  const [cal, setCal] = useState(false);
  const [tick, setTick] = useState(0);
  const [d, setD] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<any>(null);
  const q = useDebounced(search);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError('');
    api(`/api/admin/games/day/?date=${date}&sort=${sort}&search=${encodeURIComponent(q)}`)
      .then((r) => {
        if (!live) return;
        if (r.ok) setD(r.data);
        else setError(r.data?.error || 'Could not load this day.');
      })
      .catch(() => live && setError('Check your connection and try again.'))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [api, date, sort, q, tick]);

  const players: any[] = d?.date === date ? d.players : [];
  const sm = d?.date === date ? d.summary : null;
  const maxSeconds = max(players, (p) => p.seconds as number) || 0;
  const peakHour = d?.hourly ? d.hourly.indexOf(max(d.hourly) || -1) : -1;

  return (
    <>
      {/* date bar */}
      <AdminCard style={s.dateCard}>
        <Pressable onPress={() => setDate(shift(date, -1))} style={s.navBtn} hitSlop={6} accessibilityLabel="Previous day">
          <Feather name="chevron-left" size={20} color={A.title} />
        </Pressable>
        <Pressable onPress={() => datePicker() && setCal(true)} style={s.dateMid} accessibilityLabel="Pick a day">
          <Text style={s.dateKicker}>{date === today ? 'TODAY' : date === shift(today, -1) ? 'YESTERDAY' : 'PLAY DAY'}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="calendar" size={15} color={A.indigo} />
            <Text style={s.dateMain} numberOfLines={1}>{longDay(date)}</Text>
          </View>
        </Pressable>
        <Pressable onPress={() => date < today && setDate(shift(date, 1))} style={[s.navBtn, date >= today && { opacity: 0.3 }]} hitSlop={6} accessibilityLabel="Next day">
          <Feather name="chevron-right" size={20} color={A.title} />
        </Pressable>
      </AdminCard>
      <CalendarPopup open={cal} value={date} max={today} onPick={setDate} onClose={() => setCal(false)} />
      <View style={s.quickRow}>
        {[{ k: today, l: 'Today' }, { k: shift(today, -1), l: 'Yesterday' }, { k: shift(today, -2), l: shortDay(shift(today, -2)) }, { k: shift(today, -3), l: shortDay(shift(today, -3)) }].map((o) => (
          <Pressable key={o.k} onPress={() => setDate(o.k)} style={[s.chip, date === o.k && s.chipOn]}>
            <Text style={[s.chipText, date === o.k && { color: A.indigo }]}>{o.l}</Text>
          </Pressable>
        ))}
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => setTick((t) => t + 1)} style={s.refresh} accessibilityLabel="Refresh">
          {loading ? <ActivityIndicator size="small" color={A.indigo} /> : <Feather name="refresh-cw" size={15} color={A.indigo} />}
        </Pressable>
      </View>

      {error ? (
        <AdminCard><EmptyState icon="cloud-offline-outline" tone="danger" title="Couldn't load" text={error} /></AdminCard>
      ) : !sm ? (
        <SkeletonList rows={4} />
      ) : (
        <>
          {/* hero summary */}
          <LinearGradient colors={['#5E72E4', '#825EE4']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
            <View style={s.heroTop}>
              <View style={{ flex: 1 }}>
                <Text style={s.heroKicker}>{date === today ? 'Players today' : date === shift(today, -1) ? 'Players yesterday' : `Players on ${dayName(date)}`}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={s.heroBig}>{fmt(sm.players)}</Text>
                  <Delta now={sm.players} before={d.previous.players} />
                </View>
              </View>
              {sm.top_game ? (
                <View style={s.topGame}>
                  <GameIcon slug={sm.top_game.slug} size={34} />
                  <View style={{ maxWidth: 110 }}>
                    <Text style={s.topGameKicker}>MOST PLAYED</Text>
                    <Text style={s.topGameName} numberOfLines={1}>{sm.top_game.name}</Text>
                    <Text style={s.topGameKicker}>{fmt(sm.top_game.plays)} plays</Text>
                  </View>
                </View>
              ) : null}
            </View>
            <View style={s.heroStats}>
              {[
                { l: 'Time played', v: hm(sm.seconds), now: sm.seconds, b: d.previous.seconds },
                { l: 'Plays', v: fmt(sm.plays), now: sm.plays, b: d.previous.plays },
                { l: 'Coins given', v: fmt(sm.coins), now: sm.coins, b: d.previous.coins },
              ].map((x, i) => (
                <View key={x.l} style={[s.heroStat, i > 0 && s.heroStatSep]}>
                  <Text style={s.heroStatVal} numberOfLines={1} adjustsFontSizeToFit>{x.v}</Text>
                  <Text style={s.heroStatLabel}>{x.l}</Text>
                </View>
              ))}
            </View>
            <Text style={s.heroFoot}>
              {sm.players ? `Avg ${hm(sm.seconds / sm.players)} per player · ${fmt(sm.goals_met)} goals met · ` : ''}
              Previous day: {fmt(d.previous.players)} players, {hm(d.previous.seconds)}
            </Text>
          </LinearGradient>

          {sm.plays > 0 ? (
            <AdminCard style={{ marginTop: 12 }}>
              <View style={s.cardHead}>
                <Text style={s.cardTitle}>Plays by hour</Text>
                {peakHour >= 0 ? <Badge label={`Peak ${hourLabel(peakHour)}`} tone="primary" icon="flash" /> : null}
              </View>
              <HourlyChart hourly={d.hourly} />
            </AdminCard>
          ) : null}

          <SectionLabel title={`Who played (${players.length}${d.truncated ? '+' : ''})`} />
          <SearchBar value={search} onChangeText={setSearch} placeholder="Search name, username, email or phone" />
          <View style={{ height: 10 }} />
          <Segmented<DaySort> value={sort} onChange={setSort}
            options={[{ key: 'time', label: 'Time spent' }, { key: 'coins', label: 'Coins' }, { key: 'plays', label: 'Plays' }, { key: 'score', label: 'Best score' }, { key: 'recent', label: 'Recent' }]} />
          <View style={{ height: 12 }} />
          {players.length === 0 ? (
            <AdminCard>
              <EmptyState icon="game-controller-outline" title={q ? 'No matching players' : 'Nobody played on this day'}
                text={q ? 'Try another name, username, email or phone.' : 'Pick another day with the arrows or the calendar.'} />
            </AdminCard>
          ) : (
            <AdminCard padded={false} style={loading ? { opacity: 0.6 } : undefined}>
              {players.map((p, i) => (
                <DayPlayerRow key={p.id} p={p} rank={i + 1} maxSeconds={maxSeconds} last={i === players.length - 1} onPress={() => setOpen(p)} />
              ))}
            </AdminCard>
          )}
          {d.truncated ? <Text style={s.note}>Showing the first 500 players. Search to find someone specific.</Text> : null}
        </>
      )}

      <PlayerHistorySheet api={api} player={open} day={date} onClose={() => setOpen(null)} />
    </>
  );
}

// ── player history sheet ─────────────────────────────────
type RangeKey = 'day' | 'today' | '7' | '30' | 'month' | 'all' | 'custom';

function rangeFor(key: RangeKey, day: string): [string, string] | null {
  const t = todayYmd();
  switch (key) {
    case 'day': return [day, day];
    case 'today': return [t, t];
    case '7': return [shift(t, -6), t];
    case '30': return [shift(t, -29), t];
    case 'month': {
      const n = new Date();
      return [ymd(new Date(n.getFullYear(), n.getMonth(), 1)), t];
    }
    default: return null;
  }
}

/** Time played per day. Shows every day of a short range, otherwise the latest 21 active days. */
function DailyChart({ daily, from, to, onPick }: { daily: any[]; from: string | null; to: string | null; onPick: (d: string) => void }) {
  const [width, setWidth] = useState(0);
  const days = useMemo(() => {
    const by = new Map<string, any>(daily.map((x) => [x.date, x]));
    if (from && to && daysBetween(from, to) <= 31) {
      const out = [];
      for (let d = from; d <= to; d = shift(d, 1)) out.push(by.get(d) || { date: d, seconds: 0, plays: 0, coins: 0 });
      return out;
    }
    return daily.slice(0, 21).reverse();
  }, [daily, from, to]);
  if (days.length < 2) return null;
  const H = 110, AXIS = 18, GAP = days.length > 20 ? 2 : 4;
  const top = max(days, (x: any) => x.seconds as number) || 0;
  const y = scaleLinear().domain([0, Math.max(1, top)]).range([0, H - 18]);
  const bw = width > 0 ? Math.max(3, (width - GAP * (days.length - 1)) / days.length) : 0;
  const best = days.findIndex((x: any) => x.seconds === top && top > 0);
  const every = Math.ceil(days.length / 7);
  return (
    <AdminCard style={{ marginTop: 12 }}>
      <View style={s.cardHead}>
        <Text style={s.cardTitle}>Time played per day</Text>
        <Text style={s.sub}>Tap a bar to see that day</Text>
      </View>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <Svg width={width} height={H + AXIS}>
            {days.map((x: any, i: number) => {
              const bh = x.seconds > 0 ? Math.max(3, y(x.seconds)) : 2;
              const bx = i * (bw + GAP);
              return (
                <React.Fragment key={x.date}>
                  <Rect x={bx} y={0} width={bw} height={H} fill="transparent" onPress={() => x.plays > 0 && onPick(x.date)} />
                  <Rect x={bx} y={H - bh} width={bw} height={bh} rx={Math.min(3, bw / 2)} fill={x.seconds > 0 ? A.purple : A.divider}
                    opacity={x.seconds > 0 && i !== best ? 0.6 : 1} onPress={() => x.plays > 0 && onPick(x.date)} />
                  {i % every === 0 || i === days.length - 1 ? (
                    <SvgText x={bx + bw / 2} y={H + 14} fontSize={9.5} fill={A.muted} textAnchor="middle">{parse(x.date).getDate()}</SvgText>
                  ) : null}
                </React.Fragment>
              );
            })}
            {best >= 0 ? (
              <SvgText x={Math.min(width - 2, Math.max(2, best * (bw + GAP) + bw / 2))} y={H - y(top) - 5} fontSize={10.5} fontWeight="800" fill={A.title}
                textAnchor={best < 2 ? 'start' : best > days.length - 3 ? 'end' : 'middle'}>{hm(top)}</SvgText>
            ) : null}
          </Svg>
        ) : <View style={{ height: H + AXIS }} />}
      </View>
    </AdminCard>
  );
}

function PlayLine({ p, last }: { p: any; last: boolean }) {
  return (
    <View style={[s.playRow, !last && s.divider]}>
      <GameIcon slug={p.game} size={38} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.title} numberOfLines={1}>{p.game_name}</Text>
        <Text style={s.sub} numberOfLines={1}>{clock(p.at)} · Stage {p.stage} · {hm(p.duration)}</Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Text style={s.score}>{fmt(p.score)}</Text>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {p.goal_met ? <Badge label="Goal" tone="success" icon="flag" /> : null}
          <Badge label={p.coins > 0 ? `+${p.coins}` : '0'} tone={p.coins > 0 ? 'gold' : 'default'} icon="ellipse" />
        </View>
      </View>
    </View>
  );
}

export function PlayerHistorySheet({ api, player, day, onClose }: { api: AdminApi; player: any | null; day: string; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const today = todayYmd();
  const [range, setRange] = useState<RangeKey>('all');
  const [from, setFrom] = useState(day);
  const [to, setTo] = useState(day);
  const [game, setGame] = useState('');

  useEffect(() => {
    if (player) {
      setRange('all');
      setGame('');
      setFrom(day);
      setTo(day);
    }
  }, [player, day]);

  const span = range === 'custom' ? [from, to] : rangeFor(range, day);
  const url = player
    ? `/api/admin/games/players/${player.id}/plays/?game=${game}${span ? `&from=${span[0]}&to=${span[1]}` : ''}`
    : null;
  const list = usePaged(api, url, 'plays');
  const m = list.meta;
  const ready = !!m && m.user?.id === player?.id;

  const groups = useMemo(() => {
    const out: { date: string; plays: any[] }[] = [];
    for (const p of list.rows) {
      const d = p.date || ymd(new Date(p.at));
      if (!out.length || out[out.length - 1].date !== d) out.push({ date: d, plays: [] });
      out[out.length - 1].plays.push(p);
    }
    return out;
  }, [list.rows]);
  const dayInfo = useMemo(() => new Map<string, any>((m?.daily || []).map((x: any) => [x.date, x])), [m]);

  const pickDay = (d: string) => {
    setFrom(d);
    setTo(d);
    setRange('custom');
  };
  const rangeText = span
    ? span[0] === span[1] ? longDay(span[0]) : `${shortDay(span[0])} – ${shortDay(span[1])} · ${daysBetween(span[0], span[1])} days`
    : m?.first_played ? `All time · since ${shortDay(m.first_played)} ${parse(m.first_played).getFullYear()}` : 'All time';

  const u = ready ? m.user : player;
  const t = ready ? m.totals : null;
  const RANGES: { key: RangeKey; label: string }[] = [
    { key: 'all', label: 'All time' },
    ...(day !== today ? [{ key: 'day' as RangeKey, label: shortDay(day) }] : []),
    { key: 'today', label: 'Today' },
    { key: '7', label: '7 days' },
    { key: '30', label: '30 days' },
    { key: 'month', label: 'This month' },
    { key: 'custom', label: 'Custom' },
  ];

  return (
    <Modal visible={!!player} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.overlay}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View style={s.sheet}>
          <LinearGradient colors={['#172B4D', '#3B3F8F', '#5E72E4']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.sheetHead}>
            <View style={s.handle} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={s.avatarRing}><Initials name={u?.name} size={52} /></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.headName} numberOfLines={1}>{u?.name || 'Player'}</Text>
                <Text style={s.headSub} numberOfLines={1}>@{u?.username || '—'}</Text>
              </View>
              <Pressable onPress={onClose} hitSlop={10} style={s.close} accessibilityLabel="Close">
                <Feather name="x" size={18} color="#FFFFFF" />
              </Pressable>
            </View>
            <View style={s.contactRow}>
              {u?.phone ? <View style={s.contact}><Feather name="phone" size={12} color="#DDE3FF" /><Text style={s.contactText}>{u.phone}</Text></View> : null}
              {u?.email ? <View style={s.contact}><Feather name="mail" size={12} color="#DDE3FF" /><Text style={s.contactText} numberOfLines={1}>{u.email}</Text></View> : null}
              {ready && m.user.joined ? <View style={s.contact}><Feather name="user-plus" size={12} color="#DDE3FF" /><Text style={s.contactText}>Joined {shortDay(ymd(new Date(m.user.joined)))}</Text></View> : null}
            </View>
            {ready ? (
              <View style={s.headStats}>
                <View style={s.headStat}><Text style={s.headStatVal}>{fmt(m.wallet.coins)}</Text><Text style={s.headStatLabel}>coins held</Text></View>
                <View style={[s.headStat, s.headStatSep]}><Text style={s.headStatVal}>{fmt(m.wallet.lifetime_coins)}</Text><Text style={s.headStatLabel}>earned ever</Text></View>
                <View style={[s.headStat, s.headStatSep]}><Text style={s.headStatVal}>{m.last_played ? dayName(m.last_played) : '—'}</Text><Text style={s.headStatLabel}>last played</Text></View>
              </View>
            ) : null}
          </LinearGradient>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 28 }} showsVerticalScrollIndicator={false}>
            {/* filters */}
            <AdminCard>
              <View style={s.cardHead}>
                <Text style={s.cardTitle}>Date filter</Text>
                <Ionicons name="options-outline" size={18} color={A.muted} />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {RANGES.map((r) => (
                  <Pressable key={r.key} onPress={() => setRange(r.key)} style={[s.chip, range === r.key && s.chipOn]}>
                    <Text style={[s.chipText, range === r.key && { color: A.indigo }]}>{r.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              {range === 'custom' ? (
                <>
                  <DateField label="From" value={from} max={today} onChange={(v) => { setFrom(v); if (v > to) setTo(v); }} />
                  <DateField label="To" value={to} min={from} max={today} onChange={(v) => { setTo(v); if (v < from) setFrom(v); }} />
                </>
              ) : null}
              <View style={s.rangeLine}>
                <Ionicons name="calendar-outline" size={14} color={A.indigo} />
                <Text style={s.rangeText}>{rangeText}</Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 12 }}>
                {[{ slug: '', name: 'All games' }, ...GAMES].map((g) => (
                  <Pressable key={g.slug || 'all'} onPress={() => setGame(g.slug)} style={[s.gameChip, game === g.slug && s.chipOn]}>
                    {g.slug ? <GameIcon slug={g.slug} size={18} /> : <Ionicons name="apps" size={14} color={game === '' ? A.indigo : A.text} />}
                    <Text style={[s.chipText, game === g.slug && { color: A.indigo }]}>{g.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </AdminCard>

            {list.error ? (
              <AdminCard style={{ marginTop: 12 }}><EmptyState icon="alert-circle-outline" tone="danger" title="Couldn't load" text={list.error} /></AdminCard>
            ) : !ready ? (
              <ActivityIndicator color={A.indigo} style={{ marginTop: 40 }} />
            ) : (
              <View style={list.loading && list.rows.length ? { opacity: 0.6 } : undefined}>
                <View style={[s.grid, { marginTop: 12 }]}>
                  <StatTile style={s.cell} label="Time played" value={hm(t.seconds)} icon="time" colors={['#5E72E4', '#825EE4']}
                    foot={`${t.days_active} day${t.days_active === 1 ? '' : 's'} active`} />
                  <StatTile style={s.cell} label="Plays" value={fmt(t.plays)} icon="game-controller" colors={['#11CDEF', '#1171EF']}
                    foot={`${fmt(t.goals_met)} goals met`} />
                  <StatTile style={s.cell} label="Coins earned" value={fmt(t.coins)} icon="ellipse" colors={['#F5A524', '#F5C451']}
                    foot={t.days_active ? `~${fmt(Math.round(t.coins / t.days_active))} per day` : 'in this range'} />
                  <StatTile style={s.cell} label="Best score" value={fmt(t.best_score)} icon="trophy" colors={['#2DCE89', '#2DCECC']}
                    foot={`avg ${fmt(t.avg_score)}`} />
                </View>

                <DailyChart daily={m.daily} from={span?.[0] ?? null} to={span?.[1] ?? null} onPick={pickDay} />

                {m.games.length > 1 && !game ? (
                  <>
                    <SectionLabel title="By game" />
                    <AdminCard padded={false}>
                      {m.games.map((g: any, i: number) => (
                        <Pressable key={g.slug} onPress={() => setGame(g.slug)} style={({ pressed }) => [s.playRow, i < m.games.length - 1 && s.divider, pressed && { backgroundColor: A.soft }]}>
                          <GameIcon slug={g.slug} size={34} />
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={s.title} numberOfLines={1}>{g.name}</Text>
                            <Text style={s.sub}>{fmt(g.plays)} plays · {hm(g.seconds)}</Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={s.scoreSm}>Best {fmt(g.best_score)}</Text>
                            <Text style={[s.sub, { color: A.gold, fontWeight: '800' }]}>+{fmt(g.coins)} coins</Text>
                          </View>
                        </Pressable>
                      ))}
                    </AdminCard>
                  </>
                ) : null}

                <SectionLabel title="Play history" right={<Text style={s.sub}>{fmt(t.plays)} plays</Text>} />
                {groups.length === 0 ? (
                  <AdminCard><EmptyState icon="game-controller-outline" title="No plays in this range" text="Try a wider date range or another game." /></AdminCard>
                ) : (
                  groups.map((g) => {
                    const info = dayInfo.get(g.date);
                    return (
                      <View key={g.date} style={{ marginBottom: 12 }}>
                        <View style={s.dayHead}>
                          <View style={s.dayBadge}>
                            <Text style={s.dayBadgeNum}>{parse(g.date).getDate()}</Text>
                            <Text style={s.dayBadgeMon}>{parse(g.date).toLocaleDateString('en-IN', { month: 'short' }).toUpperCase()}</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={s.dayTitle}>{dayName(g.date)}</Text>
                            {info ? <Text style={s.sub}>{info.plays} plays · {hm(info.seconds)} · best {fmt(info.best_score)}</Text> : null}
                          </View>
                          {info ? <Badge label={`+${fmt(info.coins)} coins`} tone="gold" icon="ellipse" /> : null}
                        </View>
                        <AdminCard padded={false}>
                          {g.plays.map((p, i) => <PlayLine key={p.id} p={p} last={i === g.plays.length - 1} />)}
                        </AdminCard>
                      </View>
                    );
                  })
                )}
                {list.more ? (
                  <Pressable onPress={list.loadMore} disabled={list.loading} style={s.more}>
                    {list.loading ? <ActivityIndicator color={A.indigo} /> : <Text style={s.moreText}>Load older plays</Text>}
                  </Pressable>
                ) : null}
                <Text style={s.note}>Coins per day include the play-time bonus; coins on each play are what that play earned.</Text>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  // date bar
  dateCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 },
  navBtn: { width: 42, height: 42, borderRadius: 12, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border, alignItems: 'center', justifyContent: 'center' },
  dateMid: { flex: 1, alignItems: 'center' },
  dateKicker: { color: A.indigo, fontSize: 10.5, fontWeight: '900', letterSpacing: 1.2 },
  dateMain: { color: A.title, fontSize: 15, fontWeight: '800', marginTop: 2 },
  quickRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, marginBottom: 12 },
  refresh: { width: 34, height: 34, borderRadius: 17, backgroundColor: A.card, borderWidth: 1, borderColor: A.border, alignItems: 'center', justifyContent: 'center' },

  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: A.card, borderWidth: 1, borderColor: A.border },
  chipOn: { borderColor: A.indigo, backgroundColor: '#EEF0FD' },
  chipText: { color: A.text, fontSize: 12, fontWeight: '700' },
  gameChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 6, paddingRight: 12, paddingVertical: 5, borderRadius: 16, backgroundColor: A.card, borderWidth: 1, borderColor: A.border },

  // hero
  hero: { borderRadius: 18, padding: 18, shadowColor: '#5E72E4', shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroKicker: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase' },
  heroBig: { color: '#FFFFFF', fontSize: 40, fontWeight: '900', fontVariant: ['tabular-nums'] },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10 },
  deltaText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  topGame: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.14)' },
  topGameKicker: { color: 'rgba(255,255,255,0.75)', fontSize: 9.5, fontWeight: '800', letterSpacing: 0.4 },
  topGameName: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' },
  heroStats: { flexDirection: 'row', marginTop: 16, paddingVertical: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.12)' },
  heroStat: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  heroStatSep: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.22)' },
  heroStatVal: { color: '#FFFFFF', fontSize: 19, fontWeight: '900', fontVariant: ['tabular-nums'] },
  heroStatLabel: { color: 'rgba(255,255,255,0.78)', fontSize: 11, fontWeight: '700', marginTop: 2 },
  heroFoot: { color: 'rgba(255,255,255,0.8)', fontSize: 11.5, marginTop: 12, lineHeight: 16 },

  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  cardTitle: { color: A.title, fontSize: 15, fontWeight: '800' },

  // day player row
  prow: { paddingHorizontal: 16, paddingVertical: 14 },
  prowTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rankDot: { position: 'absolute', right: -4, bottom: -4, minWidth: 20, height: 20, paddingHorizontal: 4, borderRadius: 10, backgroundColor: A.indigo, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  rankDotText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  timeBig: { color: A.indigo, fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  timeLabel: { color: A.muted, fontSize: 10.5, fontWeight: '700' },
  track: { height: 6, borderRadius: 3, backgroundColor: A.divider, marginTop: 12, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: A.indigo },
  prowBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 10 },
  icons: { flexDirection: 'row', alignItems: 'center' },
  iconWrap: { borderRadius: 7, borderWidth: 2, borderColor: '#FFFFFF' },
  moreGames: { color: A.muted, fontSize: 11.5, fontWeight: '800', marginLeft: 4 },
  pills: { flexDirection: 'row', gap: 5, flexShrink: 1, flexWrap: 'wrap', justifyContent: 'flex-end' },
  window: { color: A.muted, fontSize: 11.5, marginTop: 8 },

  title: { color: A.title, fontSize: 14, fontWeight: '800' },
  sub: { color: A.muted, fontSize: 12, marginTop: 1 },
  score: { color: A.title, fontSize: 17, fontWeight: '900', fontVariant: ['tabular-nums'] },
  scoreSm: { color: A.title, fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  note: { color: A.muted, fontSize: 11.5, lineHeight: 16, marginTop: 10 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },

  // sheet
  overlay: { flex: 1, backgroundColor: 'rgba(15,30,61,0.55)' },
  sheet: { height: '94%', backgroundColor: A.page, borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden' },
  sheetHead: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 16 },
  handle: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)', marginBottom: 12 },
  avatarRing: { padding: 3, borderRadius: 32, backgroundColor: '#FFFFFF' },
  headName: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  headSub: { color: 'rgba(255,255,255,0.78)', fontSize: 13, marginTop: 1 },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)' },
  contactRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  contact: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)' },
  contactText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600', flexShrink: 1 },
  headStats: { flexDirection: 'row', marginTop: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.1)' },
  headStat: { flex: 1, alignItems: 'center' },
  headStatSep: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.2)' },
  headStatVal: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  headStatLabel: { color: 'rgba(255,255,255,0.72)', fontSize: 10.5, fontWeight: '700', marginTop: 1 },

  rangeLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: A.divider },
  rangeText: { color: A.title, fontSize: 12.5, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cell: { flexBasis: '47%', flexGrow: 1 },

  playRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11 },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8, marginTop: 4 },
  dayBadge: { width: 42, height: 42, borderRadius: 12, backgroundColor: A.card, borderWidth: 1, borderColor: A.border, alignItems: 'center', justifyContent: 'center' },
  dayBadgeNum: { color: A.title, fontSize: 16, fontWeight: '900', lineHeight: 18 },
  dayBadgeMon: { color: A.indigo, fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  dayTitle: { color: A.title, fontSize: 14, fontWeight: '800' },
  more: { paddingVertical: 14, alignItems: 'center', borderRadius: 14, backgroundColor: A.card, borderWidth: 1, borderColor: A.border },
  moreText: { color: A.indigo, fontWeight: '800', fontSize: 13 },
});
