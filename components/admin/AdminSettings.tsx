// Admin › Settings: runtime configuration (validated + audited on the server).
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import DrawTimingCard, { TIMING_KEYS } from './DrawTimingCard';
import { GameCoinsCard, ResetSettingsCard, StorageCard } from './SettingsCards';
import { AdminApi } from './Sheet';
import { A, AdminCard, Badge, Btn, CardHeader } from './ui';

const GROUPS: { key: string; title: string; icon: string; tone: any; subtitle: string }[] = [
  { key: 'ads', title: 'Auto ads', icon: 'megaphone-outline', tone: 'gold', subtitle: 'Full-screen ads that appear by themselves' },
  { key: 'draw', title: 'Draw & prizes', icon: 'dice-outline', tone: 'primary', subtitle: 'Picking time, automatic draw, prize pool' },
  { key: 'games', title: 'Mini games & coins', icon: 'game-controller-outline', tone: 'gold', subtitle: 'Daily coins and bonuses' },
  { key: 'storage', title: 'Storage & clean-up', icon: 'server-outline', tone: 'info', subtitle: 'Automatic removal of old history' },
  { key: 'payouts', title: 'Payouts', icon: 'card-outline', tone: 'success', subtitle: 'Withdrawal rules shown to users' },
  { key: 'rewards', title: 'Rewards & referrals', icon: 'gift-outline', tone: 'warning', subtitle: 'Ads and referral bonuses' },
  { key: 'protection', title: 'Attack protection', icon: 'shield-checkmark-outline', tone: 'danger', subtitle: 'Login lock-out, flood limits, CrowdSec, IP lists · applies within a minute' },
  { key: 'security', title: 'Anti-fraud', icon: 'shield-outline', tone: 'danger', subtitle: 'Sign-up limits per device' },
  { key: 'app', title: 'App control', icon: 'phone-portrait-outline', tone: 'info', subtitle: 'Maintenance, announcement, forced update' },
  { key: 'company', title: 'Company & support', icon: 'business-outline', tone: 'default', subtitle: 'Shown on About and Help' },
];

