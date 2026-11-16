// Admin › Draw control: today's status, set number, announce, and the 5 PM auto-announce countdown.
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, StyleSheet, Text, TextInput, View } from 'react-native';

import { AdminApi } from './Sheet';
import { A, AdminCard, Badge, Btn, CardHeader, IconShapeView, inr, KeyValue } from './ui';
import { useTimeFormat } from '@/utils/timeFormat';

const hms = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

export default function DrawControl({ api, onChanged }: { api: AdminApi; onChanged: () => void }) {
  const tf = useTimeFormat();
  const clock = (iso?: string | null) => (iso ? tf.clock(new Date(iso)) : '');
  const [st, setSt] = useState<any>(null);
  const [left, setLeft] = useState(0);
  const [num, setNum] = useState('');
  const [saving, setSaving] = useState(false);
  const [announcing, setAnnouncing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const load = useCallback(async () => {
    const r = await api('/api/admin/draw-status/');
    if (r.ok) {
      setSt(r.data);
      setLeft(r.data.seconds_to_auto || 0);
    }
  }, [api]);

  useEffect(() => {
    load();
    const poll = setInterval(load, 30000);
    return () => clearInterval(poll);
  }, [load]);

  // live countdown; refresh status when the auto time is reached
  useEffect(() => {
    if (!st || st.status === 'announced') return;
    const t = setInterval(() => {
      setLeft((s) => {
        if (s <= 1) {
          setTimeout(load, 2500);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [st, load]);

  const setNumber = () => {
    const n = parseInt(num, 10);
    if (isNaN(n) || n < 1 || n > 99) return Alert.alert('Invalid number', 'Enter a number between 1 and 99.');
    Alert.alert('Set lucky number', `Set #${n} as today’s lucky number? You can change it until the result is announced.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Set',
        onPress: async () => {
          setSaving(true);
          const r = await api('/api/admin/set-winning-number/', { method: 'POST', body: JSON.stringify({ winning_number: n }) });
          setSaving(false);
          if (r.ok) {
            setNum('');
            load();
            onChanged();
          } else Alert.alert('Error', r.data?.error || 'Could not set number');
        },
      },
    ]);
  };

  const announce = async () => {
    setConfirmOpen(false);
    setAnnouncing(true);
    const r = await api('/api/admin/announce-winners/', { method: 'POST' });
    setAnnouncing(false);
    if (r.ok) {
      Alert.alert('Result announced', `#${r.data.winning_number} · ${r.data.total_winners} winner(s) · ${inr(r.data.prize_per_winner, 2)} each`);
      load();
      onChanged();
    } else Alert.alert('Not announced', r.data?.error || 'Please try again.');
  };

  const announced = st?.status === 'announced';
  const hasNumber = !!st?.winning_number;

  return (
    <>
      {/* status hero */}
      <LinearGradient
        colors={announced ? ['#2DCE89', '#2DCECC'] : hasNumber ? ['#5E72E4', '#825EE4'] : ['#FB6340', '#FBB140']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.circle} />
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <Ionicons name={announced ? 'checkmark-circle' : 'time'} size={13} color="#FFFFFF" />
            <Text style={styles.heroBadgeText}>{announced ? `Announced${st?.announced_by === 'auto' ? ' automatically' : ' by admin'}` : 'Pending'}</Text>
          </View>
          <Text style={styles.heroDate}>{st ? new Date(st.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : ''}</Text>
        </View>
        <View style={styles.ball}>
          <Text style={styles.ballText}>{hasNumber ? st.winning_number : '?'}</Text>
        </View>
        <Text style={styles.heroCaption}>
          {announced
            ? `Published at ${clock(st.announced_at)}${st.number_source === 'auto_random' ? ' · random draw' : ''}`
            : hasNumber
              ? 'Lucky number set — not announced yet'
              : 'No lucky number set yet'}
        </Text>
        {!announced && st?.auto_will_run ? (
          <View style={styles.countBox}>
            <Text style={styles.countLabel}>{left > 0 ? 'Automatic draw in' : 'Drawing…'}</Text>
            <Text style={styles.count}>{hms(left)}</Text>
            <Text style={styles.countAt}>at {clock(st.auto_announce_at)} · only if no number is set</Text>
          </View>
        ) : null}
        {!announced && hasNumber && st?.auto_enabled ? (
          <View style={styles.countBox}>
            <Text style={styles.countLabel}>Automatic draw skipped today</Text>
            <Text style={styles.skipText}>You set the number — announce it yourself{st?.picking_open ? ' after picking closes' : ''}.</Text>
          </View>
        ) : null}
      </LinearGradient>

      <AdminCard style={{ marginTop: 14 }}>
        <View style={styles.kvRow}>
          <KeyValue label="Prize pool" value={st ? inr(st.prize_pool) : '—'} valueColor={A.greenDark} />
          <KeyValue label="Picks today" value={st ? String(st.picks_today) : '—'} />
          <KeyValue label={announced ? 'Winners' : 'Picking'} value={announced ? String(st.total_winners) : st?.picking_open ? 'Open' : 'Closed'} />
        </View>
        {announced ? (
          <View style={[styles.kvRow, { marginTop: 12 }]}>
            <KeyValue label="Paid to winners" value={inr(st.total_distributed, 2)} valueColor={A.greenDark} />
            <KeyValue label="Source" value={st.number_source === 'auto_random' ? 'Random draw' : 'Admin'} />
          </View>
        ) : null}
      </AdminCard>

      {!announced ? (
        <>
          <AdminCard style={{ marginTop: 14 }}>
            <CardHeader icon="dice-outline" title={hasNumber ? 'Change lucky number' : 'Set lucky number'} subtitle="Can be changed until the result is announced" />
            <View style={styles.inputWrap}>
              <Text style={styles.hash}>#</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                value={num}
                onChangeText={(t) => setNum(t.replace(/\D/g, '').slice(0, 2))}
                placeholder={hasNumber ? String(st.winning_number) : '00'}
                placeholderTextColor="#CED4DA"
                maxLength={2}
              />
            </View>
            <Btn title={hasNumber ? 'Update number' : 'Set number'} icon="checkmark-circle-outline" onPress={setNumber} loading={saving} disabled={!num} style={{ marginTop: 14 }} />
          </AdminCard>

          <AdminCard style={{ marginTop: 14 }}>
            <CardHeader icon="megaphone-outline" tone="warning" title="Announce now" subtitle={st?.picking_open ? 'Available after picking closes' : 'Credits winners and notifies all users'} />
            <Btn
              title="Announce result"
              icon="megaphone"
              tone="warning"
              onPress={() => setConfirmOpen(true)}
              loading={announcing}
              disabled={!hasNumber || st?.picking_open}
            />
          </AdminCard>
        </>
      ) : null}

      <AdminCard style={{ marginTop: 14 }}>
        <CardHeader icon="shield-checkmark-outline" tone="success" title="Automatic result" right={<Badge label={st?.auto_enabled ? 'On' : 'Off'} tone={st?.auto_enabled ? 'success' : 'default'} />} />
        <Rule icon="time-outline" text={`At ${clock(st?.auto_announce_at) || tf.clock('17:05')}, if you have NOT set a lucky number, the system draws one and announces the result automatically.`} />
        <Rule icon="shuffle-outline" text="The automatic number is drawn at random from 1–99 — every number has the same chance, whatever players picked." />
        <Rule icon="hand-left-outline" text="If you set a lucky number, the automatic draw does nothing that day — you announce the result yourself." />
        <Rule icon="lock-closed-outline" text="A result can only be published and paid once." />
      </AdminCard>

      <Modal visible={confirmOpen} transparent animationType="fade" onRequestClose={() => setConfirmOpen(false)}>
        <View style={styles.overlay}>
          <View style={styles.dialog}>
            <IconShapeView icon="megaphone" tone="warning" size={58} round />
            <Text style={styles.dialogTitle}>Announce #{st?.winning_number}?</Text>
            <Text style={styles.dialogText}>Prizes are credited to winners and every user sees the result. This can’t be undone.</Text>
            <View style={styles.dialogBtns}>
              <Btn title="Cancel" variant="outline" tone="default" onPress={() => setConfirmOpen(false)} style={{ flex: 1 }} />
              <Btn title="Announce" tone="warning" icon="megaphone" onPress={announce} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

function Rule({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.rule}>
      <Ionicons name={icon as any} size={16} color={A.indigo} style={{ marginTop: 1 }} />
      <Text style={styles.ruleText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 20, padding: 18, alignItems: 'center', overflow: 'hidden', shadowColor: '#32325D', shadowOpacity: 0.2, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  circle: { position: 'absolute', right: -60, top: -60, width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(255,255,255,0.12)' },
  heroTop: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.22)' },
  heroBadgeText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  heroDate: { color: 'rgba(255,255,255,0.9)', fontWeight: '700', fontSize: 13 },
  ball: { width: 104, height: 104, borderRadius: 52, marginTop: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  ballText: { color: A.title, fontSize: 48, fontWeight: '900' },
  heroCaption: { color: '#FFFFFF', fontWeight: '700', fontSize: 14, marginTop: 12 },
  countBox: { marginTop: 14, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 22, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.15)' },
  countLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 11.5, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  count: { color: '#FFFFFF', fontSize: 30, fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: 1 },
  countAt: { color: 'rgba(255,255,255,0.8)', fontSize: 12 },
  skipText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700', marginTop: 4, textAlign: 'center' },
  kvRow: { flexDirection: 'row', gap: 10 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 6, borderRadius: 16, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border },
  hash: { color: '#CED4DA', fontSize: 40, fontWeight: '900', marginRight: 4 },
  input: { color: A.title, fontSize: 58, fontWeight: '900', minWidth: 100, textAlign: 'center', paddingVertical: 0 },
  rule: { flexDirection: 'row', gap: 10, marginTop: 10 },
  ruleText: { flex: 1, color: A.text, fontSize: 13.5, lineHeight: 19 },
  overlay: { flex: 1, backgroundColor: 'rgba(15,30,61,0.6)', justifyContent: 'center', padding: 20 },
  dialog: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 22, alignItems: 'center', width: '100%', maxWidth: 440, alignSelf: 'center' },
  dialogTitle: { color: A.title, fontSize: 19, fontWeight: '900', marginTop: 12 },
  dialogText: { color: A.text, fontSize: 13.5, textAlign: 'center', marginTop: 6, marginBottom: 16, lineHeight: 19 },
  dialogBtns: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
});
