// Admin › Wallets: every player's money wallet. Summary hero, one-tap sort chips, quick status
// filters (has balance, can withdraw, zero, payout pending, blocked), a balance-range filter sheet,
// search, paging, tap a row to open the user, and download the wallets as an Excel (.xlsx) file.
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useDebounced, usePaged } from './hooks';
import Sheet, { AdminApi } from './Sheet';
import { A, AdminCard, Badge, Btn, EmptyState, Initials, inr, SearchBar, SkeletonList } from './ui';
import UserDetailSheet from './UserDetailSheet';

type Sort = 'balance_high' | 'balance_low' | 'earned_high' | 'withdrawn_high' | 'newest' | 'name';
type Status = 'all' | 'has_balance' | 'eligible' | 'zero' | 'pending' | 'blocked';
type Range = { min: string; max: string };

const SORTS: { key: Sort; label: string; icon: string }[] = [
  { key: 'balance_high', label: 'Highest balance', icon: 'trending-up' },
  { key: 'balance_low', label: 'Lowest balance', icon: 'trending-down' },
  { key: 'earned_high', label: 'Most earned', icon: 'cash-outline' },
  { key: 'withdrawn_high', label: 'Most withdrawn', icon: 'arrow-up-circle-outline' },
  { key: 'newest', label: 'Newest users', icon: 'sparkles-outline' },
  { key: 'name', label: 'Name A–Z', icon: 'text' },
];
const NO_RANGE: Range = { min: '', max: '' };

