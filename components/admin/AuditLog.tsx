// Admin › Audit log: who did what, when (immutable server-side record).
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { IconShape, IconTone } from '@/constants/brand';
import { AdminApi } from './Sheet';
import { A, AdminCard, EmptyState, SearchBar } from './ui';
import { useTimeFormat } from '@/utils/timeFormat';

const FILTERS = [
  { key: '', label: 'All' },
  { key: 'draw', label: 'Draw' },
  { key: 'payout', label: 'Payouts' },
  { key: 'user', label: 'Users' },
  { key: 'settings', label: 'Settings' },
  { key: 'system', label: 'System' },
];
const LOOK: Record<string, { icon: string; tone: IconTone }> = {
  draw: { icon: 'dice', tone: 'primary' },
  payout: { icon: 'card', tone: 'success' },
  user: { icon: 'person', tone: 'info' },
  settings: { icon: 'settings', tone: 'warning' },
  system: { icon: 'server', tone: 'default' },
};

export default function AuditLog({ api }: { api: AdminApi }) {
  const [filter, setFilter] = useState('');
  const tf = useTimeFormat();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [items, setItems] = useState<any[] | null>(null);
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const url = useCallback((before?: number) => `/api/admin/audit-log/?action=${filter}&search=${encodeURIComponent(q)}${before ? `&before=${before}` : ''}`, [filter, q]);

  const load = useCallback(async () => {
    setItems(null);
    const r = await api(url());
    setItems(r.ok ? r.data.items : []);
    setMore(!!r.data?.has_more);
  }, [api, url]);

  useEffect(() => {
    load();
  }, [load]);

  const loadMore = async () => {
    if (!items?.length) return;
    const r = await api(url(items[items.length - 1].id));
    if (r.ok) {
      setItems((l) => [...(l || []), ...r.data.items]);
      setMore(r.data.has_more);
    }
  };

  return (
    <>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search admin, user or action" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {FILTERS.map((f) => (
          <Pressable key={f.key || 'all'} onPress={() => setFilter(f.key)} style={[styles.chip, filter === f.key && styles.chipOn]}>
            <Text style={[styles.chipText, filter === f.key && { color: '#FFFFFF' }]}>{f.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {items === null ? (
        <AdminCard><View style={{ padding: 30 }}><ActivityIndicator color={A.indigo} /></View></AdminCard>
      ) : items.length === 0 ? (
        <AdminCard><EmptyState icon="document-text-outline" title="No entries" text="Admin actions will appear here." /></AdminCard>
      ) : (
        <AdminCard padded={false}>
          {items.map((e, i) => {
            const look = LOOK[e.action.split('.')[0]] || LOOK.system;
            const expanded = open === e.id;
            return (
              <Pressable key={e.id} onPress={() => setOpen(expanded ? null : e.id)} style={[styles.row, i < items.length - 1 && styles.divider]}>
                <View style={[styles.icon, { backgroundColor: IconShape[look.tone].bg }]}>
                  <Ionicons name={look.icon as any} size={16} color={IconShape[look.tone].fg} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.summary} numberOfLines={expanded ? undefined : 2}>{e.summary || e.action}</Text>
                  <Text style={styles.meta}>
                    {e.admin || 'system'} · {tf.dateTime(e.at)}
                    {e.ip ? ` · ${e.ip}` : ''}
                  </Text>
                  {expanded && e.details && Object.keys(e.details).length ? (
                    <Text style={styles.details}>{JSON.stringify(e.details, null, 2)}</Text>
                  ) : null}
                </View>
                <Text style={styles.action}>{e.action}</Text>
              </Pressable>
            );
          })}
          {more ? (
            <Pressable onPress={loadMore} style={styles.more}><Text style={styles.moreText}>Load more</Text></Pressable>
          ) : null}
        </AdminCard>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  chips: { gap: 8, paddingVertical: 12 },
  chip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: A.border },
  chipOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  chipText: { color: A.text, fontWeight: '700', fontSize: 12.5 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  icon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  summary: { color: A.title, fontSize: 13.5, fontWeight: '700' },
  meta: { color: A.muted, fontSize: 11.5, marginTop: 2 },
  details: { color: A.text, fontSize: 11.5, fontFamily: 'monospace', backgroundColor: A.soft, padding: 8, borderRadius: 8, marginTop: 8 },
  action: { color: A.muted, fontSize: 10.5, fontWeight: '800' },
  more: { alignItems: 'center', paddingVertical: 14, borderTopWidth: 1, borderTopColor: A.divider },
  moreText: { color: A.indigo, fontWeight: '800' },
});
