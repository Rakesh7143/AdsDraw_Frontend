// Admin › Picks › Export: choose a date range and download every user's picks, wins and
// losses as an Excel (.xlsx) file. The server returns a one-time link (valid 5 minutes)
// that opens in the phone's browser, which saves the file to Downloads.
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { DateField, daysBetween, Preset, PRESETS, ymd } from './DateControls';
import Sheet, { AdminApi } from './Sheet';
import { A, Btn } from './ui';
import { friendlyError } from '@/utils/friendlyError';

/**
 * Ask the server for a one-time link and open it in the browser, which saves the .xlsx.
 * Returns a short status message, or null if the admin cancelled or it failed (an alert is shown).
 */
export async function downloadPicksExcel(api: AdminApi, from: string, to: string): Promise<string | null> {
  const name = from === to ? `picks_${from}.xlsx` : `picks_${from}_to_${to}.xlsx`;
  const r = await api('/api/admin/picks/export-link/', { method: 'POST', body: JSON.stringify({ from, to }) });
  if (!r.ok) {
    Alert.alert('Could not export', r.data?.error || 'Please try again.');
    return null;
  }
  const open = async () => {
    await Linking.openURL(r.data.url);
    return `Downloading ${r.data.rows} picks. Check your browser downloads for ${name}`;
  };
  if (r.data.rows > 0) return open();
  return new Promise((resolve) =>
    Alert.alert('No picks on these dates', 'The file will only have empty sheets. Download anyway?', [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
      { text: 'Download', onPress: () => open().then(resolve, () => resolve(null)) },
    ])
  );
}

export default function PicksExportSheet({ visible, onClose, api, initialDate }: { visible: boolean; onClose: () => void; api: AdminApi; initialDate?: string }) {
  const today = ymd(new Date());
  const [from, setFrom] = useState(initialDate || today);
  const [to, setTo] = useState(initialDate || today);
  const [preset, setPreset] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<string>('');

  useEffect(() => {
    if (visible) {
      const d = initialDate && initialDate <= today ? initialDate : today;
      setFrom(d);
      setTo(d);
      setPreset(null);
      setLast('');
    }
  }, [visible, initialDate, today]);

  const choose = (p: Preset) => {
    const [a, b] = p.range();
    setFrom(a);
    setTo(b);
    setPreset(p.key);
  };
  const setFromSafe = (v: string) => {
    setFrom(v);
    if (v > to) setTo(v);
    setPreset(null);
  };
  const setToSafe = (v: string) => {
    setTo(v);
    if (v < from) setFrom(v);
    setPreset(null);
  };

  const nDays = daysBetween(from, to);
  const tooLong = nDays > 366;

  const download = async () => {
    if (tooLong) return;
    setBusy(true);
    try {
      const msg = await downloadPicksExcel(api, from, to);
      if (msg) setLast(msg);
    } catch (e: any) {
      Alert.alert('Could not export', friendlyError(e, 'Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Export picks to Excel"
      subtitle="Every user’s picked numbers, wins and losses for the dates you choose"
      footer={<Btn title={busy ? 'Preparing…' : `Download Excel (${nDays} day${nDays === 1 ? '' : 's'})`} icon="download-outline" tone="success" onPress={download} loading={busy} disabled={tooLong} />}>
      <Text style={s.label}>Quick ranges</Text>
      <View style={s.presets}>
        {PRESETS.map((p) => (
          <Pressable key={p.key} onPress={() => choose(p)} style={[s.preset, preset === p.key && s.presetOn]}>
            <Text style={[s.presetText, preset === p.key && { color: A.indigo }]}>{p.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={[s.label, { marginTop: 18 }]}>Or choose dates</Text>
      <DateField label="From" value={from} max={today} onChange={setFromSafe} />
      <DateField label="To" value={to} min={from} max={today} onChange={setToSafe} />
      {tooLong ? <Text style={s.warn}>Choose at most 366 days.</Text> : null}

      <View style={s.info}>
        <Ionicons name="document-text-outline" size={18} color={A.indigo} />
        <View style={{ flex: 1 }}>
          <Text style={s.infoTitle}>The file has 4 sheets</Text>
          <Text style={s.infoText}>
            Picks: every pick with date, time, user name, username, email, phone, picked number, winning number, Won / Lost / Pending and prize.{'\n'}
            Users: each user’s total picks, wins, losses, pending, win rate and total prize.{'\n'}
            By number: each picked number with how many users chose it and their names.{'\n'}
            Daily results: winning number, picks, players, winners and amount paid for each day.
          </Text>
        </View>
      </View>
      {last ? (
        <View style={s.done}>
          <Ionicons name="checkmark-circle" size={18} color={A.greenDark} />
          <Text style={s.doneText}>{last}</Text>
        </View>
      ) : null}
      <Text style={s.note}>The download link opens in your browser and expires after 5 minutes. Each export is recorded in the audit log.</Text>
    </Sheet>
  );
}

const s = StyleSheet.create({
  label: { color: A.muted, fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8 },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preset: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border },
  presetOn: { borderColor: A.indigo, backgroundColor: '#EEF0FD' },
  presetText: { color: A.text, fontSize: 13, fontWeight: '700' },
  warn: { color: A.red, fontSize: 12.5, fontWeight: '700', marginTop: 8 },
  info: { flexDirection: 'row', gap: 10, marginTop: 18, padding: 12, borderRadius: 14, backgroundColor: '#F3F5FF', borderWidth: 1, borderColor: '#DDE2FB' },
  infoTitle: { color: A.title, fontWeight: '800', fontSize: 13 },
  infoText: { color: A.text, fontSize: 12, lineHeight: 17, marginTop: 3 },
  done: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: '#E8FBF2' },
  doneText: { flex: 1, color: A.greenDark, fontSize: 12.5, fontWeight: '700' },
  note: { color: A.muted, fontSize: 11.5, lineHeight: 16, marginTop: 12 },
});
