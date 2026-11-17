// Admin › Activity. "Users" lists every user with what they did in the chosen period
// (tap one for their full activity); "All activity" is the platform-wide live feed.
import { Feather, Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import ActivityFeed from './ActivityFeed';
import CleanupCard from './CleanupCard';
import { useDebounced, usePaged } from './hooks';
import { AdminApi } from './Sheet';
import { A, AdminCard, Badge, Btn, EmptyState, Initials, SearchBar, SectionLabel, Segmented, SkeletonList } from './ui';
import UserActivitySheet, { Range, rangeFor, RangeKey, rangeQuery, rangeText, timeAgo } from './UserActivitySheet';
import UserDetailSheet from './UserDetailSheet';

type Tab = 'users' | 'feed';
type Show = 'all' | 'active' | 'idle' | 'online';
type Sort = 'recent' | 'active' | 'name' | 'newest';

const DIR_RANGES: { key: RangeKey; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: '7', label: '7 days' },
  { key: '30', label: '30 days' },
  { key: 'month', label: 'This month' },
  { key: 'all', label: 'All time' },
];
const SORTS: { key: Sort; label: string; icon: string }[] = [
  { key: 'recent', label: 'Last seen', icon: 'time-outline' },
  { key: 'active', label: 'Most active', icon: 'flame-outline' },
  { key: 'name', label: 'Name', icon: 'text-outline' },
  { key: 'newest', label: 'Newest', icon: 'person-add-outline' },
];
const PILLS: { key: string; icon: string; color: string; label: string }[] = [
  { key: 'picks', icon: 'locate', color: A.indigo, label: 'picks' },
  { key: 'ads', icon: 'play-circle', color: A.orange, label: 'ads' },
  { key: 'games', icon: 'game-controller', color: A.cyan, label: 'games' },
  { key: 'wins', icon: 'trophy', color: A.green, label: 'wins' },
  { key: 'logins', icon: 'log-in', color: A.purple, label: 'sign-ins' },
];

