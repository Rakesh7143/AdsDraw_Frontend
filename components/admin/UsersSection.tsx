// Admin › Users: search, filter, sort, add user, open detail.
import { Feather, Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AdminApi } from './Sheet';
import { A, AdminCard, Badge, Btn, EmptyState, Initials, inr, SearchBar, Segmented, SkeletonList } from './ui';
import UserDetailSheet from './UserDetailSheet';
import UserFormSheet from './UserFormSheet';

type Status = 'all' | 'active' | 'blocked' | 'staff';
type Sort = 'newest' | 'oldest' | 'name' | 'referrals' | 'balance';
const SORTS: { key: Sort; label: string; icon: string }[] = [
  { key: 'newest', label: 'Newest', icon: 'arrow-down' },
  { key: 'oldest', label: 'Oldest', icon: 'arrow-up' },
  { key: 'name', label: 'Name', icon: 'text' },
  { key: 'referrals', label: 'Referrals', icon: 'people' },
  { key: 'balance', label: 'Balance', icon: 'wallet' },
];

export default function UsersSection({ api, onChanged }: { api: AdminApi; onChanged: () => void }) {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<Status>('all');
  const [sort, setSort] = useState<Sort>('newest');
  const [openId, setOpenId] = useState<number | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api(`/api/admin/users/?search=${encodeURIComponent(q)}&status=${status}&sort=${sort}`);
      if (r.ok) setUsers(Array.isArray(r.data) ? r.data : []);
    } finally {
      setLoading(false);
    }
  }, [api, q, status, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const changed = () => {
    load();
    onChanged();
  };

  return (
    <>
      {/* toolbar */}
      <View style={styles.toolbar}>
        <View style={{ flex: 1 }}><SearchBar value={search} onChangeText={setSearch} placeholder="Name, username, email, phone or code" /></View>
        <Pressable onPress={() => setCreateOpen(true)} style={styles.addBtn} accessibilityLabel="Add user">
          <Ionicons name="person-add" size={19} color="#FFFFFF" />
        </Pressable>
      </View>

      <View style={{ height: 10 }} />
      <Segmented<Status>
        value={status}
        onChange={setStatus}
        options={[{ key: 'all', label: 'All' }, { key: 'active', label: 'Active' }, { key: 'blocked', label: 'Blocked' }, { key: 'staff', label: 'Staff' }]}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sorts}>
        <Text style={styles.sortLabel}>Sort</Text>
        {SORTS.map((s) => (
          <Pressable key={s.key} onPress={() => setSort(s.key)} style={[styles.sortChip, sort === s.key && styles.sortChipOn]}>
            <Ionicons name={s.icon as any} size={12} color={sort === s.key ? A.indigo : A.muted} />
            <Text style={[styles.sortText, sort === s.key && { color: A.indigo }]}>{s.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.countRow}>
        <Text style={styles.count}>{loading ? 'Loading…' : `${users.length} user${users.length === 1 ? '' : 's'}`}</Text>
        <Btn small variant="soft" title="Add user" icon="add" onPress={() => setCreateOpen(true)} />
      </View>

      {loading && !users.length ? (
        <SkeletonList rows={5} />
      ) : users.length === 0 ? (
        <AdminCard><EmptyState icon="people-outline" title="No users found" text="Try a different search or filter." /></AdminCard>
      ) : (
        <AdminCard padded={false}>
          {users.map((u, i) => {
            const name = [u.first_name, u.last_name].filter(Boolean).join(' ') || u.username;
            return (
              <Pressable
                key={u.id}
                onPress={() => setOpenId(u.id)}
                style={({ pressed }) => [styles.row, i < users.length - 1 && styles.divider, pressed && { backgroundColor: A.soft }, !u.is_active && { opacity: 0.75 }]}
              >
                <View>
                  {u.profile_pic ? <Image source={{ uri: u.profile_pic }} style={styles.avatar} /> : <Initials name={name} size={46} tone={u.is_staff || u.is_superuser ? 'warning' : 'primary'} />}
                  <View style={[styles.presence, { backgroundColor: u.is_active ? A.green : A.red }]} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>{name}</Text>
                    {u.is_superuser ? <Badge label="Admin" tone="danger" /> : u.is_staff ? <Badge label="Staff" tone="warning" /> : null}
                    {!u.is_active ? <Badge label="Blocked" tone="danger" icon="ban" /> : null}
                  </View>
                  <Text style={styles.meta} numberOfLines={1}>@{u.username}{u.email ? ` · ${u.email}` : ''}</Text>
                  {!u.is_active && u.blocked_by ? (
                    <Text style={[styles.meta, { color: A.red, fontWeight: '700' }]} numberOfLines={1}>
                      Blocked by @{u.blocked_by.username}{u.can_unblock === false ? ' · only they can unblock' : ' (you)'}
                    </Text>
                  ) : null}
                  <View style={styles.pills}>
                    <View style={styles.pill}><Ionicons name="wallet-outline" size={11} color={A.greenDark} /><Text style={[styles.pillText, { color: A.greenDark }]}>{inr(u.wallet_balance)}</Text></View>
                    <View style={styles.pill}><Ionicons name="people-outline" size={11} color={A.indigo} /><Text style={[styles.pillText, { color: A.indigo }]}>{u.referral_count ?? 0}</Text></View>
                    <View style={styles.pill}><Ionicons name="calendar-outline" size={11} color={A.muted} /><Text style={styles.pillText}>{u.date_joined}</Text></View>
                    {u.location_short ? (
                      <View style={styles.pill}><Ionicons name="location-outline" size={11} color={A.orange} /><Text style={[styles.pillText, { color: A.text }]} numberOfLines={1}>{u.location_short}</Text></View>
                    ) : null}
                  </View>
                </View>
                <Feather name="chevron-right" size={18} color="#CAD1D7" />
              </Pressable>
            );
          })}
        </AdminCard>
      )}

      <UserDetailSheet visible={openId !== null} userId={openId} onClose={() => setOpenId(null)} api={api} onChanged={changed} />
      <UserFormSheet
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        api={api}
        onSaved={() => changed()}
      />
    </>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  addBtn: { width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: A.green, shadowColor: A.green, shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  sorts: { alignItems: 'center', gap: 8, paddingVertical: 12 },
  sortLabel: { color: A.muted, fontSize: 12, fontWeight: '800', marginRight: 2 },
  sortChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: A.border },
  sortChipOn: { borderColor: A.indigo, backgroundColor: 'rgba(94,114,228,0.08)' },
  sortText: { color: A.text, fontSize: 12.5, fontWeight: '700' },
  countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  count: { color: A.muted, fontSize: 12.5, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  avatar: { width: 46, height: 46, borderRadius: 23 },
  presence: { position: 'absolute', right: 0, bottom: 0, width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: '#FFFFFF' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: A.title, fontSize: 15, fontWeight: '800', flexShrink: 1 },
  meta: { color: A.muted, fontSize: 12.5, marginTop: 1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 7, backgroundColor: A.soft },
  pillText: { color: A.text, fontSize: 11, fontWeight: '800' },
});
