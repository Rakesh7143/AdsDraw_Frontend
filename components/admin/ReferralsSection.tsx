// Admin › Referrals: who invited whom, bonus progress, search / filter / sort.
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useState } from 'react';
import { LayoutAnimation, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AdminApi } from './Sheet';
import { A, AdminCard, Badge, EmptyState, Initials, inr, SearchBar, Segmented, SkeletonList, StatTile } from './ui';
import UserDetailSheet from './UserDetailSheet';

type Status = 'all' | 'active' | 'pending';
type Sort = 'referrals' | 'earned' | 'newest';

export default function ReferralsSection({ api, onChanged }: { api: AdminApi; onChanged: () => void }) {
  const [data, setData] = useState<any>({ summary: {}, referrers: [] });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<Status>('all');
  const [sort, setSort] = useState<Sort>('referrals');
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [openId, setOpenId] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api(`/api/admin/referrals/?search=${encodeURIComponent(q)}&status=${status}&sort=${sort}`);
      if (r.ok) setData(r.data);
    } finally {
      setLoading(false);
    }
  }, [api, q, status, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = (id: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((e) => ({ ...e, [id]: !e[id] }));
  };

  const sm = data.summary || {};
  const refs: any[] = data.referrers || [];

  return (
    <>
      <View style={styles.grid}>
        <StatTile style={styles.cell} label="Referrals" value={String(sm.total_referrals ?? 0)} icon="people" colors={['#5E72E4', '#825EE4']} foot={sm.joined_today ? `+${sm.joined_today} today` : undefined} />
        <StatTile style={styles.cell} label="Active (bonus)" value={String(sm.active_referrals ?? 0)} icon="flash" colors={['#2DCE89', '#2DCECC']} />
        <StatTile style={styles.cell} label="Referrers" value={String(sm.total_referrers ?? 0)} icon="person" colors={['#11CDEF', '#1171EF']} />
        <StatTile style={styles.cell} label="Bonus paid" value={inr(sm.total_bonus_paid)} icon="cash" colors={['#FB6340', '#FBB140']} />
      </View>

      <SearchBar value={search} onChangeText={setSearch} placeholder="Search referrer, friend or referral code" />
      <View style={{ height: 10 }} />
      <Segmented<Status>
        value={status}
        onChange={setStatus}
        options={[{ key: 'all', label: 'All' }, { key: 'active', label: 'Bonus earned' }, { key: 'pending', label: 'In progress' }]}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sorts}>
        <Text style={styles.sortLabel}>Sort</Text>
        {([['referrals', 'Most referrals', 'people'], ['earned', 'Top earners', 'cash'], ['newest', 'Recent', 'time']] as const).map(([k, l, ic]) => (
          <Pressable key={k} onPress={() => setSort(k)} style={[styles.sortChip, sort === k && styles.sortChipOn]}>
            <Ionicons name={ic as any} size={12} color={sort === k ? A.indigo : A.muted} />
            <Text style={[styles.sortText, sort === k && { color: A.indigo }]}>{l}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {loading && !refs.length ? (
        <SkeletonList rows={4} />
      ) : refs.length === 0 ? (
        <AdminCard><EmptyState icon="git-network-outline" title="No referrals found" text="Referrals appear when users join with a code." /></AdminCard>
      ) : (
        refs.map((g, idx) => {
          const open = !!expanded[g.referrer.id];
          const ratio = g.total_referrals ? g.active_referrals / g.total_referrals : 0;
          return (
            <AdminCard key={g.referrer.id} padded={false} style={{ marginBottom: 12 }}>
              <Pressable onPress={() => toggle(g.referrer.id)} style={styles.head}>
                <View>
                  <Initials name={g.referrer.name} size={46} tone={idx < 3 && sort !== 'newest' ? 'warning' : 'primary'} />
                  {idx < 3 && sort !== 'newest' ? (
                    <LinearGradient colors={idx === 0 ? ['#FFD600', '#FBB140'] : idx === 1 ? ['#CED4DA', '#ADB5BD'] : ['#E0A26E', '#B87333']} style={styles.rank}>
                      <Text style={styles.rankText}>{idx + 1}</Text>
                    </LinearGradient>
                  ) : null}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>{g.referrer.name}</Text>
                    {!g.referrer.is_active ? <Badge label="Blocked" tone="danger" /> : null}
                  </View>
                  <Text style={styles.meta} numberOfLines={1}>@{g.referrer.username} · code {g.referrer.referral_id}</Text>
                  <View style={styles.ratioRow}>
                    <View style={styles.track}>
                      <LinearGradient colors={['#2DCE89', '#2DCECC']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${Math.max(3, ratio * 100)}%` }]} />
                    </View>
                    <Text style={styles.ratioText}>{g.active_referrals}/{g.total_referrals} active</Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={styles.big}>{g.total_referrals}</Text>
                  <Text style={styles.earned}>{inr(g.total_earned)}</Text>
                </View>
              </Pressable>

              <View style={styles.footer}>
                <Pressable onPress={() => setOpenId(g.referrer.id)} style={styles.footBtn}>
                  <Ionicons name="person-circle-outline" size={15} color={A.indigo} />
                  <Text style={styles.footText}>Profile</Text>
                </Pressable>
                <View style={styles.footDivider} />
                <Pressable onPress={() => toggle(g.referrer.id)} style={styles.footBtn}>
                  <Text style={styles.footText}>{open ? 'Hide' : 'Show'} {g.referred_users.length} friend{g.referred_users.length === 1 ? '' : 's'}</Text>
                  <Feather name={open ? 'chevron-up' : 'chevron-down'} size={15} color={A.indigo} />
                </Pressable>
              </View>

              {open &&
                g.referred_users.map((u: any, i: number) => (
                  <Pressable key={u.id} onPress={() => setOpenId(u.id)} style={({ pressed }) => [styles.child, i === 0 && styles.childFirst, pressed && { backgroundColor: A.soft }]}>
                    <View style={styles.branch} />
                    <Initials name={u.name} size={34} tone={u.activity_reward_paid ? 'success' : 'info'} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.childName} numberOfLines={1}>{u.name}</Text>
                      <Text style={styles.meta} numberOfLines={1}>@{u.username} · joined {u.joined}</Text>
                      {u.activity_reward_paid ? (
                        <View style={{ marginTop: 4 }}><Badge label="Bonus earned" tone="success" icon="checkmark-circle" /></View>
                      ) : (
                        <View style={styles.ratioRow}>
                          <View style={styles.track}>
                            <View style={[styles.fill, { backgroundColor: A.orange, width: `${Math.max(4, (u.active_days / u.required_days) * 100)}%` }]} />
                          </View>
                          <Text style={styles.ratioText}>{u.active_days}/{u.required_days}d</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.childEarned}>{inr(u.earned)}</Text>
                  </Pressable>
                ))}
            </AdminCard>
          );
        })
      )}

      <UserDetailSheet visible={openId !== null} userId={openId} onClose={() => setOpenId(null)} api={api} onChanged={() => { load(); onChanged(); }} />
    </>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 14 },
  cell: { flexGrow: 1, flexBasis: '45%' },
  sorts: { alignItems: 'center', gap: 8, paddingVertical: 12 },
  sortLabel: { color: A.muted, fontSize: 12, fontWeight: '800', marginRight: 2 },
  sortChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: A.border },
  sortChipOn: { borderColor: A.indigo, backgroundColor: 'rgba(94,114,228,0.08)' },
  sortText: { color: A.text, fontSize: 12.5, fontWeight: '700' },

  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  rank: { position: 'absolute', right: -4, bottom: -4, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  rankText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: A.title, fontSize: 15.5, fontWeight: '800', flexShrink: 1 },
  meta: { color: A.muted, fontSize: 12 },
  ratioRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 7 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#EEF1F6', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  ratioText: { color: A.text, fontSize: 11, fontWeight: '800' },
  big: { color: A.title, fontSize: 22, fontWeight: '900' },
  earned: { color: A.greenDark, fontSize: 12.5, fontWeight: '900' },

  footer: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: A.divider },
  footBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 10 },
  footText: { color: A.indigo, fontWeight: '800', fontSize: 12.5 },
  footDivider: { width: 1, backgroundColor: A.divider },

  child: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingRight: 14, paddingLeft: 34, borderTopWidth: 1, borderTopColor: A.divider, backgroundColor: '#FBFCFE' },
  childFirst: { borderTopColor: A.border },
  branch: { position: 'absolute', left: 20, top: 0, bottom: 0, width: 2, backgroundColor: '#E3E8F4' },
  childName: { color: A.title, fontSize: 14, fontWeight: '800' },
  childEarned: { color: A.greenDark, fontWeight: '900', fontSize: 13 },
});