export default function ActivitySection({ api, onChanged }: { api: AdminApi; onChanged: () => void }) {
  const [tab, setTab] = useState<Tab>('users');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [range, setRange] = useState<Range>(rangeFor('7'));
  const [show, setShow] = useState<Show>('all');
  const [sort, setSort] = useState<Sort>('recent');
  const [openUser, setOpenUser] = useState<number | null>(null);
  const [profileUser, setProfileUser] = useState<number | null>(null);

  const url = tab === 'users'
    ? `/api/admin/activity/users/?search=${encodeURIComponent(q)}&show=${show}&sort=${sort}${rangeQuery(range)}`
    : null;
  const { rows, meta, more, loading, error, loadMore, reload } = usePaged(api, url, 'users');
  const totals = meta?.totals;
  const maxTotal = Math.max(1, ...rows.map((u) => u.counts?.total || 0));

  return (
    <>
      <View style={s.tabs}>
        {([['users', 'Users', 'people'], ['feed', 'All activity', 'pulse']] as const).map(([key, label, icon]) => {
          const on = tab === key;
          return (
            <Pressable key={key} onPress={() => setTab(key)} style={[s.tab, on && s.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
              <Ionicons name={icon} size={15} color={on ? '#FFFFFF' : A.muted} />
              <Text style={[s.tabText, on && { color: '#FFFFFF' }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      {tab === 'feed' ? (
        <ActivityFeed api={api} onOpenUser={setOpenUser} />
      ) : (
        <>
          {/* overview strip */}
          <View style={s.strip}>
            <StripStat icon="people" color={A.indigo} value={totals?.users} label="Users" />
            <View style={s.stripDivider} />
            <StripStat icon="flash" color={A.orange} value={totals?.active} label={`Active · ${rangeLabel(range)}`} />
            <View style={s.stripDivider} />
            <StripStat icon="radio" color={A.green} value={totals?.online} label="Online now" />
          </View>

          <SearchBar value={search} onChangeText={setSearch} placeholder="Search name, username, email or phone" />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
            {DIR_RANGES.map((r) => {
              const on = range.key === r.key;
              return (
                <Pressable key={r.key} onPress={() => setRange(rangeFor(r.key))} style={[s.chip, on && s.chipOn]}>
                  <Text style={[s.chipText, on && { color: '#FFFFFF' }]}>{r.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Segmented<Show>
            value={show}
            onChange={setShow}
            options={[
              { key: 'all', label: 'All', count: totals?.users },
              { key: 'active', label: 'Active', count: totals?.active },
              { key: 'idle', label: 'Idle', count: totals ? totals.users - totals.active : undefined },
              { key: 'online', label: 'Online', count: totals?.online },
            ]}
          />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[s.chips, { marginTop: 6 }]}>
            <Text style={s.sortLabel}>Sort</Text>
            {SORTS.map((o) => (
              <Pressable key={o.key} onPress={() => setSort(o.key)} style={[s.sortChip, sort === o.key && s.sortChipOn]}>
                <Ionicons name={o.icon as any} size={12} color={sort === o.key ? A.indigo : A.muted} />
                <Text style={[s.sortText, sort === o.key && { color: A.indigo }]}>{o.label}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {loading && !rows.length ? (
            <SkeletonList rows={6} />
          ) : error && !rows.length ? (
            <AdminCard>
              <EmptyState icon="cloud-offline-outline" title="Couldn’t load users" text={error} tone="danger" />
              <Btn title="Try again" icon="refresh" variant="soft" onPress={reload} />
            </AdminCard>
          ) : rows.length === 0 ? (
            <AdminCard>
              <EmptyState
                icon={q ? 'search-outline' : 'people-outline'}
                title={q ? 'No matching users' : show === 'online' ? 'Nobody online right now' : 'No users here'}
                text={q ? `Nothing matches “${q}”.` : `No ${show === 'all' ? '' : show + ' '}users for ${rangeText(range).toLowerCase()}.`}
              />
            </AdminCard>
          ) : (
            <AdminCard padded={false}>
              {rows.map((u, i) => (
                <UserRow key={u.id} u={u} maxTotal={maxTotal} last={i === rows.length - 1 && !more} onPress={() => setOpenUser(u.id)} />
              ))}
              {more ? (
                <Pressable onPress={loadMore} style={s.more} disabled={loading}>
                  {loading ? <ActivityIndicator color={A.indigo} /> : <Text style={s.moreText}>Load more users</Text>}
                </Pressable>
              ) : null}
            </AdminCard>
          )}
        </>
      )}

      <SectionLabel title="Maintenance" />
      <CleanupCard api={api} />

      <UserActivitySheet
        visible={openUser !== null}
        userId={openUser}
        initialRange={tab === 'users' && range.key !== 'all' ? range : undefined}
        api={api}
        onClose={() => setOpenUser(null)}
        onOpenProfile={(id) => setProfileUser(id)}
      />
      <UserDetailSheet
        visible={profileUser !== null}
        userId={profileUser}
        api={api}
        onClose={() => setProfileUser(null)}
        onChanged={() => { onChanged(); reload(); }}
      />
    </>
  );
}

const rangeLabel = (r: Range) => (r.key === 'all' ? 'all time' : r.key === 'today' ? 'today' : r.key === 'month' ? 'this month' : `${r.key}d`);

function StripStat({ icon, color, value, label }: { icon: string; color: string; value?: number; label: string }) {
  return (
    <View style={s.stripStat}>
      <View style={s.stripTop}>
        <Ionicons name={icon as any} size={14} color={color} />
        <Text style={s.stripValue}>{value === undefined ? '–' : value.toLocaleString('en-IN')}</Text>
      </View>
      <Text style={s.stripLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

function UserRow({ u, maxTotal, last, onPress }: { u: any; maxTotal: number; last: boolean; onPress: () => void }) {
  const c = u.counts || {};
  const pills = PILLS.filter((p) => c[p.key] > 0);
  const pct = Math.round(((c.total || 0) / maxTotal) * 100);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.row, !last && s.divider, pressed && { backgroundColor: A.soft }]}>
      <View>
        {u.profile_pic ? <Image source={{ uri: u.profile_pic }} style={s.avatar} /> : <Initials name={u.name} size={46} tone={u.is_staff ? 'warning' : 'primary'} />}
        {u.online ? <View style={s.online} /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={s.nameRow}>
          <Text style={s.name} numberOfLines={1}>{u.name}</Text>
          {!u.is_active ? <Badge label="Blocked" tone="danger" /> : u.is_staff ? <Badge label="Staff" tone="warning" /> : null}
        </View>
        <Text style={s.meta} numberOfLines={1}>
          @{u.username} · {u.online ? <Text style={{ color: A.greenDark, fontWeight: '800' }}>online now</Text> : `seen ${timeAgo(u.last_active)}`}
        </Text>
        {pills.length ? (
          <View style={s.pills}>
            {pills.map((p) => (
              <View key={p.key} style={[s.pill, { backgroundColor: p.color + '14' }]}>
                <Ionicons name={p.icon as any} size={11} color={p.color} />
                <Text style={[s.pillText, { color: p.color }]}>{c[p.key]}</Text>
              </View>
            ))}
            {c.days ? <Text style={s.days}>{c.days}d active</Text> : null}
          </View>
        ) : (
          <Text style={s.idle}>No activity in this period</Text>
        )}
        {c.total ? (
          <View style={s.meter}><View style={[s.meterFill, { width: `${Math.max(4, pct)}%` }]} /></View>
        ) : null}
      </View>
      <View style={s.right}>
        <Text style={[s.total, !c.total && { color: A.muted }]}>{c.total || 0}</Text>
        <Text style={s.totalLabel}>events</Text>
      </View>
      <Feather name="chevron-right" size={18} color="#CED4DA" />
    </Pressable>
  );
}

const s = StyleSheet.create({
  tabs: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 4, marginBottom: 12, shadowColor: '#32325D', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 11 },
  tabOn: { backgroundColor: A.indigo },
  tabText: { color: A.text, fontSize: 13.5, fontWeight: '800' },
  strip: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 16, paddingVertical: 12, marginBottom: 12, borderWidth: 1, borderColor: A.border },
  stripStat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  stripTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stripValue: { color: A.title, fontSize: 19, fontWeight: '900' },
  stripLabel: { color: A.muted, fontSize: 10.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 2 },
  stripDivider: { width: 1, backgroundColor: A.divider, marginVertical: 4 },

  chips: { gap: 8, paddingVertical: 10, alignItems: 'center' },
  chip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: A.border },
  chipOn: { backgroundColor: A.title, borderColor: A.title },
  chipText: { color: A.text, fontSize: 12.5, fontWeight: '800' },
  sortLabel: { color: A.muted, fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
  sortChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14 },
  sortChipOn: { backgroundColor: 'rgba(94,114,228,0.1)' },
  sortText: { color: A.muted, fontSize: 12.5, fontWeight: '800' },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  avatar: { width: 46, height: 46, borderRadius: 23 },
  online: { position: 'absolute', right: 0, bottom: 0, width: 13, height: 13, borderRadius: 7, backgroundColor: A.green, borderWidth: 2, borderColor: '#FFFFFF' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: A.title, fontSize: 15, fontWeight: '800', flexShrink: 1 },
  meta: { color: A.muted, fontSize: 12, marginTop: 1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5, marginTop: 6 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 7 },
  pillText: { fontSize: 11.5, fontWeight: '900' },
  days: { color: A.muted, fontSize: 11, fontWeight: '700', marginLeft: 2 },
  idle: { color: '#ADB5BD', fontSize: 11.5, fontStyle: 'italic', marginTop: 5 },
  meter: { height: 3, borderRadius: 2, backgroundColor: A.divider, marginTop: 7, overflow: 'hidden' },
  meterFill: { height: 3, borderRadius: 2, backgroundColor: A.indigo },
  right: { alignItems: 'flex-end', minWidth: 38 },
  total: { color: A.title, fontSize: 17, fontWeight: '900' },
  totalLabel: { color: A.muted, fontSize: 10, fontWeight: '700' },
  more: { alignItems: 'center', paddingVertical: 14, borderTopWidth: 1, borderTopColor: A.divider },
  moreText: { color: A.indigo, fontWeight: '800' },
});
