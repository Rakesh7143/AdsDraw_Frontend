// Platform maintenance: purge old technical data (codes, ad logs, expired sessions).
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AdminApi } from './Sheet';
import { A, AdminCard, Btn, CardHeader } from './ui';

const AGES = [7, 30, 90];

export default function CleanupCard({ api }: { api: AdminApi }) {
  const [days, setDays] = useState(30);
  const [cats, setCats] = useState<any[]>([]);
  const [picked, setPicked] = useState<Record<string, boolean>>({ otps: true, expired_tokens: true });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await api(`/api/admin/cleanup/?days=${days}`);
    if (r.ok) setCats(r.data.categories || []);
  }, [api, days]);

  useEffect(() => {
    load();
  }, [load]);

  const chosen = Object.keys(picked).filter((k) => picked[k]);
  const total = cats.filter((c) => picked[c.key]).reduce((s, c) => s + c.count, 0);

  const run = () =>
    Alert.alert('Clean up data', `Permanently delete ${total} old record(s)?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          const r = await api('/api/admin/cleanup/', { method: 'POST', body: JSON.stringify({ days, types: chosen }) });
          setBusy(false);
          if (r.ok) {
            const n = Object.values(r.data.deleted || {}).reduce((s: number, v: any) => s + Number(v || 0), 0);
            Alert.alert('Cleanup done', `${n} record(s) removed.`);
            load();
          } else Alert.alert('Error', r.data?.error || 'Cleanup failed');
        },
      },
    ]);

  return (
    <AdminCard>
      <CardHeader icon="trash-bin-outline" tone="danger" title="Data cleanup" subtitle="Remove old technical data to keep the database lean" />
      <Text style={styles.label}>Older than</Text>
      <View style={styles.ages}>
        {AGES.map((d) => (
          <Pressable key={d} onPress={() => setDays(d)} style={[styles.age, days === d && styles.ageOn]}>
            <Text style={[styles.ageText, days === d && { color: '#FFFFFF' }]}>{d} days</Text>
          </Pressable>
        ))}
      </View>
      {cats.map((c) => {
        const on = !!picked[c.key];
        return (
          <Pressable key={c.key} onPress={() => setPicked((p) => ({ ...p, [c.key]: !p[c.key] }))} style={styles.row}>
            <View style={[styles.box, on && styles.boxOn]}>{on ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}</View>
            <Text style={styles.rowText}>{c.label}</Text>
            <Text style={styles.rowCount}>{c.count}</Text>
          </Pressable>
        );
      })}
      <Text style={styles.note}>User accounts, wallets, picks, prizes and payouts are not affected.</Text>
      <Btn title={total ? `Delete ${total} record(s)` : 'Nothing to clean'} tone="danger" variant="soft" icon="trash-outline" onPress={run} loading={busy} disabled={!total} style={{ marginTop: 12 }} />
    </AdminCard>
  );
}

const styles = StyleSheet.create({
  label: { color: A.muted, fontSize: 12, fontWeight: '800', marginBottom: 8 },
  ages: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  age: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: A.border },
  ageOn: { backgroundColor: A.red, borderColor: A.red },
  ageText: { color: A.text, fontWeight: '800', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: '#CED4DA', alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: A.red, borderColor: A.red },
  rowText: { flex: 1, color: A.title, fontSize: 14, fontWeight: '700' },
  rowCount: { color: A.text, fontWeight: '900' },
  note: { color: A.muted, fontSize: 12, marginTop: 6 },
});