export default function WalletsSection({ api, onChanged }: { api: AdminApi; onChanged: () => void }) {
  const [sort, setSort] = useState<Sort>('balance_high');
  const [status, setStatus] = useState<Status>('all');
  const [range, setRange] = useState<Range>(NO_RANGE);
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openUser, setOpenUser] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState('');

  const url = useMemo(() => {
    const p = new URLSearchParams({ sort, status });
    if (q) p.set('search', q);
    if (range.min) p.set('min', range.min);
    if (range.max) p.set('max', range.max);
    return `/api/admin/users-wallets/?${p.toString()}`;
  }, [sort, status, range, q]);
  const { rows, meta, more, loading, error, loadMore, reload } = usePaged(api, url, 'users');
  const sum = meta?.summary;
  const minW: number = sum?.min_withdrawal ?? 0;

  const statuses: { key: Status; label: string; icon: string; count?: number }[] = [
    { key: 'all', label: 'All', icon: 'people', count: sum?.users },
    { key: 'has_balance', label: 'Has balance', icon: 'wallet', count: sum?.with_balance },
    { key: 'eligible', label: 'Can withdraw', icon: 'checkmark-circle', count: sum?.eligible },
    { key: 'pending', label: 'Payout pending', icon: 'time', count: sum?.pending_withdrawals },
    { key: 'zero', label: 'Zero balance', icon: 'remove-circle' },
    { key: 'blocked', label: 'Blocked', icon: 'ban' },
  ];

  const hasRange = !!(range.min || range.max);
  const filtered = hasRange || !!q || status !== 'all';
  const clearAll = () => { setRange(NO_RANGE); setSearch(''); setStatus('all'); };

  // Excel: the server gives a one-time link (5 min) that the phone's browser saves to Downloads.
  const exportExcel = async (onlyFiltered: boolean) => {
    setExporting(true);
    setExportNote('');
    try {
      const body: Record<string, string> = { sort };
      if (onlyFiltered) {
        body.status = status;
        if (q) body.search = q;
        if (range.min) body.min = range.min;
        if (range.max) body.max = range.max;
      }
      const r = await api('/api/admin/users-wallets/export-link/', { method: 'POST', body: JSON.stringify(body) });
      if (!r.ok) {
        Alert.alert('Could not export', r.data?.error || 'Please try again.');
        return;
      }
      await Linking.openURL(r.data.url);
      setExportNote(`Downloading ${r.data.rows} wallet${r.data.rows === 1 ? '' : 's'}. Check your browser downloads for the .xlsx file.`);
    } catch {
      Alert.alert('Could not export', 'Check your connection and try again.');
    } finally {
      setExporting(false);
    }
  };
  const onExport = () => {
    if (!filtered) return exportExcel(false);
    Alert.alert('Download wallets', 'Which wallets should go in the Excel file?', [
      { text: 'Cancel', style: 'cancel' },
      { text: `Only this list (${sum?.matched_users ?? 0})`, onPress: () => exportExcel(true) },
      { text: `All users (${sum?.users ?? 0})`, onPress: () => exportExcel(false) },
    ]);
  };

  return (
    <>
      {/* summary */}
      <LinearGradient colors={['#0B6E4F', '#1A8F63', '#2DCE89']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
        <View style={[s.circle, { width: 200, height: 200, right: -70, top: -90 }]} />
        <View style={[s.circle, { width: 110, height: 110, left: -40, bottom: -50 }]} />
        <View style={s.heroTop}>
          <Text style={s.heroKicker}>MONEY IN USER WALLETS</Text>
          {loading && sum ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Ionicons name="wallet" size={18} color="rgba(255,255,255,0.85)" />}
        </View>
        <Text style={s.heroBig}>{sum ? inr(sum.total_balance, 2) : '—'}</Text>
        <Text style={s.heroSub}>
          {sum ? `${sum.with_balance} of ${sum.users} user${sum.users === 1 ? '' : 's'} hold a balance · avg ${inr(sum.avg_balance)}` : 'Loading wallets…'}
        </Text>
        <View style={s.heroStats}>
          <HeroStat label="Can withdraw" value={sum ? String(sum.eligible) : '—'} sub={sum ? inr(sum.eligible_amount) : ''} />
          <HeroStat label="Payouts waiting" value={sum ? String(sum.pending_withdrawals) : '—'} sub={sum ? inr(sum.pending_amount) : ''} />
          <HeroStat label="Paid out" value={sum ? inr(sum.total_withdrawn) : '—'} sub={sum ? `of ${inr(sum.total_earned)} earned` : ''} />
        </View>
        {sum?.top ? <Text style={s.heroFoot}>👑 Biggest wallet: @{sum.top.username} · {inr(sum.top.balance, 2)}</Text> : null}
        {sum ? <Text style={s.heroFoot}>Minimum withdrawal is {inr(minW)} (Settings › Payouts)</Text> : null}
      </LinearGradient>

      {sum?.pending_withdrawals ? (
        <Pressable onPress={() => setStatus('pending')} style={s.pendingBar}>
          <Ionicons name="time" size={16} color="#C2410C" />
          <Text style={s.pendingText}>{sum.pending_withdrawals} withdrawal{sum.pending_withdrawals === 1 ? '' : 's'} waiting ({inr(sum.pending_amount)})</Text>
          {status !== 'pending' ? <Text style={s.pendingLink}>Show</Text> : null}
        </Pressable>
      ) : null}

      {/* Excel download */}
      <Pressable onPress={onExport} disabled={exporting} style={({ pressed }) => [s.exportBtn, pressed && { opacity: 0.85 }]}>
        <LinearGradient colors={['#1D6F42', '#21A366']} style={s.exportIcon}>
          {exporting ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Ionicons name="document-text" size={20} color="#FFFFFF" />}
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={s.exportTitle}>Download Excel</Text>
          <Text style={s.exportSub} numberOfLines={2}>
            {exportNote || 'All wallets as an .xlsx sheet: balance, earned, withdrawn, payouts & totals'}
          </Text>
        </View>
        <Ionicons name="download-outline" size={22} color="#1D6F42" />
      </Pressable>

      {/* search + filter sheet */}
      <View style={[s.searchRow, { marginTop: 14 }]}>
        <View style={{ flex: 1 }}><SearchBar value={search} onChangeText={setSearch} placeholder="Name, username, email or phone" /></View>
        <Pressable onPress={() => setFiltersOpen(true)} style={[s.filterBtn, hasRange ? s.filterBtnOn : null]} accessibilityLabel="Balance filter">
          <Ionicons name="options" size={20} color={hasRange ? '#FFFFFF' : A.title} />
          {hasRange ? <View style={s.filterDot}><Text style={s.filterDotText}>1</Text></View> : null}
        </Pressable>
      </View>

      {/* quick sort */}
      <Text style={s.group}>SORT</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
        {SORTS.map((o) => {
          const on = sort === o.key;
          return (
            <Pressable key={o.key} onPress={() => setSort(o.key)} style={[s.sortChip, on && s.sortChipOn]}>
              <Ionicons name={o.icon as any} size={13} color={on ? '#FFFFFF' : A.indigo} />
              <Text style={[s.sortText, on && { color: '#FFFFFF' }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* quick status filter */}
      <Text style={s.group}>SHOW</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
        {statuses.map((o) => {
          const on = status === o.key;
          return (
            <Pressable key={o.key} onPress={() => setStatus(o.key)} style={[s.statusChip, on && s.statusChipOn]}>
              <Ionicons name={o.icon as any} size={13} color={on ? '#FFFFFF' : A.muted} />
              <Text style={[s.statusText, on && { color: '#FFFFFF' }]}>{o.label}</Text>
              {o.count !== undefined ? (
                <View style={[s.count, on && { backgroundColor: 'rgba(255,255,255,0.25)' }]}>
                  <Text style={[s.countText, on && { color: '#FFFFFF' }]}>{o.count}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {hasRange ? (
        <View style={s.activeChips}>
          <Pressable onPress={() => setRange(NO_RANGE)} style={s.activeChip}>
            <Text style={s.activeChipText}>Balance {range.min ? inr(range.min) : '₹0'} – {range.max ? inr(range.max) : 'any'}</Text>
            <Feather name="x" size={13} color={A.indigo} />
          </Pressable>
        </View>
      ) : null}

      {/* result line */}
      <View style={s.resultLine}>
        <Text style={s.resultText}>
          {meta ? `${sum?.matched_users ?? 0} user${sum?.matched_users === 1 ? '' : 's'} · ${inr(sum?.matched_balance ?? 0, 2)}` : ' '}
        </Text>
        {filtered ? <Pressable onPress={clearAll}><Text style={s.clearAll}>Clear filters</Text></Pressable> : null}
      </View>

      {/* list */}
      {loading && !rows.length ? (
        <SkeletonList rows={6} />
      ) : error && !rows.length ? (
        <AdminCard>
          <EmptyState icon="cloud-offline-outline" title="Couldn’t load wallets" text={error} tone="danger" />
          <Btn title="Try again" icon="refresh" variant="soft" onPress={reload} />
        </AdminCard>
      ) : rows.length === 0 ? (
        <AdminCard>
          <EmptyState icon="wallet-outline" tone="success" title={filtered ? 'No wallets match' : 'No users yet'}
            text={filtered ? 'Try another filter or search.' : 'Wallets appear here when people sign up.'} />
          {filtered ? <Btn title="Clear filters" variant="soft" icon="close-circle-outline" onPress={clearAll} /> : null}
        </AdminCard>
      ) : (
        <AdminCard padded={false}>
          {rows.map((u: any, i: number) => (
            <WalletRow key={u.id} u={u} minW={minW} rank={sort === 'balance_high' && !filtered ? i + 1 : null}
              last={i === rows.length - 1} onPress={() => setOpenUser(u.id)} />
          ))}
        </AdminCard>
      )}
      {more ? (
        <Pressable onPress={loadMore} style={s.more} disabled={loading}>
          {loading ? <ActivityIndicator color={A.indigo} /> : <Text style={s.moreText}>Load more</Text>}
        </Pressable>
      ) : null}

      <RangeSheet visible={filtersOpen} value={range} minW={minW} onClose={() => setFiltersOpen(false)}
        onApply={(r) => { setRange(r); setFiltersOpen(false); }} />
      <UserDetailSheet visible={openUser !== null} userId={openUser} api={api} onClose={() => setOpenUser(null)}
        onChanged={() => { onChanged(); reload(); }} />
    </>
  );
}

function WalletRow({ u, minW, rank, last, onPress }: { u: any; minW: number; rank: number | null; last: boolean; onPress: () => void }) {
  const progress = minW > 0 ? Math.min(1, u.wallet_balance / minW) : 1;
  const medal = u.wallet_balance <= 0 ? null : rank === 1 ? '#F5A524' : rank === 2 ? '#ADB5BD' : rank === 3 ? '#CD7F32' : null;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.row, !last && s.divider, pressed && { backgroundColor: A.soft }]}>
      <View>
        {u.profile_pic ? <Image source={{ uri: u.profile_pic }} style={s.avatar} /> : <Initials name={u.name} size={46} tone={u.eligible ? 'success' : 'info'} />}
        {medal ? <View style={[s.medal, { backgroundColor: medal }]}><Text style={s.medalText}>{rank}</Text></View> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={s.nameRow}>
          <Text style={s.name} numberOfLines={1}>{u.name}</Text>
          {u.blocked ? <Badge label="Blocked" tone="danger" /> : null}
        </View>
        <Text style={s.meta} numberOfLines={1}>@{u.username} · joined {u.date_joined}</Text>
        <View style={s.badges}>
          {u.eligible ? <Badge label="Can withdraw" tone="success" icon="checkmark-circle" /> : null}
          {u.pending_withdrawal ? <Badge label="Payout pending" tone="warning" icon="time" /> : null}
        </View>
        {!u.eligible && u.wallet_balance > 0 && minW > 0 ? (
          <View style={s.progressRow}>
            <View style={s.track}><View style={[s.fill, { width: `${Math.max(3, progress * 100)}%` }]} /></View>
            <Text style={s.progressText}>{inr(Math.max(0, minW - u.wallet_balance))} to go</Text>
          </View>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[s.amount, { color: u.wallet_balance > 0 ? A.greenDark : A.muted }]}>{inr(u.wallet_balance, 2)}</Text>
        <Text style={s.small}>earned {inr(u.total_earnings)}</Text>
        <Text style={s.small}>out {inr(u.total_withdrawn)}</Text>
      </View>
    </Pressable>
  );
}

function HeroStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.hsVal} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={s.hsLabel} numberOfLines={1}>{label}</Text>
      {sub ? <Text style={s.hsSub} numberOfLines={1}>{sub}</Text> : null}
    </View>
  );
}

function RangeSheet({ visible, value, minW, onClose, onApply }: { visible: boolean; value: Range; minW: number; onClose: () => void; onApply: (r: Range) => void }) {
  const [r, setR] = useState<Range>(value);
  React.useEffect(() => { if (visible) setR(value); }, [visible, value]);
  const num = (t: string) => t.replace(/[^0-9]/g, '');
  const bad = !!r.min && !!r.max && Number(r.min) > Number(r.max);
  const w = String(Math.round(minW || 300));
  const presets: [string, string, string][] = [
    ['', '0', '₹0 (empty)'],
    ['1', '100', '₹1 – ₹100'],
    ['100', String(Number(w) - 1), `₹100 – ₹${Number(w) - 1}`],
    [w, '', `₹${w}+ (can withdraw)`],
    ['1000', '', '₹1,000+'],
  ];

  return (
    <Sheet visible={visible} onClose={onClose} title="Filter by balance" subtitle="Show wallets inside a balance range"
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn title="Reset" variant="outline" tone="default" onPress={() => setR(NO_RANGE)} style={{ flex: 1 }} />
          <Btn title="Apply" icon="checkmark" tone="success" onPress={() => onApply(r)} disabled={bad} style={{ flex: 2 }} />
        </View>
      }>
      <Text style={s.group}>QUICK RANGES</Text>
      <AdminCard>
        <View style={s.chipsWrap}>
          {presets.map(([lo, hi, label]) => {
            const on = r.min === lo && r.max === hi;
            return (
              <Pressable key={label} onPress={() => setR({ min: lo, max: hi })} style={[s.chip, on && s.chipOn]}>
                <Text style={[s.chipText, on && { color: '#FFFFFF' }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </AdminCard>

      <Text style={s.group}>CUSTOM RANGE (₹)</Text>
      <AdminCard>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <TextInput value={r.min} onChangeText={(t) => setR({ ...r, min: num(t) })} keyboardType="number-pad" placeholder="Min"
            placeholderTextColor="#ADB5BD" style={[s.input, { flex: 1 }, bad && { borderColor: A.red }]} />
          <Text style={s.meta}>to</Text>
          <TextInput value={r.max} onChangeText={(t) => setR({ ...r, max: num(t) })} keyboardType="number-pad" placeholder="Max"
            placeholderTextColor="#ADB5BD" style={[s.input, { flex: 1 }, bad && { borderColor: A.red }]} />
        </View>
        {bad ? <Text style={s.err}>Minimum is higher than the maximum.</Text> : null}
      </AdminCard>
    </Sheet>
  );
}

const s = StyleSheet.create({
  hero: { borderRadius: 20, padding: 18, overflow: 'hidden' },
  circle: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)' },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroKicker: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  heroBig: { color: '#FFFFFF', fontSize: 32, fontWeight: '900', marginTop: 4 },
  heroSub: { color: 'rgba(255,255,255,0.92)', fontSize: 13, fontWeight: '700' },
  heroStats: { flexDirection: 'row', gap: 10, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.25)' },
  hsVal: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  hsLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 10.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
  hsSub: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '700', marginTop: 1 },
  heroFoot: { color: 'rgba(255,255,255,0.92)', fontSize: 12, fontWeight: '700', marginTop: 8 },
  pendingBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, padding: 12, borderRadius: 12, backgroundColor: 'rgba(251,99,64,0.1)', borderWidth: 1, borderColor: 'rgba(251,99,64,0.25)' },
  pendingText: { flex: 1, color: '#C2410C', fontSize: 12.5, fontWeight: '800' },
  pendingLink: { color: A.indigo, fontSize: 12.5, fontWeight: '900' },
  exportBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, padding: 12, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CDEFE0' },
  exportIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  exportTitle: { color: A.title, fontSize: 15, fontWeight: '900' },
  exportSub: { color: A.muted, fontSize: 12, marginTop: 2 },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  filterBtn: { width: 46, height: 46, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: A.border, alignItems: 'center', justifyContent: 'center' },
  filterBtnOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  filterDot: { position: 'absolute', top: -5, right: -5, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: A.orange, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  filterDotText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  group: { color: A.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 1, marginBottom: 8, marginTop: 14 },
  chipRow: { gap: 8, paddingRight: 8 },
  sortChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(94,114,228,0.3)' },
  sortChipOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  sortText: { color: A.indigo, fontSize: 12.5, fontWeight: '800' },
  statusChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: A.border },
  statusChipOn: { backgroundColor: A.title, borderColor: A.title },
  statusText: { color: A.text, fontSize: 12.5, fontWeight: '800' },
  count: { minWidth: 20, paddingHorizontal: 6, height: 18, borderRadius: 9, backgroundColor: A.soft, alignItems: 'center', justifyContent: 'center' },
  countText: { color: A.text, fontSize: 11, fontWeight: '900' },
  activeChips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 10 },
  activeChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: 'rgba(94,114,228,0.1)' },
  activeChipText: { color: A.indigo, fontSize: 12, fontWeight: '800' },
  resultLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, marginBottom: 8 },
  resultText: { color: A.text, fontSize: 12.5, fontWeight: '800' },
  clearAll: { color: A.red, fontSize: 12, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  avatar: { width: 46, height: 46, borderRadius: 23 },
  medal: { position: 'absolute', bottom: -4, right: -6, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  medalText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  name: { color: A.title, fontSize: 15, fontWeight: '800', flexShrink: 1 },
  meta: { color: A.muted, fontSize: 12, marginTop: 1 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  track: { flex: 1, height: 5, borderRadius: 3, backgroundColor: '#E6EAFB', overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3, backgroundColor: A.green },
  progressText: { color: A.muted, fontSize: 11, fontWeight: '700' },
  amount: { fontSize: 15.5, fontWeight: '900' },
  small: { color: A.muted, fontSize: 11, fontWeight: '600', marginTop: 1 },
  more: { alignItems: 'center', paddingVertical: 14 },
  moreText: { color: A.indigo, fontWeight: '800' },
  input: { borderWidth: 1, borderColor: A.border, backgroundColor: A.soft, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: A.title, fontSize: 15, fontWeight: '700' },
  err: { color: A.red, fontSize: 12, marginTop: 6, fontWeight: '600' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 16, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border },
  chipOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  chipText: { color: A.text, fontSize: 12.5, fontWeight: '700' },
});
