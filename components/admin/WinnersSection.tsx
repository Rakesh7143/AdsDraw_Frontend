// Admin › Winners: real prize winners with a date range (all time by default, single day,
// presets or custom from/to), search, filters (credit status, winning number, prize range,
// repeat winners), sorting, and three views: Winners · By draw · Top winners.
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { DateField, pretty, PRESETS, todayYmd } from './DateControls';
import { useDebounced, usePaged } from './hooks';
import Sheet, { AdminApi } from './Sheet';
import { A, AdminCard, Badge, Btn, EmptyState, Initials, inr, SearchBar, Segmented, SkeletonList } from './ui';
import UserDetailSheet from './UserDetailSheet';

type View_ = 'list' | 'draws' | 'top';
type RangeKey = 'all' | 'day' | 'today' | 'yesterday' | '7' | '30' | 'month' | 'lastmonth' | 'custom';
type Status = 'all' | 'credited' | 'pending';
type Sort = 'newest' | 'oldest' | 'prize_high' | 'prize_low' | 'name';
type Filters = { number: string; min: string; max: string; repeat: boolean; sort: Sort };

const RANGES: { key: RangeKey; label: string; icon?: string }[] = [
  { key: 'all', label: 'All time', icon: 'infinite' },
  { key: 'day', label: 'Pick a day', icon: 'calendar' },
  ...PRESETS.map((p) => ({ key: p.key as RangeKey, label: p.label })),
  { key: 'custom', label: 'Custom range', icon: 'options' },
];
const SORTS: { key: Sort; label: string; icon: string }[] = [
  { key: 'newest', label: 'Newest', icon: 'arrow-down' },
  { key: 'oldest', label: 'Oldest', icon: 'arrow-up' },
  { key: 'prize_high', label: 'Biggest prize', icon: 'trending-up' },
  { key: 'prize_low', label: 'Smallest prize', icon: 'trending-down' },
  { key: 'name', label: 'Name', icon: 'text' },
];
const NO_FILTERS: Filters = { number: '', min: '', max: '', repeat: false, sort: 'newest' };

const short = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
const dayName = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); };

