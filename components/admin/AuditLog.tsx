// Admin › Audit log: who did what, when. "Clear" removes old (or all) entries; the server
// then records the clear itself, so there is always a trace of who cleared the log.
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { IconShape, IconTone } from '@/constants/brand';
import Sheet, { AdminApi } from './Sheet';
import { A, AdminCard, Btn, EmptyState, SearchBar } from './ui';
import { useTimeFormat } from '@/utils/timeFormat';

const FILTERS = [
  { key: '', label: 'All' },
  { key: 'draw', label: 'Draw' },
  { key: 'payout', label: 'Payouts' },
  { key: 'user', label: 'Users' },
  { key: 'settings', label: 'Settings' },
  { key: 'system', label: 'System' },
];
const CLEAR_OPTIONS: { days: number | null; label: string; hint: string }[] = [
  { days: 30, label: 'Older than 30 days', hint: 'Keep the last month' },
  { days: 90, label: 'Older than 90 days', hint: 'Keep the last 3 months' },
  { days: null, label: 'Everything', hint: 'Start a fresh log' },
];
const LOOK: Record<string, { icon: string; tone: IconTone }> = {
  audit: { icon: 'trash', tone: 'danger' },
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
  const [clearOpen, setClearOpen] = useState(false);
  const [clearDays, setClearDays] = useState<number | null>(30);
  const [clearing, setClearing] = useState(false);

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

  const clear = () => {
    const what = clearDays ? `entries older than ${clearDays} days` : 'every entry';
    Alert.alert('Clear audit log?', `This permanently deletes ${what}. It can’t be undone. The clear itself will be logged under your name.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: async () => {
          setClearing(true);
          try {
            const r = await api('/api/admin/audit-log/clear/', {
              method: 'POST',
              body: JSON.stringify({ confirm: 'CLEAR', ...(clearDays ? { older_than_days: clearDays } : {}) }),
            });
            if (!r.ok) {
              Alert.alert('Could not clear', r.data?.error || 'Please try again.');
              return;
            }
            setClearOpen(false);
            Alert.alert('Audit log cleared', r.data.message);
            load();
          } catch {
            Alert.alert('Could not clear', 'Check your connection and try again.');
          } finally {
            setClearing(false);
          }
        },
      },
    ]);
  };

  return (
    <>
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}><SearchBar value={search} onChangeText={setSearch} placeholder="Search admin, user or action" /></View>
        <Pressable onPress={() => setClearOpen(true)} style={({ pressed }) => [styles.clearBtn, pressed && { opacity: 0.8 }]} accessibilityLabel="Clear audit log">
          <Ionicons name="trash-outline" size={18} color={A.red} />
          <Text style={styles.clearText}>Clear</Text>
        </Pressable>
      </View>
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

      <Sheet visible={clearOpen} onClose={() => setClearOpen(false)} tall={false} title="Clear audit log" subtitle="Choose which entries to delete"
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn title="Cancel" variant="outline" tone="default" onPress={() => setClearOpen(false)} style={{ flex: 1 }} />
            <Btn title="Clear entries" icon="trash-outline" tone="danger" loading={clearing} onPress={clear} style={{ flex: 2 }} />
          </View>
        }>
        <AdminCard padded={false}>
          {CLEAR_OPTIONS.map((o, i) => {
            const on = clearDays === o.days;
            return (
              <Pressable key={o.label} onPress={() => setClearDays(o.days)} style={[styles.option, i < CLEAR_OPTIONS.length - 1 && styles.divider]}>
                <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.radioDot} /> : null}</View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionLabel, !o.days && { color: A.red }]}>{o.label}</Text>
                  <Text style={styles.meta}>{o.hint}</Text>
                </View>
              </Pressable>
            );
          })}
        </AdminCard>
        <View style={styles.note}>
          <Ionicons name="information-circle-outline" size={16} color={A.muted} />
          <Text style={styles.noteText}>A record of this clear (who, when, how many) is kept as the first entry of the new log.</Text>
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  clearBtn: { height: 46, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(245,54,92,0.35)' },
  clearText: { color: A.red, fontSize: 13.5, fontWeight: '800' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15 },
  optionLabel: { color: A.title, fontSize: 15, fontWeight: '800' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#CED4DA', alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: A.indigo },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: A.indigo },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 12, paddingHorizontal: 4 },
  noteText: { flex: 1, color: A.muted, fontSize: 12.5, lineHeight: 18 },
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
