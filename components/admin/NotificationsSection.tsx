// Admin › Notifications: compose an in-app notification for an audience (with a live
// recipient count and a preview of how it looks in the inbox), plus sent history with read rates.
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { formatDateTime, useTimeFormat } from '@/utils/timeFormat';
import { AdminApi } from './Sheet';
import { A, AdminCard, Btn, CardHeader, EmptyState, SectionLabel } from './ui';

const TARGETS: { key: string; label: string; icon: string }[] = [
  { key: '', label: 'Just open inbox', icon: 'mail-open-outline' },
  { key: 'draw', label: 'Pick number', icon: 'locate' },
  { key: 'games', label: 'Mini games', icon: 'game-controller' },
  { key: 'winners', label: 'Winners', icon: 'trophy' },
  { key: 'wallet', label: 'Wallet', icon: 'wallet' },
  { key: 'referral', label: 'Invite friends', icon: 'people' },
  { key: 'payouts', label: 'Payout history', icon: 'receipt' },
];
const AUTO_LABEL: Record<string, string> = { result: 'Result announcements', win: 'You-won messages', payout: 'Payout updates', system: 'System' };

export default function NotificationsSection({ api }: { api: AdminApi }) {
  const tf = useTimeFormat();
  const [info, setInfo] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('all');
  const [usernames, setUsernames] = useState('');
  const [target, setTarget] = useState('');
  const [preview, setPreview] = useState<{ recipients: number; found?: string[] | null } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    const r = await api('/api/admin/notifications/');
    if (r.ok) setInfo(r.data);
  }, [api]);
  useEffect(() => {
    load();
  }, [load]);

  // live recipient count (debounced for typed usernames)
  useEffect(() => {
    const t = setTimeout(async () => {
      const names = usernames.split(/[\s,]+/).filter(Boolean).join(',');
      const r = await api(`/api/admin/notifications/?preview=${audience}&usernames=${encodeURIComponent(names)}`);
      if (r.ok) setPreview({ recipients: r.data.recipients, found: r.data.found });
    }, audience === 'users' ? 400 : 0);
    return () => clearTimeout(t);
  }, [api, audience, usernames]);

  const send = () => {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = 'Add a title.';
    if (audience === 'users' && !usernames.trim()) e.audience = 'Type at least one username.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const n = preview?.recipients ?? 0;
    if (!n) {
      setErrors({ audience: 'Nobody matches this audience.' });
      return;
    }
    Alert.alert('Send notification', `Send “${title.trim()}” to ${n} user${n === 1 ? '' : 's'}? It can’t be unsent.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Send', onPress: async () => {
          setSending(true);
          const r = await api('/api/admin/notifications/', {
            method: 'POST',
            body: JSON.stringify({ title: title.trim(), body: body.trim(), audience, target, usernames: usernames.split(/[\s,]+/).filter(Boolean) }),
          });
          setSending(false);
          if (r.ok) {
            setTitle('');
            setBody('');
            setUsernames('');
            Alert.alert('Sent', `Delivered to ${r.data.recipients} inbox${r.data.recipients === 1 ? '' : 'es'}.`);
            load();
          } else {
            setErrors(r.data?.errors || {});
            if (!r.data?.errors) Alert.alert('Not sent', r.data?.error || 'Please try again.');
          }
        },
      },
    ]);
  };

  const aud = info?.audiences?.find((a: any) => a.key === audience);
  const auto = info?.automatic_7d || {};

  return (
    <>
      <AdminCard>
        <CardHeader icon="paper-plane-outline" title="New notification" subtitle="Appears in users’ inbox with a badge on the bell" />

        <Field label="Title *" value={title} onChange={setTitle} max={100} error={errors.title} placeholder="e.g. Double coins this weekend!" />
        <Field label="Message" value={body} onChange={setBody} max={500} error={errors.body} placeholder="Tell users what’s new…" multiline />

        <Text style={s.label}>Send to</Text>
        <View style={s.audList}>
          {(info?.audiences || []).map((a: any) => {
            const on = audience === a.key;
            return (
              <Pressable key={a.key} onPress={() => setAudience(a.key)} style={[s.aud, on && s.audOn]}>
                <View style={[s.radio, on && s.radioOn]}>{on ? <View style={s.radioDot} /> : null}</View>
                <View style={{ flex: 1 }}>
                  <Text style={s.audLabel}>{a.label}</Text>
                  <Text style={s.audHelp}>{a.help}</Text>
                </View>
                {a.recipients !== null ? <Text style={s.audCount}>{a.recipients}</Text> : null}
              </Pressable>
            );
          })}
        </View>
        {audience === 'users' ? (
          <View style={{ marginTop: 10 }}>
            <Field label="Usernames" value={usernames} onChange={setUsernames} max={2000} placeholder="Test1, Rakesh" />
            {preview?.found ? (
              <Text style={s.help}>{preview.found.length ? `Found: ${preview.found.map((u) => '@' + u).join(', ')}` : 'No matching users yet.'}</Text>
            ) : null}
          </View>
        ) : null}
        {errors.audience ? <Text style={s.err}>{errors.audience}</Text> : null}

        <Text style={[s.label, { marginTop: 14 }]}>When tapped, open</Text>
        <View style={s.chips}>
          {TARGETS.map((t) => {
            const on = target === t.key;
            return (
              <Pressable key={t.key || 'inbox'} onPress={() => setTarget(t.key)} style={[s.chip, on && s.chipOn]}>
                <Ionicons name={t.icon as any} size={13} color={on ? '#FFFFFF' : A.muted} />
                <Text style={[s.chipText, on && { color: '#FFFFFF' }]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[s.label, { marginTop: 14 }]}>Preview</Text>
        <View style={s.preview}>
          <View style={s.pIcon}><Ionicons name="megaphone" size={18} color={A.indigo} /></View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={s.pTitle} numberOfLines={1}>{title || 'Your title'}</Text>
              <View style={s.unreadDot} />
            </View>
            <Text style={s.pBody} numberOfLines={3}>{body || 'Your message appears here.'}</Text>
            <Text style={s.pTime}>just now{target ? ` · opens ${TARGETS.find((t) => t.key === target)?.label}` : ''}</Text>
          </View>
        </View>

        <Btn title={`Send to ${preview ? preview.recipients : '…'} user${preview?.recipients === 1 ? '' : 's'}`} icon="paper-plane" tone="success"
          onPress={send} loading={sending} disabled={!title.trim() || !preview?.recipients} style={{ marginTop: 14 }} />
        {aud ? <Text style={[s.help, { textAlign: 'center' }]}>Admin accounts are not counted in the audience.</Text> : null}
      </AdminCard>

      <SectionLabel title="Sent automatically (7 days)" />
      <AdminCard>
        {Object.keys(AUTO_LABEL).filter((k) => k !== 'system').map((k, i) => (
          <View key={k} style={[s.autoRow, i < 2 && s.divider]}>
            <Ionicons name={k === 'result' ? 'ribbon-outline' : k === 'win' ? 'trophy-outline' : 'card-outline'} size={17} color={A.indigo} />
            <Text style={s.autoLabel}>{AUTO_LABEL[k]}</Text>
            <Text style={s.autoVal}>{auto[k] ?? 0}</Text>
          </View>
        ))}
        <Text style={s.help}>Results go to everyone when announced; winners and payout updates go to that user only.</Text>
      </AdminCard>

      <SectionLabel title="Sent by admins" />
      {!info ? (
        <AdminCard><View style={{ padding: 20 }}><ActivityIndicator color={A.indigo} /></View></AdminCard>
      ) : info.history.length === 0 ? (
        <AdminCard><EmptyState icon="notifications-outline" title="Nothing sent yet" text="Your notifications and how many people read them appear here." /></AdminCard>
      ) : (
        <AdminCard padded={false}>
          {info.history.map((h: any, i: number) => {
            const pct = h.recipients ? Math.round((h.read / h.recipients) * 100) : 0;
            return (
              <View key={h.batch} style={[s.hist, i < info.history.length - 1 && s.divider]}>
                <Text style={s.hTitle} numberOfLines={1}>{h.title}</Text>
                {h.body ? <Text style={s.hBody} numberOfLines={2}>{h.body}</Text> : null}
                <Text style={s.hMeta}>{h.audience_label} · {formatDateTime(new Date(h.sent_at), tf.format)} · by @{h.by}</Text>
                <View style={s.readRow}>
                  <View style={s.track}><View style={[s.fill, { width: `${Math.max(pct ? 3 : 0, pct)}%` }]} /></View>
                  <Text style={s.readText}>{h.read}/{h.recipients} read · {pct}%</Text>
                </View>
              </View>
            );
          })}
        </AdminCard>
      )}
    </>
  );
}

function Field({ label, value, onChange, max, error, placeholder, multiline }: {
  label: string; value: string; onChange: (v: string) => void; max: number; error?: string; placeholder?: string; multiline?: boolean;
}) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={s.label}>{label}</Text>
        {max < 1000 ? <Text style={[s.counter, value.length > max * 0.9 && { color: A.orange }]}>{value.length}/{max}</Text> : null}
      </View>
      <TextInput value={value} onChangeText={(t) => onChange(t.slice(0, max))} placeholder={placeholder} placeholderTextColor="#ADB5BD"
        multiline={multiline} autoCapitalize={label === 'Usernames' ? 'none' : 'sentences'} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        style={[s.input, multiline && { minHeight: 74, textAlignVertical: 'top' }, focus && { borderColor: A.indigo, backgroundColor: '#FFFFFF' }, !!error && { borderColor: A.red }]} />
      {error ? <Text style={s.err}>{error}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  label: { color: A.text, fontSize: 12.5, fontWeight: '700', marginBottom: 6 },
  counter: { color: A.muted, fontSize: 11, fontWeight: '700' },
  input: { borderWidth: 1, borderColor: A.border, backgroundColor: A.soft, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: A.title, fontSize: 15 },
  err: { color: A.red, fontSize: 12, marginTop: 5, fontWeight: '600' },
  help: { color: A.muted, fontSize: 12, marginTop: 6 },
  audList: { borderWidth: 1, borderColor: A.border, borderRadius: 14, overflow: 'hidden' },
  aud: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: A.divider, backgroundColor: '#FFFFFF' },
  audOn: { backgroundColor: '#F3F5FF' },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#CED4DA', alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: A.indigo },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: A.indigo },
  audLabel: { color: A.title, fontSize: 13.5, fontWeight: '800' },
  audHelp: { color: A.muted, fontSize: 11.5, marginTop: 1 },
  audCount: { color: A.title, fontSize: 14, fontWeight: '900', minWidth: 28, textAlign: 'right' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 16, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border },
  chipOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  chipText: { color: A.text, fontSize: 12.5, fontWeight: '700' },
  preview: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 14, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border },
  pIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(94,114,228,0.12)', alignItems: 'center', justifyContent: 'center' },
  pTitle: { color: A.title, fontSize: 14.5, fontWeight: '900', flexShrink: 1 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: A.indigo },
  pBody: { color: A.text, fontSize: 13, marginTop: 2, lineHeight: 18 },
  pTime: { color: A.muted, fontSize: 11.5, marginTop: 4 },
  autoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  autoLabel: { flex: 1, color: A.title, fontSize: 13.5, fontWeight: '700' },
  autoVal: { color: A.title, fontSize: 15, fontWeight: '900' },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  hist: { padding: 14 },
  hTitle: { color: A.title, fontSize: 14.5, fontWeight: '800' },
  hBody: { color: A.text, fontSize: 12.5, marginTop: 2 },
  hMeta: { color: A.muted, fontSize: 11.5, marginTop: 4 },
  readRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#E6EAFB', overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: A.indigo },
  readText: { color: A.text, fontSize: 12, fontWeight: '800' },
});
