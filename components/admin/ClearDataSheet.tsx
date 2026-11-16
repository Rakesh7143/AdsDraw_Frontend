// Clear selected data for one user. Financial records are protected server-side.
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import Sheet, { AdminApi } from './Sheet';
import { A, AdminCard, Btn } from './ui';

export default function ClearDataSheet({ visible, onClose, user, api, onCleared }: {
  visible: boolean;
  onClose: () => void;
  user: any;
  api: AdminApi;
  onCleared: () => void;
}) {
  const [cats, setCats] = useState<any[]>([]);
  const [note, setNote] = useState('');
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible || !user) return;
    setPicked({});
    setConfirm('');
    setLoading(true);
    api(`/api/admin/users/${user.id}/clear-data/`).then((r) => {
      if (r.ok) {
        setCats(r.data.categories || []);
        setNote(r.data.protected || '');
      } else Alert.alert('Error', r.data?.error || 'Could not load');
      setLoading(false);
    });
  }, [visible, user, api]);

  if (!user) return null;
  const chosen = Object.keys(picked).filter((k) => picked[k]);
  const total = cats.filter((c) => picked[c.key]).reduce((s, c) => s + (c.count || 0), 0);
  const ready = chosen.length > 0 && confirm.trim() === user.username;

  const clear = async () => {
    setBusy(true);
    const r = await api(`/api/admin/users/${user.id}/clear-data/`, { method: 'POST', body: JSON.stringify({ types: chosen, confirm: confirm.trim() }) });
    setBusy(false);
    if (r.ok) {
      const n = Object.values(r.data.deleted || {}).reduce((s: number, v: any) => s + Number(v || 0), 0);
      Alert.alert('Data cleared', `${n} record(s) removed for ${user.username}.`);
      onCleared();
      onClose();
    } else Alert.alert('Not cleared', r.data?.error || 'Please try again.');
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Clear user data"
      subtitle={`@${user.username}`}
      footer={<Btn title={chosen.length ? `Clear ${total} record(s)` : 'Select data to clear'} tone="danger" icon="trash-outline" onPress={clear} loading={busy} disabled={!ready} />}
    >
      <View style={styles.warn}>
        <Ionicons name="shield-checkmark" size={18} color={A.greenDark} />
        <Text style={styles.warnText}>{note || 'Financial records are never deleted.'}</Text>
      </View>

      <Text style={styles.group}>CHOOSE WHAT TO CLEAR</Text>
      <AdminCard padded={false}>
        {loading ? (
          <View style={{ padding: 24 }}><ActivityIndicator color={A.indigo} /></View>
        ) : (
          cats.map((c, i) => {
            const on = !!picked[c.key];
            const empty = !c.count;
            return (
              <Pressable
                key={c.key}
                disabled={empty}
                onPress={() => setPicked((p) => ({ ...p, [c.key]: !p[c.key] }))}
                style={[styles.row, i < cats.length - 1 && styles.divider, empty && { opacity: 0.45 }]}
              >
                <View style={[styles.box, on && styles.boxOn]}>{on ? <Ionicons name="checkmark" size={15} color="#FFFFFF" /> : null}</View>
                <Text style={styles.label}>{c.label}</Text>
                <View style={styles.count}><Text style={styles.countText}>{c.count}</Text></View>
              </Pressable>
            );
          })
        )}
      </AdminCard>

      <Text style={styles.group}>CONFIRM</Text>
      <AdminCard>
        <Text style={styles.confirmText}>
          Type <Text style={{ fontWeight: '900', color: A.title }}>{user.username}</Text> to confirm. This cannot be undone.
        </Text>
        <TextInput
          value={confirm}
          onChangeText={setConfirm}
          placeholder={user.username}
          placeholderTextColor="#CED4DA"
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.input, ready && { borderColor: A.red }]}
        />
      </AdminCard>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  warn: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: 12, backgroundColor: 'rgba(45,206,137,0.1)' },
  warnText: { flex: 1, color: A.greenDark, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  group: { color: A.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 1, marginTop: 18, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: '#CED4DA', alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: A.red, borderColor: A.red },
  label: { flex: 1, color: A.title, fontSize: 14.5, fontWeight: '700' },
  count: { minWidth: 30, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: A.soft, alignItems: 'center' },
  countText: { color: A.text, fontWeight: '800', fontSize: 12.5 },
  confirmText: { color: A.text, fontSize: 13.5, marginBottom: 10 },
  input: { borderWidth: 1, borderColor: A.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: A.title, backgroundColor: A.soft },
});
