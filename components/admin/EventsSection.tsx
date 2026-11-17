// Admin › Events: animated banners on every user's dashboard, shown between a start and end time.
// List with status filters, quick pause/resume, and a create/edit sheet with a live preview.
import { Feather, Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { EventBanner, EVENT_EFFECTS, EVENT_THEMES } from '@/components/dashboard/EventBanner';
import ApiService from '@/utils/api';
import { formatDateTime, useTimeFormat } from '@/utils/timeFormat';
import { datePicker } from './DateControls';
import Sheet, { AdminApi } from './Sheet';
import { A, AdminCard, Badge, Btn, EmptyState, SkeletonList } from './ui';

type Status = 'all' | 'live' | 'scheduled' | 'paused' | 'ended';
const STATUS_META: Record<Exclude<Status, 'all'>, { label: string; tone: any; icon: string }> = {
  live: { label: 'Live', tone: 'success', icon: 'radio-button-on' },
  scheduled: { label: 'Scheduled', tone: 'info', icon: 'time-outline' },
  paused: { label: 'Paused', tone: 'warning', icon: 'pause' },
  ended: { label: 'Ended', tone: 'default', icon: 'checkmark-done' },
};
const TARGETS: { key: string; label: string; icon: string; cta: string }[] = [
  { key: '', label: 'No button', icon: 'remove-circle-outline', cta: '' },
  { key: 'draw', label: 'Pick number', icon: 'locate', cta: 'Pick now' },
  { key: 'games', label: 'Mini games', icon: 'game-controller', cta: 'Play now' },
  { key: 'spin', label: 'Spin wheel', icon: 'aperture', cta: 'Spin now' },
  { key: 'referral', label: 'Invite friends', icon: 'people', cta: 'Invite' },
  { key: 'wallet', label: 'Wallet', icon: 'wallet', cta: 'Open wallet' },
  { key: 'winners', label: 'Winners', icon: 'trophy', cta: 'See winners' },
];

const span = (a: string, b: string) => {
  const ms = new Date(b).getTime() - new Date(a).getTime();
  const h = Math.round(ms / 3600_000);
  return h >= 48 ? `${Math.round(h / 24)} days` : h >= 1 ? `${h} h` : `${Math.max(1, Math.round(ms / 60_000))} min`;
};
const relative = (iso: string) => {
  const ms = new Date(iso).getTime() - Date.now();
  const abs = Math.abs(ms), m = Math.round(abs / 60_000), h = Math.round(abs / 3600_000), d = Math.round(abs / 86400_000);
  const t = abs < 3600_000 ? `${m} min` : abs < 172800_000 ? `${h} h` : `${d} days`;
  return ms >= 0 ? `in ${t}` : `${t} ago`;
};

export default function EventsSection({ api }: { api: AdminApi }) {
  const [filter, setFilter] = useState<Status>('all');
  const [rows, setRows] = useState<any[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<any | null | undefined>(undefined); // undefined = closed, null = new
  const [busy, setBusy] = useState<number | null>(null);
  const tf = useTimeFormat();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const r = await api(`/api/admin/events/?status=${filter}`);
    if (r.ok) {
      setRows(r.data.events || []);
      setCounts(r.data.counts || {});
    } else setError(r.data?.error || 'Could not load events');
    setLoading(false);
  }, [api, filter]);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (e: any) => {
    setBusy(e.id);
    const r = await api(`/api/admin/events/${e.id}/`, { method: 'PATCH', body: JSON.stringify({ is_active: !e.is_active }) });
    setBusy(null);
    if (r.ok) load();
    else Alert.alert('Not updated', r.data?.error || 'Please try again.');
  };
  const remove = (e: any) =>
    Alert.alert('Delete event', `Delete “${e.title}”? It disappears from every dashboard.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          setBusy(e.id);
          const r = await api(`/api/admin/events/${e.id}/`, { method: 'DELETE' });
          setBusy(null);
          if (r.ok) load();
          else Alert.alert('Not deleted', r.data?.error || 'Please try again.');
        },
      },
    ]);

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <>
      {/* status strip */}
      <View style={s.strip}>
        {(['live', 'scheduled', 'paused', 'ended'] as const).map((k) => {
          const on = filter === k;
          return (
            <Pressable key={k} onPress={() => setFilter(on ? 'all' : k)} style={[s.stat, on && s.statOn]}>
              <Text style={[s.statValue, on && { color: '#FFFFFF' }]}>{counts[k] ?? 0}</Text>
              <Text style={[s.statLabel, on && { color: 'rgba(255,255,255,0.85)' }]}>{STATUS_META[k].label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable onPress={() => setEditing(null)} style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }]}>
        <LinearGradient colors={['#5E72E4', '#825EE4']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.create}>
          <View style={s.createIcon}><Ionicons name="sparkles" size={20} color="#FFFFFF" /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.createTitle}>Create event</Text>
            <Text style={s.createSub}>Animated banner with your image, shown on every dashboard</Text>
          </View>
          <Feather name="plus" size={22} color="#FFFFFF" />
        </LinearGradient>
      </Pressable>

      <View style={s.listHead}>
        <Text style={s.listTitle}>{filter === 'all' ? `All events · ${total}` : `${STATUS_META[filter].label} · ${rows.length}`}</Text>
        {filter !== 'all' ? <Pressable onPress={() => setFilter('all')}><Text style={s.link}>Show all</Text></Pressable> : null}
      </View>

      {loading && !rows.length ? (
        <SkeletonList rows={3} />
      ) : error ? (
        <AdminCard>
          <EmptyState icon="cloud-offline-outline" title="Couldn’t load events" text={error} tone="danger" />
          <Btn title="Try again" icon="refresh" variant="soft" onPress={load} />
        </AdminCard>
      ) : rows.length === 0 ? (
        <AdminCard>
          <EmptyState icon="sparkles-outline" title={filter === 'all' ? 'No events yet' : `No ${STATUS_META[filter].label.toLowerCase()} events`}
            text="Create an event to show an animated banner on users’ dashboards." />
        </AdminCard>
      ) : (
        rows.map((e) => {
          const meta = STATUS_META[e.status as Exclude<Status, 'all'>];
          const theme = EVENT_THEMES[e.theme] || EVENT_THEMES.aurora;
          return (
            <AdminCard key={e.id} padded={false} style={{ marginBottom: 12, overflow: 'hidden' }}>
              <Pressable onPress={() => setEditing(e)} style={({ pressed }) => [s.row, pressed && { backgroundColor: A.soft }]}>
                <LinearGradient colors={theme.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.thumb}>
                  {e.image ? <Image source={{ uri: e.image }} style={s.thumbImg} resizeMode="contain" /> : <Ionicons name="gift" size={26} color="#FFFFFF" />}
                </LinearGradient>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={s.nameRow}>
                    <Text style={s.name} numberOfLines={1}>{e.title}</Text>
                  </View>
                  {e.subtitle ? <Text style={s.sub} numberOfLines={1}>{e.subtitle}</Text> : null}
                  <View style={s.badges}>
                    <Badge label={meta.label} tone={meta.tone} icon={meta.icon} />
                    <Text style={s.when}>
                      {e.status === 'live' ? `ends ${relative(e.end_at)}` : e.status === 'scheduled' ? `starts ${relative(e.start_at)}` : e.status === 'ended' ? `ended ${relative(e.end_at)}` : `${span(e.start_at, e.end_at)} event`}
                    </Text>
                  </View>
                </View>
                <Feather name="chevron-right" size={18} color="#CED4DA" />
              </Pressable>
              <View style={s.timeRow}>
                <Ionicons name="calendar-outline" size={13} color={A.muted} />
                <Text style={s.timeText} numberOfLines={1}>
                  {formatDateTime(new Date(e.start_at), tf.format)}  →  {formatDateTime(new Date(e.end_at), tf.format)}
                </Text>
              </View>
              <View style={s.actions}>
                {e.status !== 'ended' ? (
                  <Pressable onPress={() => toggle(e)} style={s.action} disabled={busy === e.id}>
                    {busy === e.id ? <ActivityIndicator size="small" color={A.indigo} /> : (
                      <>
                        <Ionicons name={e.is_active ? 'pause-circle-outline' : 'play-circle-outline'} size={17} color={e.is_active ? A.orange : A.green} />
                        <Text style={s.actionText}>{e.is_active ? 'Pause' : 'Resume'}</Text>
                      </>
                    )}
                  </Pressable>
                ) : null}
                <Pressable onPress={() => setEditing(e)} style={s.action}>
                  <Ionicons name="create-outline" size={17} color={A.indigo} />
                  <Text style={s.actionText}>Edit</Text>
                </Pressable>
                <Pressable onPress={() => setEditing({ ...e, id: undefined, title: `${e.title} (copy)` })} style={s.action}>
                  <Ionicons name="copy-outline" size={16} color={A.purple} />
                  <Text style={s.actionText}>Duplicate</Text>
                </Pressable>
                <Pressable onPress={() => remove(e)} style={s.action} disabled={busy === e.id}>
                  <Ionicons name="trash-outline" size={16} color={A.red} />
                  <Text style={[s.actionText, { color: A.red }]}>Delete</Text>
                </Pressable>
              </View>
            </AdminCard>
          );
        })
      )}

      <EventFormSheet visible={editing !== undefined} event={editing || null} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); load(); }} />
    </>
  );
}

// ── create / edit ──────────────────────────────────────────
type Form = {
  title: string; subtitle: string; theme: string; effect: string; cta_target: string; cta_label: string;
  start: Date; end: Date; is_active: boolean; priority: number;
  image: string | null; imageLocal: boolean; removeImage: boolean;
};
const blank = (): Form => {
  const start = new Date();
  start.setSeconds(0, 0);
  const end = new Date(start.getTime() + 3 * 86400_000);
  end.setHours(23, 59, 0, 0);
  return { title: '', subtitle: '', theme: 'aurora', effect: 'sparkles', cta_target: '', cta_label: '', start, end, is_active: true, priority: 0, image: null, imageLocal: false, removeImage: false };
};

function EventFormSheet({ visible, event, onClose, onSaved }: { visible: boolean; event: any | null; onClose: () => void; onSaved: () => void }) {
  const editingId: number | undefined = event?.id;
  const [f, setF] = useState<Form>(blank());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setErrors({});
    if (!event) setF(blank());
    else {
      const copy = !event.id;
      const start = copy ? new Date() : new Date(event.start_at);
      const len = new Date(event.end_at).getTime() - new Date(event.start_at).getTime();
      setF({
        title: event.title || '', subtitle: event.subtitle || '', theme: event.theme || 'aurora', effect: event.effect || 'sparkles',
        cta_target: event.cta_target || '', cta_label: event.cta_label || '',
        start, end: copy ? new Date(start.getTime() + Math.max(len, 3600_000)) : new Date(event.end_at),
        is_active: copy ? true : !!event.is_active, priority: event.priority || 0,
        image: copy ? null : event.image || null, // a duplicate starts without the server image (pick it again)
        imageLocal: false, removeImage: false,
      });
    }
  }, [visible, event]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((o) => ({ ...o, [k]: v }));
    if (errors[k as string]) setErrors((e) => ({ ...e, [k as string]: '' }));
  };

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo access to choose an event image.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 });
    if (!res.canceled && res.assets?.[0]) {
      setF((o) => ({ ...o, image: res.assets[0].uri, imageLocal: true, removeImage: false }));
      setErrors((e) => ({ ...e, image: '' }));
    }
  };

  const preview = useMemo(() => ({
    id: 'preview', title: f.title || 'Your event title', subtitle: f.subtitle || (f.title ? '' : 'A short line about the offer'),
    image: f.image, theme: f.theme, effect: f.effect, cta_target: f.cta_target, cta_label: f.cta_label,
    start_at: f.start.toISOString(), end_at: f.end.toISOString(),
  }), [f]);

  const save = async () => {
    const e: Record<string, string> = {};
    if (!f.title.trim()) e.title = 'Give the event a title.';
    if (f.end <= f.start) e.end_at = 'End time must be after the start time.';
    if (!editingId && f.end.getTime() <= Date.now()) e.end_at = 'End time is already in the past.';
    setErrors(e);
    if (Object.keys(e).length) return;

    const form = new FormData();
    form.append('title', f.title.trim());
    form.append('subtitle', f.subtitle.trim());
    form.append('theme', f.theme);
    form.append('effect', f.effect);
    form.append('cta_target', f.cta_target);
    form.append('cta_label', f.cta_target ? f.cta_label.trim() || TARGETS.find((t) => t.key === f.cta_target)?.cta || 'Open' : '');
    form.append('start_at', f.start.toISOString());
    form.append('end_at', f.end.toISOString());
    form.append('is_active', f.is_active ? 'true' : 'false');
    form.append('priority', String(f.priority));
    if (f.image && f.imageLocal) {
      const name = f.image.split('/').pop() || 'event.jpg';
      const ext = (/\.(\w+)$/.exec(name)?.[1] || 'jpg').toLowerCase();
      form.append('image', { uri: Platform.OS === 'ios' ? f.image.replace('file://', '') : f.image, name, type: ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg' } as any);
    } else if (!f.image && editingId) {
      form.append('remove_image', 'true');
    }

    setSaving(true);
    try {
      const res = await ApiService.upload(editingId ? `/api/admin/events/${editingId}/` : '/api/admin/events/', form, editingId ? 'PATCH' : 'POST');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors(data?.errors || {});
        if (!data?.errors) Alert.alert('Not saved', data?.error || 'Please try again.');
        return;
      }
      onSaved();
    } catch {
      Alert.alert('Not saved', 'Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const durations = [{ l: '1 day', d: 1 }, { l: '3 days', d: 3 }, { l: '1 week', d: 7 }, { l: '2 weeks', d: 14 }, { l: '30 days', d: 30 }];

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={editingId ? 'Edit event' : 'Create event'}
      subtitle="Shown as an animated banner on users’ dashboards"
      footer={<Btn title={editingId ? 'Save event' : 'Publish event'} icon={editingId ? 'save-outline' : 'rocket-outline'} tone="success" onPress={save} loading={saving} />}
    >
      {/* live preview */}
      <Text style={s.group}>LIVE PREVIEW</Text>
      <EventBanner event={preview} />
      <Text style={s.previewNote}>Exactly how users will see it, animations included.</Text>

      {/* image */}
      <Text style={s.group}>LOGO / IMAGE</Text>
      <AdminCard>
        <View style={s.imageRow}>
          <LinearGradient colors={(EVENT_THEMES[f.theme] || EVENT_THEMES.aurora).colors} style={s.imageBox}>
            {f.image ? <Image source={{ uri: f.image }} style={s.imagePreview} resizeMode="contain" /> : <Ionicons name="image-outline" size={30} color="#FFFFFF" />}
          </LinearGradient>
          <View style={{ flex: 1, gap: 8 }}>
            <Btn small title={f.image ? 'Change image' : 'Upload image'} icon="cloud-upload-outline" onPress={pickImage} />
            {f.image ? <Btn small title="Remove" icon="trash-outline" tone="danger" variant="soft" onPress={() => setF((o) => ({ ...o, image: null, imageLocal: false, removeImage: true }))} /> : null}
          </View>
        </View>
        <Text style={s.help}>Square works best. PNG logos keep their transparent background. Max 8 MB.</Text>
        {errors.image ? <Text style={s.err}>{errors.image}</Text> : null}
      </AdminCard>

      {/* text */}
      <Text style={s.group}>TEXT</Text>
      <AdminCard>
        <Input label="Title *" value={f.title} max={80} onChange={(v) => set('title', v)} error={errors.title} placeholder="e.g. Diwali Mega Bonanza" />
        <Input label="Subtitle" value={f.subtitle} max={160} onChange={(v) => set('subtitle', v)} error={errors.subtitle} placeholder="e.g. Double coins on every game this week" multiline />
      </AdminCard>

      {/* look */}
      <Text style={s.group}>THEME</Text>
      <AdminCard>
        <View style={s.swatches}>
          {Object.entries(EVENT_THEMES).map(([k, t]) => {
            const on = f.theme === k;
            return (
              <Pressable key={k} onPress={() => set('theme', k)} style={s.swatchWrap} accessibilityLabel={`Theme ${t.label}`}>
                <View style={[s.swatchRing, on && { borderColor: A.indigo }]}>
                  <LinearGradient colors={t.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.swatch}>
                    {on ? <Feather name="check" size={18} color="#FFFFFF" /> : null}
                  </LinearGradient>
                </View>
                <Text style={[s.swatchLabel, on && { color: A.title }]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[s.label, { marginTop: 14 }]}>Background effect</Text>
        <View style={s.chips}>
          {EVENT_EFFECTS.map((x) => {
            const on = f.effect === x.key;
            return (
              <Pressable key={x.key} onPress={() => set('effect', x.key)} style={[s.chip, on && s.chipOn]}>
                <Ionicons name={x.icon as any} size={13} color={on ? '#FFFFFF' : A.muted} />
                <Text style={[s.chipText, on && { color: '#FFFFFF' }]}>{x.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </AdminCard>

      {/* button */}
      <Text style={s.group}>BUTTON</Text>
      <AdminCard>
        <Text style={s.label}>Opens</Text>
        <View style={s.chips}>
          {TARGETS.map((t) => {
            const on = f.cta_target === t.key;
            return (
              <Pressable key={t.key || 'none'} onPress={() => setF((o) => ({ ...o, cta_target: t.key, cta_label: !o.cta_label || TARGETS.some((x) => x.cta === o.cta_label) ? t.cta : o.cta_label }))} style={[s.chip, on && s.chipOn]}>
                <Ionicons name={t.icon as any} size={13} color={on ? '#FFFFFF' : A.muted} />
                <Text style={[s.chipText, on && { color: '#FFFFFF' }]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
        {f.cta_target ? <View style={{ marginTop: 12 }}><Input label="Button text" value={f.cta_label} max={30} onChange={(v) => set('cta_label', v)} placeholder="Play now" /></View> : null}
      </AdminCard>

      {/* schedule */}
      <Text style={s.group}>SCHEDULE</Text>
      <AdminCard>
        <DateTimeField label="Starts" value={f.start} onChange={(d) => set('start', d)}
          right={<Pressable onPress={() => { const n = new Date(); n.setSeconds(0, 0); set('start', n); }}><Text style={s.link}>Start now</Text></Pressable>} />
        <DateTimeField label="Ends" value={f.end} onChange={(d) => set('end', d)} error={errors.end_at || errors.start_at} min={f.start} />
        <Text style={[s.label, { marginTop: 4 }]}>Quick length</Text>
        <View style={s.chips}>
          {durations.map((d) => (
            <Pressable key={d.l} onPress={() => { const e = new Date(f.start.getTime() + d.d * 86400_000); set('end', e); }} style={s.chip}>
              <Text style={s.chipText}>{d.l}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.spanBox}>
          <Ionicons name="hourglass-outline" size={15} color={A.indigo} />
          <Text style={s.spanText}>
            {f.end > f.start ? `Runs for ${span(f.start.toISOString(), f.end.toISOString())}` : 'Pick an end after the start'}
            {f.start.getTime() > Date.now() + 60_000 ? ` · starts ${relative(f.start.toISOString())}` : ' · starts right away'}
          </Text>
        </View>
      </AdminCard>

      {/* options */}
      <Text style={s.group}>OPTIONS</Text>
      <AdminCard>
        <View style={s.optRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Active</Text>
            <Text style={s.help}>Turn off to pause it without deleting.</Text>
          </View>
          <Switch value={f.is_active} onValueChange={(v) => set('is_active', v)} trackColor={{ true: A.green, false: '#DEE2E6' }} thumbColor="#FFFFFF" />
        </View>
        <View style={[s.optRow, { marginTop: 12 }]}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Priority</Text>
            <Text style={s.help}>When several events are live, higher shows first.</Text>
          </View>
          <Pressable onPress={() => set('priority', Math.max(-100, f.priority - 1))} style={s.stepBtn}><Feather name="minus" size={16} color={A.title} /></Pressable>
          <Text style={s.priority}>{f.priority}</Text>
          <Pressable onPress={() => set('priority', Math.min(100, f.priority + 1))} style={s.stepBtn}><Feather name="plus" size={16} color={A.title} /></Pressable>
        </View>
      </AdminCard>
    </Sheet>
  );
}

function Input({ label, value, onChange, max, error, placeholder, multiline }: {
  label: string; value: string; onChange: (v: string) => void; max: number; error?: string; placeholder?: string; multiline?: boolean;
}) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={s.label}>{label}</Text>
        <Text style={[s.counter, value.length > max * 0.9 && { color: A.orange }]}>{value.length}/{max}</Text>
      </View>
      <TextInput
        value={value}
        onChangeText={(t) => onChange(t.slice(0, max))}
        placeholder={placeholder}
        placeholderTextColor="#ADB5BD"
        multiline={multiline}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={[s.input, multiline && { minHeight: 64, textAlignVertical: 'top' }, focus && { borderColor: A.indigo, backgroundColor: '#FFFFFF' }, !!error && { borderColor: A.red }]}
      />
      {error ? <Text style={s.err}>{error}</Text> : null}
    </View>
  );
}

function DateTimeField({ label, value, onChange, error, right, min }: {
  label: string; value: Date; onChange: (d: Date) => void; error?: string; right?: React.ReactNode; min?: Date;
}) {
  const tf = useTimeFormat();
  const [mode, setMode] = useState<'date' | 'time' | null>(null);
  const Picker = datePicker();
  const dateText = value.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const timeText = tf.clock(`${value.getHours()}:${String(value.getMinutes()).padStart(2, '0')}`);
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={s.label}>{label}</Text>
        {right}
      </View>
      <View style={s.dtRow}>
        <Pressable onPress={() => Picker && setMode('date')} style={[s.dtBox, { flex: 1.4 }, !!error && { borderColor: A.red }]}>
          <Ionicons name="calendar-outline" size={16} color={A.indigo} />
          <Text style={s.dtText} numberOfLines={1}>{dateText}</Text>
        </Pressable>
        <Pressable onPress={() => Picker && setMode('time')} style={[s.dtBox, { flex: 1 }, !!error && { borderColor: A.red }]}>
          <Ionicons name="time-outline" size={16} color={A.indigo} />
          <Text style={s.dtText}>{timeText}</Text>
        </Pressable>
      </View>
      {error ? <Text style={s.err}>{error}</Text> : null}
      {mode && Picker ? (
        <Picker
          value={value}
          mode={mode}
          is24Hour={tf.format === '24h'}
          minimumDate={mode === 'date' && min ? min : undefined}
          display={Platform.OS === 'ios' ? (mode === 'date' ? 'inline' : 'spinner') : mode === 'date' ? 'calendar' : 'clock'}
          onChange={(e: any, d?: Date) => {
            if (Platform.OS !== 'ios' || e?.type === 'dismissed') setMode(null);
            if (!d || e?.type === 'dismissed') return;
            const next = new Date(value);
            if (mode === 'date') next.setFullYear(d.getFullYear(), d.getMonth(), d.getDate());
            else next.setHours(d.getHours(), d.getMinutes(), 0, 0);
            onChange(next);
          }}
        />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  strip: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: A.border },
  statOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  statValue: { color: A.title, fontSize: 20, fontWeight: '900' },
  statLabel: { color: A.muted, fontSize: 10.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 1 },
  create: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 18 },
  createIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  createTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  createSub: { color: 'rgba(255,255,255,0.82)', fontSize: 12, marginTop: 1 },
  listHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginBottom: 10 },
  listTitle: { color: A.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' },
  link: { color: A.indigo, fontSize: 12.5, fontWeight: '800' },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  thumb: { width: 58, height: 58, borderRadius: 16, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumbImg: { width: 50, height: 50 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: A.title, fontSize: 15.5, fontWeight: '800', flexShrink: 1 },
  sub: { color: A.muted, fontSize: 12.5, marginTop: 1 },
  badges: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  when: { color: A.text, fontSize: 12, fontWeight: '700' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingBottom: 12 },
  timeText: { color: A.muted, fontSize: 12, fontWeight: '600', flex: 1 },
  actions: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: A.divider },
  action: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 11 },
  actionText: { color: A.text, fontSize: 12.5, fontWeight: '800' },

  group: { color: A.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 1, marginBottom: 8, marginTop: 16 },
  previewNote: { color: A.muted, fontSize: 11.5, textAlign: 'center', marginTop: 8 },
  imageRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  imageBox: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  imagePreview: { width: 74, height: 74 },
  label: { color: A.text, fontSize: 12.5, fontWeight: '700', marginBottom: 6 },
  help: { color: A.muted, fontSize: 12, marginTop: 8 },
  err: { color: A.red, fontSize: 12, marginTop: 5, fontWeight: '600' },
  counter: { color: A.muted, fontSize: 11, fontWeight: '700' },
  input: { borderWidth: 1, borderColor: A.border, backgroundColor: A.soft, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: A.title, fontSize: 15 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
  swatchWrap: { alignItems: 'center', width: '22%' },
  swatchRing: { padding: 3, borderRadius: 32, borderWidth: 2.5, borderColor: 'transparent' },
  swatch: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  swatchLabel: { color: A.muted, fontSize: 11, fontWeight: '700', marginTop: 5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 16, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border },
  chipOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  chipText: { color: A.text, fontSize: 12.5, fontWeight: '700' },
  dtRow: { flexDirection: 'row', gap: 8 },
  dtBox: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: A.border, backgroundColor: '#F6F8FF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 8 },
  dtText: { color: A.title, fontSize: 13.5, fontWeight: '800' },
  spanBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, padding: 10, borderRadius: 12, backgroundColor: '#F3F5FF' },
  spanText: { color: A.text, fontSize: 12.5, fontWeight: '700', flex: 1 },
  optRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border, alignItems: 'center', justifyContent: 'center' },
  priority: { color: A.title, fontSize: 16, fontWeight: '900', minWidth: 28, textAlign: 'center' },
});
