// Admin › Settings: runtime configuration (validated + audited on the server).
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { AdminApi } from './Sheet';
import { A, AdminCard, Btn, CardHeader } from './ui';

const GROUPS: { key: string; title: string; icon: string; tone: any; subtitle: string }[] = [
  { key: 'draw', title: 'Draw & prizes', icon: 'dice-outline', tone: 'primary', subtitle: 'Picking time, automatic draw, prize pool' },
  { key: 'payouts', title: 'Payouts', icon: 'card-outline', tone: 'success', subtitle: 'Withdrawal rules shown to users' },
  { key: 'rewards', title: 'Rewards & referrals', icon: 'gift-outline', tone: 'warning', subtitle: 'Ads and referral bonuses' },
  { key: 'security', title: 'Anti-fraud', icon: 'shield-outline', tone: 'danger', subtitle: 'Sign-up limits per device' },
  { key: 'app', title: 'App control', icon: 'phone-portrait-outline', tone: 'info', subtitle: 'Maintenance, announcement, forced update' },
  { key: 'company', title: 'Company & support', icon: 'business-outline', tone: 'default', subtitle: 'Shown on About and Help' },
];

export default function AdminSettings({ api }: { api: AdminApi }) {
  const [items, setItems] = useState<any[] | null>(null);
  const [draft, setDraft] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const r = await api('/api/admin/settings/');
    if (r.ok) {
      setItems(r.data.settings);
      setDraft({});
    }
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  const changed = useMemo(() => {
    const out: Record<string, any> = {};
    (items || []).forEach((it) => {
      if (it.key in draft && String(draft[it.key]) !== String(it.value)) out[it.key] = draft[it.key];
    });
    return out;
  }, [draft, items]);
  const count = Object.keys(changed).length;

  const save = () => {
    const risky = ['MAINTENANCE_MODE', 'WINNER_SHARE_PERCENT', 'MIN_APP_VERSION'].filter((k) => k in changed);
    const doSave = async () => {
      setSaving(true);
      const r = await api('/api/admin/settings/', { method: 'PUT', body: JSON.stringify({ changes: changed }) });
      setSaving(false);
      if (r.ok) {
        setErrors({});
        setItems(r.data.settings);
        setDraft({});
        Alert.alert('Saved', `${r.data.changed.length} setting(s) updated. The change is recorded in the audit log.`);
      } else {
        setErrors(r.data?.errors || {});
        Alert.alert('Not saved', r.data?.error || 'Please check the values.');
      }
    };
    if (risky.length) {
      Alert.alert('Confirm changes', `These affect all users immediately: ${risky.join(', ')}. Continue?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Save', onPress: doSave },
      ]);
    } else doSave();
  };

  if (!items) return <AdminCard><View style={{ padding: 30 }}><ActivityIndicator color={A.indigo} /></View></AdminCard>;

  return (
    <>
      {GROUPS.map((g) => {
        const rows = items.filter((it) => it.group === g.key);
        if (!rows.length) return null;
        return (
          <AdminCard key={g.key} style={{ marginBottom: 14 }}>
            <CardHeader icon={g.icon} tone={g.tone} title={g.title} subtitle={g.subtitle} />
            {rows.map((it, i) => {
              const value = it.key in draft ? draft[it.key] : it.value;
              const dirty = it.key in changed;
              const err = errors[it.key];
              return (
                <View key={it.key} style={[styles.row, i < rows.length - 1 && styles.divider]}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.label}>{it.label}</Text>
                      {dirty ? <View style={styles.dirty} /> : null}
                    </View>
                    {it.help ? <Text style={styles.help}>{it.help}</Text> : null}
                    {it.type !== 'bool' ? (
                      <TextInput
                        value={String(value ?? '')}
                        onChangeText={(t) => setDraft((d) => ({ ...d, [it.key]: t }))}
                        keyboardType={it.type === 'int' || it.type === 'decimal' ? 'decimal-pad' : 'default'}
                        multiline={it.type === 'str' && (it.max || 0) > 100}
                        placeholder={it.type === 'str' ? 'Not set' : ''}
                        placeholderTextColor="#ADB5BD"
                        style={[styles.input, dirty && { borderColor: A.indigo, backgroundColor: '#FFFFFF' }, !!err && { borderColor: A.red }]}
                      />
                    ) : null}
                    {err ? <Text style={styles.err}>{err}</Text> : null}
                  </View>
                  {it.type === 'bool' ? (
                    <Switch
                      value={!!value && String(value) !== 'false'}
                      onValueChange={(v) => setDraft((d) => ({ ...d, [it.key]: v }))}
                      trackColor={{ true: it.key === 'MAINTENANCE_MODE' ? A.red : A.indigo, false: '#DEE2E6' }}
                      thumbColor="#FFFFFF"
                    />
                  ) : null}
                </View>
              );
            })}
          </AdminCard>
        );
      })}

      <View style={styles.saveBar}>
        <Ionicons name="shield-checkmark" size={16} color={A.greenDark} />
        <Text style={styles.saveNote}>{count ? `${count} unsaved change(s)` : 'All changes are validated and logged'}</Text>
        <Btn title="Discard" variant="outline" tone="default" small onPress={() => { setDraft({}); setErrors({}); }} disabled={!count} />
        <Btn title="Save" tone="success" small icon="save-outline" onPress={save} loading={saving} disabled={!count} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  label: { color: A.title, fontSize: 14.5, fontWeight: '800' },
  help: { color: A.muted, fontSize: 12, marginTop: 2 },
  dirty: { width: 7, height: 7, borderRadius: 4, backgroundColor: A.indigo },
  input: { marginTop: 8, borderWidth: 1, borderColor: A.border, backgroundColor: A.soft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, color: A.title, fontSize: 14.5 },
  err: { color: A.red, fontSize: 12, marginTop: 4, fontWeight: '600' },
  saveBar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 12, shadowColor: '#32325D', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  saveNote: { flex: 1, color: A.text, fontSize: 12.5, fontWeight: '700' },
});