export default function WinnersSection({ api, onChanged }: { api: AdminApi; onChanged: () => void }) {
  const [view, setView] = useState<View_>('list');
  const [rangeKey, setRangeKey] = useState<RangeKey>('all');
  const [day, setDay] = useState(todayYmd());
  const [custom, setCustom] = useState<[string, string]>(PRESETS.find((p) => p.key === '30')!.range());
  const [status, setStatus] = useState<Status>('all');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openUser, setOpenUser] = useState<number | null>(null);

  const [from, to] = useMemo<[string, string] | [null, null]>(() => {
    if (rangeKey === 'all') return [null, null];
    if (rangeKey === 'day') return [day, day];
    if (rangeKey === 'custom') return custom;
    return PRESETS.find((p) => p.key === rangeKey)!.range();
  }, [rangeKey, day, custom]);

  const url = useMemo(() => {
    const p = new URLSearchParams({ view, status, sort: filters.sort });
    if (from) p.set('from', from);
    if (to) p.set('to', to);
    if (q) p.set('search', q);
    if (filters.number) p.set('number', filters.number);
    if (filters.min) p.set('min_prize', filters.min);
    if (filters.max) p.set('max_prize', filters.max);
    if (filters.repeat) p.set('repeat', '1');
    return `/api/admin/winners/?${p.toString()}`;
  }, [view, status, filters, from, to, q]);
  const paged = usePaged(api, url, 'items');
  const { meta, more, loading, error, loadMore, reload } = paged;
  // rows of the previous view stay until the new page arrives: never render them in the wrong layout
  const rows = meta?.view === view ? paged.rows : [];
  const sum = meta?.summary;

  const rangeText = rangeKey === 'all' ? 'All time' : from === to ? pretty(from!) : `${short(from!)} – ${short(to!)}`;
  const chips: { key: string; label: string; clear: () => void }[] = [];
  if (filters.number) chips.push({ key: 'n', label: `Number #${filters.number}`, clear: () => setFilters((f) => ({ ...f, number: '' })) });
  if (filters.min || filters.max) chips.push({ key: 'p', label: `Prize ${filters.min ? inr(filters.min) : '₹0'} – ${filters.max ? inr(filters.max) : 'any'}`, clear: () => setFilters((f) => ({ ...f, min: '', max: '' })) });
  if (filters.repeat) chips.push({ key: 'r', label: 'Repeat winners', clear: () => setFilters((f) => ({ ...f, repeat: false })) });
  if (filters.sort !== 'newest' && view === 'list') chips.push({ key: 's', label: `Sort: ${SORTS.find((x) => x.key === filters.sort)?.label}`, clear: () => setFilters((f) => ({ ...f, sort: 'newest' })) });
  const filterCount = chips.length;

  return (
    <>
      {/* view switch */}
      <View style={s.tabs}>
        {([['list', 'Winners', 'trophy'], ['draws', 'By draw', 'calendar'], ['top', 'Top winners', 'podium']] as const).map(([k, l, ic]) => {
          const on = view === k;
          return (
            <Pressable key={k} onPress={() => setView(k)} style={[s.tab, on && s.tabOn]}>
              <Ionicons name={ic} size={14} color={on ? '#FFFFFF' : A.muted} />
              <Text style={[s.tabText, on && { color: '#FFFFFF' }]}>{l}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* date range */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.ranges}>
        {RANGES.map((r) => {
          const on = rangeKey === r.key;
          return (
            <Pressable key={r.key} onPress={() => setRangeKey(r.key)} style={[s.range, on && s.rangeOn]}>
              {r.icon ? <Ionicons name={r.icon as any} size={12} color={on ? '#FFFFFF' : A.indigo} /> : null}
              <Text style={[s.rangeText, on && { color: '#FFFFFF' }]}>{r.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {rangeKey === 'day' ? (
        <AdminCard style={{ marginBottom: 10, paddingTop: 4 }}>
          <DateField label="Draw date" value={day} max={todayYmd()} onChange={setDay} />
        </AdminCard>
      ) : rangeKey === 'custom' ? (
        <AdminCard style={{ marginBottom: 10, paddingTop: 4 }}>
          <DateField label="From" value={custom[0]} max={todayYmd()} onChange={(v) => setCustom(([, t]) => [v, t < v ? v : t])} />
          <DateField label="To" value={custom[1]} min={custom[0]} max={todayYmd()} onChange={(v) => setCustom(([f]) => [f, v])} />
        </AdminCard>
      ) : null}

      {/* search + filters */}
      <View style={s.searchRow}>
        <View style={{ flex: 1 }}><SearchBar value={search} onChangeText={setSearch} placeholder="Name, username, email or phone" /></View>
        <Pressable onPress={() => setFiltersOpen(true)} style={[s.filterBtn, filterCount ? s.filterBtnOn : null]} accessibilityLabel={`Filters${filterCount ? `, ${filterCount} active` : ''}`}>
          <Ionicons name="options" size={20} color={filterCount ? '#FFFFFF' : A.title} />
          {filterCount ? <View style={s.filterDot}><Text style={s.filterDotText}>{filterCount}</Text></View> : null}
        </Pressable>
      </View>
      <View style={{ height: 10 }} />
      <Segmented<Status> value={status} onChange={setStatus}
        options={[{ key: 'all', label: 'All' }, { key: 'credited', label: 'Credited' }, { key: 'pending', label: 'Not credited', count: sum && status === 'all' ? sum.pending : undefined }]} />
      {chips.length ? (
        <View style={s.activeChips}>
          {chips.map((c) => (
            <Pressable key={c.key} onPress={c.clear} style={s.activeChip}>
              <Text style={s.activeChipText}>{c.label}</Text>
              <Feather name="x" size={13} color={A.indigo} />
            </Pressable>
          ))}
          <Pressable onPress={() => setFilters(NO_FILTERS)}><Text style={s.clearAll}>Clear all</Text></Pressable>
        </View>
      ) : null}

      {/* summary */}
      <LinearGradient colors={['#7A4A00', '#D4A017', '#F5C54B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
        <View style={[s.circle, { width: 180, height: 180, right: -60, top: -80 }]} />
        <View style={s.heroTop}>
          <Text style={s.heroKicker}>{rangeText.toUpperCase()}</Text>
          {loading && sum ? <ActivityIndicator size="small" color="#FFFFFF" /> : null}
        </View>
        <Text style={s.heroBig}>{sum ? inr(sum.total_prize) : '—'}</Text>
        <Text style={s.heroSub}>paid to {sum?.winners ?? 0} winner{sum?.winners === 1 ? '' : 's'} · {sum?.unique_winners ?? 0} {sum?.unique_winners === 1 ? 'person' : 'people'}</Text>
        <View style={s.heroStats}>
          <HeroStat label="Draws won" value={sum ? `${sum.draws_with_winners}${sum.draws_announced ? `/${sum.draws_announced}` : ''}` : '—'} />
          <HeroStat label="Avg prize" value={sum ? inr(sum.avg_prize) : '—'} />
          <HeroStat label="Biggest" value={sum?.biggest ? inr(sum.biggest.amount) : '—'} />
        </View>
        {sum?.biggest ? <Text style={s.heroFoot}>🏆 Biggest win: @{sum.biggest.user} on {short(sum.biggest.date)}</Text> : null}
        {sum && sum.draws_without_winners ? <Text style={s.heroFoot}>{sum.draws_without_winners} draw(s) in this range had no real winner</Text> : null}
      </LinearGradient>
      {sum?.pending ? (
        <Pressable onPress={() => setStatus('pending')} style={s.pendingBar}>
          <Ionicons name="time" size={16} color="#C2410C" />
          <Text style={s.pendingText}>{sum.pending} prize{sum.pending === 1 ? '' : 's'} not credited yet ({inr(sum.pending_amount)})</Text>
          {status !== 'pending' ? <Text style={s.pendingLink}>Show</Text> : null}
        </Pressable>
      ) : null}

      {/* results */}
      <View style={{ height: 12 }} />
      {loading && !rows.length ? (
        <SkeletonList rows={5} />
      ) : error && !rows.length ? (
        <AdminCard>
          <EmptyState icon="cloud-offline-outline" title="Couldn’t load winners" text={error} tone="danger" />
          <Btn title="Try again" icon="refresh" variant="soft" onPress={reload} />
        </AdminCard>
      ) : rows.length === 0 && (loading || meta?.view !== view) ? (
        <SkeletonList rows={5} />
      ) : rows.length === 0 ? (
        <AdminCard>
          <EmptyState icon="trophy-outline" tone="warning" title={rangeKey === 'all' && !filterCount && !q && status === 'all' ? 'No winners yet' : 'No winners match'}
            text={rangeKey === 'day' ? `No real winner on ${pretty(day)}.` : 'Try another date range or clear some filters.'} />
          {filterCount || q || status !== 'all' ? <Btn title="Clear filters" variant="soft" icon="close-circle-outline" onPress={() => { setFilters(NO_FILTERS); setSearch(''); setStatus('all'); }} /> : null}
        </AdminCard>
      ) : view === 'draws' ? (
        rows.map((d: any) => (
          <AdminCard key={d.date} style={{ marginBottom: 10 }}>
            <View style={s.drawHead}>
              <LinearGradient colors={['#5E72E4', '#825EE4']} style={s.ball}><Text style={s.ballText}>{d.winning_number}</Text></LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{dayName(d.date)}</Text>
                <Text style={s.meta}>{d.winners} winner{d.winners === 1 ? '' : 's'} · pool {inr(d.prize_pool)} · {d.announced_by === 'auto' ? 'auto draw' : 'admin'}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[s.amount, { color: A.greenDark }]}>{inr(d.paid)}</Text>
                {d.pending ? <Badge label={`${d.pending} pending`} tone="warning" /> : <Badge label="Credited" tone="success" />}
              </View>
            </View>
            {d.share_of_pool !== null ? (
              <View style={s.shareRow}>
                <View style={s.track}><View style={[s.fill, { width: `${Math.min(100, Math.max(2, d.share_of_pool))}%` }]} /></View>
                <Text style={s.shareText}>{d.share_of_pool}% of pool</Text>
              </View>
            ) : null}
            <View style={s.nameChips}>
              {(d.names || []).map((n: string) => <View key={n} style={s.nameChip}><Text style={s.nameChipText}>@{n}</Text></View>)}
              {d.winners > d.names.length ? <Text style={s.meta}>+{d.winners - d.names.length} more</Text> : null}
            </View>
          </AdminCard>
        ))
      ) : view === 'top' ? (
        <AdminCard padded={false}>
          {rows.map((t: any, i: number) => {
            const max = rows[0]?.total || 1;
            const medal = t.rank === 1 ? '#F5A524' : t.rank === 2 ? '#ADB5BD' : t.rank === 3 ? '#CD7F32' : null;
            return (
              <Pressable key={t.user_id} onPress={() => setOpenUser(t.user_id)} style={({ pressed }) => [s.row, i < rows.length - 1 && s.divider, pressed && { backgroundColor: A.soft }]}>
                <View style={[s.rank, medal ? { backgroundColor: medal } : null]}>
                  <Text style={[s.rankText, medal ? { color: '#FFFFFF' } : null]}>{t.rank}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={s.nameRow}>
                    <Text style={s.name} numberOfLines={1}>{t.name}</Text>
                    {t.blocked ? <Badge label="Blocked" tone="danger" /> : null}
                  </View>
                  <Text style={s.meta}>@{t.username} · {t.wins} win{t.wins === 1 ? '' : 's'} · best {inr(t.best)} · last {short(t.last_win)}</Text>
                  <View style={[s.track, { marginTop: 6 }]}><View style={[s.fill, { width: `${Math.max(3, (t.total / max) * 100)}%`, backgroundColor: '#D4A017' }]} /></View>
                </View>
                <Text style={[s.amount, { color: A.greenDark }]}>{inr(t.total)}</Text>
              </Pressable>
            );
          })}
        </AdminCard>
      ) : (
        <AdminCard padded={false}>
          {rows.map((w: any, i: number) => (
            <Pressable key={w.id} onPress={() => setOpenUser(w.user_id)} style={({ pressed }) => [s.row, i < rows.length - 1 && s.divider, pressed && { backgroundColor: A.soft }]}>
              <View>
                {w.profile_pic ? <Image source={{ uri: w.profile_pic }} style={s.avatar} /> : <Initials name={w.name} size={46} tone="gold" />}
                <View style={s.numTag}><Text style={s.numTagText}>#{w.winning_number}</Text></View>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={s.nameRow}>
                  <Text style={s.name} numberOfLines={1}>{w.name}</Text>
                  {w.total_wins > 1 ? <Badge label={`${w.total_wins}× winner`} tone="gold" icon="repeat" /> : null}
                  {w.blocked ? <Badge label="Blocked" tone="danger" /> : null}
                </View>
                <Text style={s.meta} numberOfLines={1}>@{w.username} · {dayName(w.date)}</Text>
                <Text style={s.meta} numberOfLines={1}>
                  {w.co_winners ? `Shared with ${w.co_winners} other${w.co_winners === 1 ? '' : 's'}` : 'Sole winner'}
                  {w.share_of_pool !== null ? ` · ${w.share_of_pool}% of ${inr(w.prize_pool)} pool` : ''}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={[s.amount, { color: A.greenDark }]}>{inr(w.prize_amount, 2)}</Text>
                <Badge label={w.credited ? 'Credited' : 'Pending'} tone={w.credited ? 'success' : 'warning'} icon={w.credited ? 'checkmark-circle' : 'time'} />
              </View>
            </Pressable>
          ))}
        </AdminCard>
      )}
      {more ? (
        <Pressable onPress={loadMore} style={s.more} disabled={loading}>
          {loading ? <ActivityIndicator color={A.indigo} /> : <Text style={s.moreText}>Load more</Text>}
        </Pressable>
      ) : null}

      <FiltersSheet visible={filtersOpen} value={filters} view={view} onClose={() => setFiltersOpen(false)}
        onApply={(f) => { setFilters(f); setFiltersOpen(false); }} />
      <UserDetailSheet visible={openUser !== null} userId={openUser} api={api} onClose={() => setOpenUser(null)} onChanged={() => { onChanged(); reload(); }} />
    </>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.hsVal} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={s.hsLabel}>{label}</Text>
    </View>
  );
}

function FiltersSheet({ visible, value, view, onClose, onApply }: { visible: boolean; value: Filters; view: View_; onClose: () => void; onApply: (f: Filters) => void }) {
  const [f, setF] = useState<Filters>(value);
  React.useEffect(() => { if (visible) setF(value); }, [visible, value]);
  const num = (t: string, cap?: number) => { const v = t.replace(/[^0-9]/g, ''); return cap && v && Number(v) > cap ? String(cap) : v; };
  const bad = !!f.min && !!f.max && Number(f.min) > Number(f.max);

  return (
    <Sheet visible={visible} onClose={onClose} title="Filter winners" subtitle="Narrow down by number, prize and more"
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn title="Reset" variant="outline" tone="default" onPress={() => setF(NO_FILTERS)} style={{ flex: 1 }} />
          <Btn title="Apply filters" icon="checkmark" tone="success" onPress={() => onApply(f)} disabled={bad} style={{ flex: 2 }} />
        </View>
      }>
      <Text style={s.group}>WINNING NUMBER</Text>
      <AdminCard>
        <TextInput value={f.number} onChangeText={(t) => setF({ ...f, number: num(t, 99) })} keyboardType="number-pad" placeholder="Any number (1–99)"
          placeholderTextColor="#ADB5BD" style={s.input} />
      </AdminCard>

      <Text style={s.group}>PRIZE AMOUNT (₹)</Text>
      <AdminCard>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <TextInput value={f.min} onChangeText={(t) => setF({ ...f, min: num(t) })} keyboardType="number-pad" placeholder="Min" placeholderTextColor="#ADB5BD" style={[s.input, { flex: 1 }, bad && { borderColor: A.red }]} />
          <Text style={s.meta}>to</Text>
          <TextInput value={f.max} onChangeText={(t) => setF({ ...f, max: num(t) })} keyboardType="number-pad" placeholder="Max" placeholderTextColor="#ADB5BD" style={[s.input, { flex: 1 }, bad && { borderColor: A.red }]} />
        </View>
        {bad ? <Text style={s.err}>Minimum is higher than the maximum.</Text> : null}
        <View style={[s.chipsWrap, { marginTop: 10 }]}>
          {[['', '50'], ['50', '150'], ['150', '500'], ['500', '']].map(([lo, hi]) => (
            <Pressable key={lo + hi} onPress={() => setF({ ...f, min: lo, max: hi })} style={[s.chip, f.min === lo && f.max === hi && s.chipOn]}>
              <Text style={[s.chipText, f.min === lo && f.max === hi && { color: '#FFFFFF' }]}>{lo ? `₹${lo}` : '₹0'}{hi ? ` – ₹${hi}` : '+'}</Text>
            </Pressable>
          ))}
        </View>
      </AdminCard>

      <Text style={s.group}>WINNERS</Text>
      <AdminCard>
        <Pressable onPress={() => setF({ ...f, repeat: !f.repeat })} style={s.toggleRow}>
          <View style={[s.check, f.repeat && s.checkOn]}>{f.repeat ? <Feather name="check" size={13} color="#FFFFFF" /> : null}</View>
          <View style={{ flex: 1 }}>
            <Text style={s.name}>Repeat winners only</Text>
            <Text style={s.meta}>People who have won 2 or more draws (all time).</Text>
          </View>
        </Pressable>
      </AdminCard>

      {view === 'list' ? (
        <>
          <Text style={s.group}>SORT BY</Text>
          <AdminCard>
            <View style={s.chipsWrap}>
              {SORTS.map((o) => {
                const on = f.sort === o.key;
                return (
                  <Pressable key={o.key} onPress={() => setF({ ...f, sort: o.key })} style={[s.chip, on && s.chipOn]}>
                    <Ionicons name={o.icon as any} size={12} color={on ? '#FFFFFF' : A.muted} />
                    <Text style={[s.chipText, on && { color: '#FFFFFF' }]}>{o.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </AdminCard>
        </>
      ) : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  tabs: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 4, marginBottom: 12, shadowColor: '#32325D', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 10, borderRadius: 11 },
  tabOn: { backgroundColor: A.indigo },
  tabText: { color: A.text, fontSize: 13, fontWeight: '800' },
  ranges: { gap: 8, paddingBottom: 10 },
  range: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: A.border },
  rangeOn: { backgroundColor: A.title, borderColor: A.title },
  rangeText: { color: A.text, fontSize: 12.5, fontWeight: '800' },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  filterBtn: { width: 46, height: 46, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: A.border, alignItems: 'center', justifyContent: 'center' },
  filterBtnOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  filterDot: { position: 'absolute', top: -5, right: -5, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: A.orange, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  filterDotText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  activeChips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 10 },
  activeChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: 'rgba(94,114,228,0.1)' },
  activeChipText: { color: A.indigo, fontSize: 12, fontWeight: '800' },
  clearAll: { color: A.red, fontSize: 12, fontWeight: '800' },
  hero: { borderRadius: 20, padding: 18, marginTop: 14, overflow: 'hidden' },
  circle: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)' },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroKicker: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  heroBig: { color: '#FFFFFF', fontSize: 32, fontWeight: '900', marginTop: 4 },
  heroSub: { color: 'rgba(255,255,255,0.9)', fontSize: 13, fontWeight: '700' },
  heroStats: { flexDirection: 'row', gap: 10, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.25)' },
  hsVal: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  hsLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 10.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
  heroFoot: { color: 'rgba(255,255,255,0.92)', fontSize: 12, fontWeight: '700', marginTop: 8 },
  pendingBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, padding: 12, borderRadius: 12, backgroundColor: 'rgba(251,99,64,0.1)', borderWidth: 1, borderColor: 'rgba(251,99,64,0.25)' },
  pendingText: { flex: 1, color: '#C2410C', fontSize: 12.5, fontWeight: '800' },
  pendingLink: { color: A.indigo, fontSize: 12.5, fontWeight: '900' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  avatar: { width: 46, height: 46, borderRadius: 23 },
  numTag: { position: 'absolute', bottom: -4, right: -8, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 8, backgroundColor: A.indigo, borderWidth: 2, borderColor: '#FFFFFF' },
  numTagText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  name: { color: A.title, fontSize: 15, fontWeight: '800', flexShrink: 1 },
  meta: { color: A.muted, fontSize: 12, marginTop: 1 },
  amount: { color: A.title, fontSize: 15.5, fontWeight: '900' },
  drawHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ball: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  ballText: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#E6EAFB', overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: A.indigo },
  shareText: { color: A.text, fontSize: 12, fontWeight: '800' },
  nameChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10, alignItems: 'center' },
  nameChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border },
  nameChipText: { color: A.indigo, fontSize: 12, fontWeight: '800' },
  rank: { width: 32, height: 32, borderRadius: 16, backgroundColor: A.soft, alignItems: 'center', justifyContent: 'center' },
  rankText: { color: A.title, fontSize: 14, fontWeight: '900' },
  more: { alignItems: 'center', paddingVertical: 14 },
  moreText: { color: A.indigo, fontWeight: '800' },
  group: { color: A.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 1, marginBottom: 8, marginTop: 14 },
  input: { borderWidth: 1, borderColor: A.border, backgroundColor: A.soft, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: A.title, fontSize: 15, fontWeight: '700' },
  err: { color: A.red, fontSize: 12, marginTop: 6, fontWeight: '600' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 16, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border },
  chipOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  chipText: { color: A.text, fontSize: 12.5, fontWeight: '700' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  check: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: '#CED4DA', alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: A.indigo, borderColor: A.indigo },
});
