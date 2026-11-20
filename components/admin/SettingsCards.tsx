// Admin › Settings: dedicated cards for game coins, storage clean-up (data retention)
// and "Reset all settings". Values are edited in the page draft and saved with the Save bar,
// except "Run clean-up now" and "Reset", which act immediately after confirmation.
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { formatDateTime, useTimeFormat } from '@/utils/timeFormat';
import Sheet, { AdminApi } from './Sheet';
import { A, AdminCard, Badge, Btn, CardHeader } from './ui';

type CardProps = {
  rows: any[]; draft: Record<string, any>; setDraft: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  changed: Record<string, any>; errors: Record<string, string>;
};
const useVal = ({ rows, draft }: CardProps) => {
  const item = (k: string) => rows.find((r) => r.key === k);
  const val = (k: string) => (k in draft ? draft[k] : item(k)?.value);
  return { item, val };
};
const num = (n: any) => Number(n || 0).toLocaleString('en-IN');

// ── shared: preset chips + custom number ───────────────────
function NumberPicker({ title, value, unit, presets, min, max, dirty, error, help, onChange, big }: {
  title: string; value: any; unit: string; presets: { v: number; l: string }[]; min?: number; max?: number;
  dirty?: boolean; error?: string; help?: string; onChange: (v: any) => void; big?: string;
}) {
  return (
    <View style={s.block}>
      <View style={s.blockHead}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
          <Text style={s.label}>{title}</Text>
          {dirty ? <View style={s.dirty} /> : null}
        </View>
        <Text style={s.value}>{big ?? `${num(value)} ${unit}`}</Text>
      </View>
      <View style={s.chips}>
        {presets.map((p) => {
          const on = String(p.v) === String(value);
          return (
            <Pressable key={p.v} onPress={() => onChange(p.v)} style={[s.chip, on && s.chipOn]}>
              <Text style={[s.chipText, on && { color: '#FFFFFF' }]}>{p.l}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={s.customRow}>
        <Text style={s.muted}>Custom</Text>
        <TextInput
          value={String(value ?? '')}
          onChangeText={(t) => onChange(t.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          style={[s.customInput, dirty && { borderColor: A.indigo, backgroundColor: '#FFFFFF' }, !!error && { borderColor: A.red }]}
        />
        <Text style={s.muted}>{unit}{min !== undefined ? ` (${min}–${max})` : ''}</Text>
      </View>
      {error ? <Text style={s.err}>{error}</Text> : help ? <Text style={s.help}>{help}</Text> : null}
    </View>
  );
}

// ── game coins ─────────────────────────────────────────────
export function GameCoinsCard(props: CardProps) {
  const { item, val } = useVal(props);
  const { setDraft, changed, errors } = props;
  if (!item('GAME_DAILY_COINS_MAX')) return null;
  const set = (k: string) => (v: any) => setDraft((d) => ({ ...d, [k]: v }));
  const n = (k: string) => Number(val(k)) || 0;
  const lo = n('GAME_DAILY_COINS_MIN'), hi = n('GAME_DAILY_COINS_MAX');
  const first = n('GAME_FIRST_WIN_COINS'), winLo = n('GAME_WIN_COINS_MIN'), winHi = n('GAME_WIN_COINS_MAX');
  const bonusMin = n('GAME_PLAYTIME_BONUS_MINUTES'), bonus = n('GAME_PLAYTIME_BONUS_COINS');
  const picker = (k: string, title: string, unit: string, presets: number[], help?: string) => (
    <NumberPicker title={title} value={val(k)} unit={unit} min={item(k)?.min} max={item(k)?.max}
      presets={presets.map((v) => ({ v, l: v ? String(v) : 'Off' }))}
      dirty={k in changed} error={errors[k]} help={help} onChange={set(k)} />
  );

  return (
    <AdminCard style={{ marginBottom: 14 }}>
      <CardHeader icon="game-controller-outline" tone="gold" title="Mini games & coins" subtitle="What players can earn from games each day" />
      <LinearGradient colors={['#7A4A00', '#D4A017']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.coinHero}>
        <View style={s.coinIcon}><Ionicons name="logo-bitcoin" size={22} color="#FFFFFF" /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.coinBig}>{lo === hi ? num(hi) : `${num(lo)}–${num(hi)}`} coins / day max</Text>
          <Text style={s.coinSub}>
            1st win {num(first)} · later wins {num(winLo)}–{num(winHi)}{bonus ? ` · +${num(bonus)} after ${bonusMin} min` : ''} · all inside the limit
          </Text>
        </View>
      </LinearGradient>

      {picker('GAME_DAILY_COINS_MIN', 'Daily limit: lowest', 'coins', [0, 60, 80, 100], 'Each player gets a hidden limit between lowest and highest every day. Players never see it.')}
      {picker('GAME_DAILY_COINS_MAX', 'Daily limit: highest', 'coins', [0, 80, 100, 150], 'Wins, bonus coins and the play-time bonus all count toward it. 0 stops game coins.')}
      <View style={s.divider} />
      {picker('GAME_FIRST_WIN_COINS', 'First win of the day', 'coins', [0, 20, 30, 40], 'Paid once a day for the first win in any game. 40 is the most.')}
      {picker('GAME_WIN_COINS_MIN', 'Later wins: fewest', 'coins', [1, 5, 10], 'Each later win pays a random amount between fewest and most.')}
      {picker('GAME_WIN_COINS_MAX', 'Later wins: most', 'coins', [10, 20, 30, 40])}
      <View style={s.divider} />
      {picker('GAME_PLAYTIME_BONUS_COINS', 'Play-time bonus', 'coins', [0, 5, 10, 20], 'Once a day after the time below. Counts toward the daily limit.')}
      <NumberPicker title="…after playing" value={val('GAME_PLAYTIME_BONUS_MINUTES')} unit="min" min={item('GAME_PLAYTIME_BONUS_MINUTES')?.min} max={item('GAME_PLAYTIME_BONUS_MINUTES')?.max}
        presets={[15, 30, 45, 60, 90, 120].map((v) => ({ v, l: `${v} min` }))}
        dirty={'GAME_PLAYTIME_BONUS_MINUTES' in changed} error={errors.GAME_PLAYTIME_BONUS_MINUTES} onChange={set('GAME_PLAYTIME_BONUS_MINUTES')} />
      <View style={s.note}>
        <Ionicons name="information-circle" size={17} color={A.indigo} />
        <Text style={s.noteText}>Applies to the next play. Coins already earned today are kept. Pickup coins in games are always small (2–10). The coin-to-cash rate is not changed here.</Text>
      </View>
    </AdminCard>
  );
}

// ── storage / data retention ───────────────────────────────
export function StorageCard(props: CardProps & { api: AdminApi }) {
  const { item, val } = useVal(props);
  const { setDraft, changed, errors, api } = props;
  const tf = useTimeFormat();
  const [info, setInfo] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const days = Number(val('DATA_RETENTION_DAYS')) || 30;
  const on = !!val('DATA_RETENTION_ENABLED') && String(val('DATA_RETENTION_ENABLED')) !== 'false';
  const cats: string[] = String(val('DATA_RETENTION_CATEGORIES') || '').split(',').filter(Boolean);
  const dirty = ['DATA_RETENTION_ENABLED', 'DATA_RETENTION_DAYS', 'DATA_RETENTION_CATEGORIES'].some((k) => k in changed);

  const load = useCallback(async (d: number) => {
    setLoading(true);
    const r = await api(`/api/admin/retention/?days=${d}`);
    if (r.ok) setInfo(r.data);
    setLoading(false);
  }, [api]);

  useEffect(() => {
    const t = setTimeout(() => days >= 7 && days <= 365 && load(days), 350);
    return () => clearTimeout(t);
  }, [days, load]);

  if (!item('DATA_RETENTION_DAYS')) return null;
  const toggleCat = (k: string) => {
    const next = cats.includes(k) ? cats.filter((c) => c !== k) : [...cats, k];
    setDraft((d) => ({ ...d, DATA_RETENTION_CATEGORIES: next.join(',') }));
  };
  const toRemove = (info?.categories || []).filter((c: any) => cats.includes(c.key)).reduce((a: number, c: any) => a + c.count, 0);
  const last = info?.runs?.[0];

  const runNow = () => {
    if (dirty) {
      Alert.alert('Save first', 'Save your storage changes before running the clean-up.');
      return;
    }
    Alert.alert('Clean up now', `Permanently remove ${num(toRemove)} record(s) older than ${days} days? Payments and transactions are kept.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clean up', style: 'destructive', onPress: async () => {
          setRunning(true);
          const r = await api('/api/admin/retention/', { method: 'POST', body: '{}' });
          setRunning(false);
          if (r.ok) {
            Alert.alert('Done', `${num(r.data.total)} old record(s) removed.`);
            load(days);
          } else Alert.alert('Clean-up failed', r.data?.error || 'Please try again.');
        },
      },
    ]);
  };

  return (
    <AdminCard style={{ marginBottom: 14 }}>
      <CardHeader icon="server-outline" tone="info" title="Storage & clean-up" subtitle="Old history is removed automatically"
        right={<Badge label={on ? `Keep ${days} days` : 'Off'} tone={on ? 'success' : 'default'} icon={on ? 'refresh-circle' : 'pause'} />} />

      <View style={[s.row, s.divider]}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={s.label}>Automatic daily clean-up</Text>
            {'DATA_RETENTION_ENABLED' in changed ? <View style={s.dirty} /> : null}
          </View>
          <Text style={s.help}>Runs once a day after 2 AM. You can also run it now.</Text>
        </View>
        <Switch value={on} onValueChange={(v) => setDraft((d) => ({ ...d, DATA_RETENTION_ENABLED: v }))} trackColor={{ true: A.green, false: '#DEE2E6' }} thumbColor="#FFFFFF" />
      </View>

      <NumberPicker title="Keep history for" value={val('DATA_RETENTION_DAYS')} unit="days" min={7} max={365}
        presets={[7, 15, 30, 60, 90, 180].map((v) => ({ v, l: `${v} days` }))}
        dirty={'DATA_RETENTION_DAYS' in changed} error={errors.DATA_RETENTION_DAYS} onChange={(v) => setDraft((d) => ({ ...d, DATA_RETENTION_DAYS: v }))} />

      <View style={[s.blockHead, { marginTop: 4 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
          <Text style={s.label}>What gets cleaned up</Text>
          {'DATA_RETENTION_CATEGORIES' in changed ? <View style={s.dirty} /> : null}
        </View>
        {loading ? <ActivityIndicator size="small" color={A.indigo} /> : <Text style={s.muted}>older than {days} days</Text>}
      </View>
      <View style={s.catList}>
        {(info?.categories || []).map((c: any, i: number, arr: any[]) => {
          const picked = cats.includes(c.key);
          return (
            <Pressable key={c.key} onPress={() => toggleCat(c.key)} style={[s.cat, i < arr.length - 1 && s.catDivider]}>
              <View style={[s.check, picked && s.checkOn]}>{picked ? <Feather name="check" size={13} color="#FFFFFF" /> : null}</View>
              <View style={{ flex: 1 }}>
                <Text style={[s.catLabel, !picked && { color: A.muted }]}>{c.label}</Text>
                <Text style={s.catHelp} numberOfLines={2}>{c.help}</Text>
              </View>
              <View style={[s.count, c.count && picked ? s.countHot : null]}>
                <Text style={[s.countText, c.count && picked ? { color: A.orange } : null]}>{num(c.count)}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {errors.DATA_RETENTION_CATEGORIES ? <Text style={s.err}>{errors.DATA_RETENTION_CATEGORIES}</Text> : null}

      <View style={s.protect}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <Ionicons name="shield-checkmark" size={16} color={A.greenDark} />
          <Text style={s.protectTitle}>Never removed</Text>
        </View>
        <Text style={s.protectText}>{(info?.protected || ['Payments and transactions']).join(' · ')}</Text>
      </View>

      <View style={s.runBox}>
        <View style={{ flex: 1 }}>
          <Text style={s.runTitle}>{num(toRemove)} record(s) ready to clean</Text>
          <Text style={s.help}>
            {last
              ? `Last run ${formatDateTime(new Date(last.started_at), tf.format)} (${last.trigger === 'auto' ? 'automatic' : `by ${last.by || 'admin'}`}): ${num(last.total)} removed${last.status === 'failed' ? ' · FAILED' : ''}`
              : 'Not run yet.'}
          </Text>
        </View>
        <Btn small title="Clean now" icon="trash-bin-outline" tone="warning" onPress={runNow} loading={running} disabled={!toRemove} />
      </View>
    </AdminCard>
  );
}

// ── reset all settings ─────────────────────────────────────
export function ResetSettingsCard({ api, onReset }: { api: AdminApi; onReset: () => void }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<any[] | null>(null);
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  const show = async () => {
    setOpen(true);
    setConfirm('');
    setList(null);
    const r = await api('/api/admin/settings/reset/');
    setList(r.ok ? r.data.customized : []);
  };
  const reset = async () => {
    setBusy(true);
    const r = await api('/api/admin/settings/reset/', { method: 'POST', body: JSON.stringify({ confirm }) });
    setBusy(false);
    if (r.ok) {
      setOpen(false);
      onReset();
      Alert.alert('Settings reset', `${r.data.reset.length} setting(s) are back to their defaults. Recorded in the audit log.`);
    } else Alert.alert('Not reset', r.data?.error || 'Please try again.');
  };

  return (
    <>
      <AdminCard style={{ marginTop: 14, borderWidth: 1, borderColor: 'rgba(245,54,92,0.25)' }}>
        <CardHeader icon="refresh-circle-outline" tone="danger" title="Reset all settings" subtitle="Put every setting back to its default" />
        <Text style={s.help}>Clears every change made on this page (times, coins, ads, storage, app control, company info). Users, money and history are not touched.</Text>
        <Btn title="Reset settings…" icon="refresh-outline" tone="danger" variant="soft" onPress={show} style={{ marginTop: 12 }} />
      </AdminCard>

      <Sheet visible={open} onClose={() => setOpen(false)} title="Reset all settings" subtitle="Back to the default values"
        footer={<Btn title="Reset to defaults" icon="refresh" tone="danger" onPress={reset} loading={busy} disabled={confirm.trim().toUpperCase() !== 'RESET' || !list?.length} />}>
        {list === null ? (
          <View style={{ paddingVertical: 40 }}><ActivityIndicator color={A.indigo} /></View>
        ) : list.length === 0 ? (
          <AdminCard>
            <View style={{ alignItems: 'center', paddingVertical: 20 }}>
              <Ionicons name="checkmark-circle" size={44} color={A.green} />
              <Text style={[s.label, { marginTop: 10 }]}>Everything is already on defaults</Text>
            </View>
          </AdminCard>
        ) : (
          <>
            <Text style={s.group}>THESE {list.length} SETTING(S) WILL CHANGE</Text>
            <AdminCard padded={false}>
              {list.map((c, i) => (
                <View key={c.key} style={[s.diffRow, i < list.length - 1 && s.catDivider]}>
                  <Text style={s.diffLabel} numberOfLines={2}>{c.label}</Text>
                  <View style={s.diffVals}>
                    <Text style={s.diffOld} numberOfLines={1}>{c.current}</Text>
                    <Feather name="arrow-right" size={13} color={A.muted} />
                    <Text style={s.diffNew} numberOfLines={1}>{c.default}</Text>
                  </View>
                </View>
              ))}
            </AdminCard>
            <Text style={s.group}>CONFIRM</Text>
            <AdminCard>
              <Text style={s.help}>Type <Text style={{ fontWeight: '900', color: A.title }}>RESET</Text> to confirm. This affects all users immediately.</Text>
              <TextInput value={confirm} onChangeText={setConfirm} autoCapitalize="characters" placeholder="RESET" placeholderTextColor="#ADB5BD" style={s.confirm} />
            </AdminCard>
          </>
        )}
      </Sheet>
    </>
  );
}

const s = StyleSheet.create({
  block: { paddingVertical: 12 },
  blockHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  label: { color: A.title, fontSize: 14.5, fontWeight: '800' },
  value: { color: A.indigo, fontSize: 15, fontWeight: '900' },
  muted: { color: A.muted, fontSize: 12, fontWeight: '700' },
  help: { color: A.muted, fontSize: 12, marginTop: 4, lineHeight: 17 },
  err: { color: A.red, fontSize: 12, marginTop: 4, fontWeight: '600' },
  dirty: { width: 7, height: 7, borderRadius: 4, backgroundColor: A.indigo },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border },
  chipOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  chipText: { color: A.text, fontSize: 12.5, fontWeight: '700' },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  customInput: { width: 84, borderWidth: 1, borderColor: A.border, backgroundColor: A.soft, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7, color: A.title, fontSize: 14.5, fontWeight: '800', textAlign: 'center' },

  coinHero: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, marginBottom: 4 },
  coinIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  coinBig: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  coinSub: { color: 'rgba(255,255,255,0.85)', fontSize: 12, marginTop: 1 },
  note: { flexDirection: 'row', gap: 8, marginTop: 8, padding: 12, borderRadius: 12, backgroundColor: '#F3F5FF' },
  noteText: { flex: 1, color: A.text, fontSize: 12.5, lineHeight: 17 },

  catList: { borderWidth: 1, borderColor: A.border, borderRadius: 14, overflow: 'hidden' },
  cat: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 11, backgroundColor: '#FFFFFF' },
  catDivider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  check: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: '#CED4DA', alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  catLabel: { color: A.title, fontSize: 13.5, fontWeight: '800' },
  catHelp: { color: A.muted, fontSize: 11.5, marginTop: 1 },
  count: { minWidth: 40, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 9, backgroundColor: A.soft, alignItems: 'center' },
  countHot: { backgroundColor: 'rgba(251,99,64,0.12)' },
  countText: { color: A.muted, fontSize: 12, fontWeight: '900' },
  protect: { marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: 'rgba(45,206,137,0.08)', borderWidth: 1, borderColor: 'rgba(45,206,137,0.25)' },
  protectTitle: { color: A.greenDark, fontSize: 13, fontWeight: '900' },
  protectText: { color: A.text, fontSize: 12, lineHeight: 18 },
  runBox: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: A.soft },
  runTitle: { color: A.title, fontSize: 13.5, fontWeight: '800' },

  group: { color: A.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 1, marginBottom: 8, marginTop: 6 },
  diffRow: { paddingHorizontal: 14, paddingVertical: 11 },
  diffLabel: { color: A.title, fontSize: 13.5, fontWeight: '800' },
  diffVals: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  diffOld: { flexShrink: 1, color: A.red, fontSize: 12.5, fontWeight: '700', textDecorationLine: 'line-through' },
  diffNew: { flexShrink: 1, color: A.greenDark, fontSize: 12.5, fontWeight: '800' },
  confirm: { marginTop: 10, borderWidth: 1, borderColor: A.border, backgroundColor: A.soft, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: A.title, fontSize: 16, fontWeight: '900', letterSpacing: 2 },
});