// ── Auto ads: presets + custom value instead of bare number fields ──
const mins = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);
const secs = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}` : `${s} s`);

const AD_FIELDS: {
  key: string; title: string; unit: string; presets: { v: number; l: string }[]; show: (n: number) => string;
}[] = [
  {
    key: 'AUTO_AD_INTERVAL_MINUTES', title: 'Show an ad every', unit: 'minutes', show: mins,
    presets: [15, 20, 30, 45, 60, 90, 120, 180, 360].map((v) => ({ v, l: v >= 60 ? `${v / 60} h` : `${v} min` })),
  },
  {
    key: 'AUTO_AD_MAX_PER_DAY', title: 'Max ads per user per day', unit: 'ads', show: (n) => (n ? `${n} a day` : 'No limit'),
    presets: [{ v: 0, l: 'No limit' }, ...[3, 5, 8, 10, 15, 20].map((v) => ({ v, l: String(v) }))],
  },
  {
    key: 'AUTO_AD_OPEN_DELAY_SECONDS', title: 'Wait after the app opens', unit: 'seconds', show: (n) => (n ? secs(n) : 'No wait'),
    presets: [{ v: 0, l: 'No wait' }, { v: 10, l: '10 s' }, { v: 30, l: '30 s' }, { v: 60, l: '1 min' }, { v: 120, l: '2 min' }, { v: 300, l: '5 min' }],
  },
];

function AutoAdsCard({ rows, draft, setDraft, changed, errors }: {
  rows: any[]; draft: Record<string, any>; setDraft: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  changed: Record<string, any>; errors: Record<string, string>;
}) {
  const item = (k: string) => rows.find((r) => r.key === k);
  const val = (k: string) => (k in draft ? draft[k] : item(k)?.value);
  const set = (k: string, v: any) => setDraft((d) => ({ ...d, [k]: v }));
  const on = !!val('AUTO_ADS_ENABLED') && String(val('AUTO_ADS_ENABLED')) !== 'false';
  const every = Number(val('AUTO_AD_INTERVAL_MINUTES')) || 0;
  const cap = Number(val('AUTO_AD_MAX_PER_DAY')) || 0;
  const wait = Number(val('AUTO_AD_OPEN_DELAY_SECONDS')) || 0;
  const perHour = every > 0 ? 60 / every : 0;
  if (!item('AUTO_ADS_ENABLED')) return null;

  return (
    <AdminCard style={{ marginBottom: 14 }}>
      <CardHeader icon="megaphone-outline" tone="gold" title="Auto ads" subtitle="Full-screen ads that appear by themselves"
        right={<Badge label={on ? 'On' : 'Off'} tone={on ? 'success' : 'default'} icon={on ? 'radio-button-on' : 'pause'} />} />

      <View style={[styles.row, styles.divider, { paddingTop: 0 }]}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={styles.label}>Show auto ads</Text>
            {'AUTO_ADS_ENABLED' in changed ? <View style={styles.dirty} /> : null}
          </View>
          <Text style={styles.help}>Turn off to stop them for every user. Rewarded ads for picks are not affected.</Text>
        </View>
        <Switch value={on} onValueChange={(v) => set('AUTO_ADS_ENABLED', v)} trackColor={{ true: A.green, false: '#DEE2E6' }} thumbColor="#FFFFFF" />
      </View>

      <View style={!on && { opacity: 0.45 }} pointerEvents={on ? 'auto' : 'none'}>
        {AD_FIELDS.map((f, i) => {
          const raw = val(f.key);
          const n = Number(raw);
          const it = item(f.key);
          const dirty = f.key in changed;
          const err = errors[f.key];
          const custom = !f.presets.some((p) => String(p.v) === String(raw));
          return (
            <View key={f.key} style={[styles.adBlock, i < AD_FIELDS.length - 1 && styles.divider]}>
              <View style={styles.adHead}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                  <Text style={styles.label}>{f.title}</Text>
                  {dirty ? <View style={styles.dirty} /> : null}
                </View>
                <Text style={styles.adValue}>{Number.isFinite(n) && String(raw).trim() !== '' ? f.show(n) : '—'}</Text>
              </View>
              <View style={styles.chips}>
                {f.presets.map((p) => {
                  const active = String(p.v) === String(raw);
                  return (
                    <Pressable key={p.v} onPress={() => set(f.key, p.v)} style={[styles.chip, active && styles.chipOn]} accessibilityLabel={`${f.title}: ${p.l}`}>
                      <Text style={[styles.chipText, active && styles.chipTextOn]}>{p.l}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.customRow}>
                <Text style={styles.customLabel}>Custom</Text>
                <TextInput
                  value={String(raw ?? '')}
                  onChangeText={(t) => set(f.key, t.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  style={[styles.customInput, custom && dirty && { borderColor: A.indigo, backgroundColor: '#FFFFFF' }, !!err && { borderColor: A.red }]}
                />
                <Text style={styles.customLabel}>{f.unit}{it ? ` (${it.min}–${it.max})` : ''}</Text>
              </View>
              {err ? <Text style={styles.err}>{err}</Text> : it?.help ? <Text style={styles.help}>{it.help}</Text> : null}
            </View>
          );
        })}
      </View>

      <View style={[styles.summary, !on && { backgroundColor: A.soft, borderColor: A.border }]}>
        <Ionicons name={on ? 'information-circle' : 'pause-circle'} size={18} color={on ? A.indigo : A.muted} />
        <Text style={styles.summaryText}>
          {on
            ? `Each user sees at most 1 auto ad every ${mins(every)}${cap ? `, and no more than ${cap} a day` : ''}` +
              `${wait ? `, never in the first ${secs(wait)} after opening the app` : ''}. ` +
              `That is up to ${perHour >= 1 ? `${Math.round(perHour * 10) / 10} an hour` : `1 every ${mins(every)}`} of use. ` +
              'Never during games, number picking, the spin wheel, sign-in or admin screens.'
            : 'Auto ads are off for everyone. Users only see the rewarded ads they choose to watch.'}
          {'\n'}Phones pick up a change when the app is reopened, or within 5 minutes while it is open.
        </Text>
      </View>
    </AdminCard>
  );
}

export default function AdminSettings({ api }: { api: AdminApi }) {
  const [items, setItems] = useState<any[] | null>(null);
  const [draft, setDraft] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [crowdsec, setCrowdsec] = useState<{ configured: boolean; reachable: boolean } | null>(null);
  const [adSsv, setAdSsv] = useState<{ last_received: string | null; last_24h: number } | null>(null);

  const load = useCallback(async () => {
    const r = await api('/api/admin/settings/');
    if (r.ok) {
      setItems(r.data.settings);
      setCrowdsec(r.data.crowdsec || null);
      setAdSsv(r.data.ad_ssv || null);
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
    const risky = ['MAINTENANCE_MODE', 'WINNER_SHARE_PERCENT', 'MIN_APP_VERSION', 'AUTO_ADS_ENABLED', 'AUTO_AD_INTERVAL_MINUTES', 'GAME_DAILY_COINS_MIN', 'GAME_DAILY_COINS_MAX', 'GAME_FIRST_WIN_COINS', 'DATA_RETENTION_DAYS', 'DATA_RETENTION_CATEGORIES', 'APP_VERSION_NAME', 'LOGIN_LOCKOUT_ENABLED', 'FLOOD_LIMIT_ENABLED', 'FLOOD_API_PER_MINUTE', 'FLOOD_SIGNIN_PER_MINUTE', 'CROWDSEC_BLOCKING', 'BLOCKED_IPS', 'ADS_REQUIRE_SERVER_CHECK', ...TIMING_KEYS].filter((k) => k in changed);
    const timing = TIMING_KEYS.some((k) => k in changed);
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
      const names = risky.filter((k) => !TIMING_KEYS.includes(k)).map((k) => items?.find((it) => it.key === k)?.label || k);
      if (timing) names.unshift('draw timing (result & auto-announce time)');
      Alert.alert('Confirm changes', `These affect all users immediately: ${names.join(', ')}. Continue?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Save', onPress: doSave },
      ]);
    } else doSave();
  };

  if (!items) return <AdminCard><View style={{ padding: 30 }}><ActivityIndicator color={A.indigo} /></View></AdminCard>;

  return (
    <>
      {GROUPS.map((g) => {
        const all = items.filter((it) => it.group === g.key);
        if (!all.length) return null;
        if (g.key === 'ads') return <AutoAdsCard key={g.key} rows={all} draft={draft} setDraft={setDraft} changed={changed} errors={errors} />;
        if (g.key === 'games') return <GameCoinsCard key={g.key} rows={all} draft={draft} setDraft={setDraft} changed={changed} errors={errors} />;
        if (g.key === 'storage') return <StorageCard key={g.key} api={api} rows={all} draft={draft} setDraft={setDraft} changed={changed} errors={errors} />;
        // draw timing has its own card with clock pickers
        const rows = g.key === 'draw' ? all.filter((it) => !TIMING_KEYS.includes(it.key)) : all;
        return (
          <React.Fragment key={g.key}>
          {g.key === 'draw' ? <DrawTimingCard rows={all} draft={draft} setDraft={setDraft} changed={changed} errors={errors} /> : null}
          <AdminCard style={{ marginBottom: 14 }}>
            <CardHeader icon={g.icon} tone={g.tone} title={g.title} subtitle={g.subtitle} />
            {g.key === 'security' && adSsv ? (
              <View style={[styles.status, { backgroundColor: adSsv.last_24h ? 'rgba(45,206,137,0.12)' : 'rgba(251,99,64,0.1)' }]}>
                <Ionicons name={adSsv.last_24h ? 'checkmark-circle' : 'alert-circle'} size={15} color={adSsv.last_24h ? A.greenDark : A.orange} />
                <Text style={styles.statusText}>
                  {adSsv.last_24h
                    ? `Google ad confirmations are arriving: ${adSsv.last_24h} in the last 24 h (latest ${new Date(adSsv.last_received as string).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}). Safe to switch on “Only reward ads Google confirms”.`
                    : adSsv.last_received
                      ? 'No Google ad confirmations in the last 24 h. Check the callback URL in AdMob before switching on “Only reward ads Google confirms”.'
                      : 'No Google ad confirmations received yet. Set the callback URL in AdMob first (SECURITY_SETUP.md), or every rewarded ad will wait forever.'}
                </Text>
              </View>
            ) : null}
            {g.key === 'protection' && crowdsec ? (
              <View style={[styles.status, { backgroundColor: crowdsec.reachable ? 'rgba(45,206,137,0.12)' : 'rgba(251,99,64,0.1)' }]}>
                <Ionicons name={crowdsec.reachable ? 'checkmark-circle' : 'alert-circle'} size={15} color={crowdsec.reachable ? A.greenDark : A.orange} />
                <Text style={styles.statusText}>
                  {crowdsec.reachable
                    ? 'CrowdSec is connected. Switch on blocking below to refuse the IPs it bans.'
                    : crowdsec.configured
                      ? 'CrowdSec is set up on the server but not answering. Nobody is blocked by it until it is back.'
                      : 'CrowdSec is not set up on the server yet, so its switch has no effect (see SECURITY_SETUP.md).'}
                </Text>
              </View>
            ) : null}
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
                        multiline={it.type === 'iplist' || (it.type === 'str' && (it.max || 0) > 100)}
                        autoCapitalize={it.type === 'iplist' ? 'none' : undefined}
                        autoCorrect={it.type === 'iplist' ? false : undefined}
                        placeholder={it.type === 'iplist' ? 'None (e.g. 203.0.113.7, 10.0.0.0/8)' : it.type === 'str' ? 'Not set' : ''}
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
          </React.Fragment>
        );
      })}

      <View style={styles.saveBar}>
        <Ionicons name="shield-checkmark" size={16} color={A.greenDark} />
        <Text style={styles.saveNote}>{count ? `${count} unsaved change(s)` : 'All changes are validated and logged'}</Text>
        <Btn title="Discard" variant="outline" tone="default" small onPress={() => { setDraft({}); setErrors({}); }} disabled={!count} />
        <Btn title="Save" tone="success" small icon="save-outline" onPress={save} loading={saving} disabled={!count} />
      </View>

      <ResetSettingsCard api={api} onReset={load} />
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
  status: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 10, borderRadius: 10, marginTop: 4, marginBottom: 4 },
  statusText: { flex: 1, color: A.text, fontSize: 12, lineHeight: 17, fontWeight: '600' },
  saveNote: { flex: 1, color: A.text, fontSize: 12.5, fontWeight: '700' },

  adBlock: { paddingVertical: 14 },
  adHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  adValue: { color: A.indigo, fontSize: 15, fontWeight: '900' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border },
  chipOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  chipText: { color: A.text, fontSize: 12.5, fontWeight: '700' },
  chipTextOn: { color: '#FFFFFF' },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  customLabel: { color: A.muted, fontSize: 12, fontWeight: '700' },
  customInput: { width: 76, borderWidth: 1, borderColor: A.border, backgroundColor: A.soft, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7, color: A.title, fontSize: 14.5, fontWeight: '800', textAlign: 'center' },
  summary: { flexDirection: 'row', gap: 10, marginTop: 6, padding: 12, borderRadius: 14, backgroundColor: '#F3F5FF', borderWidth: 1, borderColor: '#DDE2FB' },
  summaryText: { flex: 1, color: A.text, fontSize: 12.5, lineHeight: 18 },
});
