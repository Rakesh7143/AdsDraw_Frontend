// Admin › Settings › Draw timing: result time (picking closes) and the automatic draw time,
// with a native clock picker, presets, ±5 min steppers and a day timeline. Saved with the page's Save bar.
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { useTimeFormat } from '@/utils/timeFormat';
import { datePicker } from './DateControls';
import { A, AdminCard, Badge, CardHeader } from './ui';

export const TIMING_KEYS = ['PICK_CLOSE_HOUR', 'PICK_CLOSE_MINUTE', 'RESULT_AUTO_ANNOUNCE', 'RESULT_ANNOUNCE_HOUR', 'RESULT_ANNOUNCE_MINUTE'];

const hhmm = (mins: number) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
const clampDay = (m: number) => Math.max(0, Math.min(23 * 60 + 59, m));

export default function DrawTimingCard({ rows, draft, setDraft, changed, errors }: {
  rows: any[]; draft: Record<string, any>; setDraft: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  changed: Record<string, any>; errors: Record<string, string>;
}) {
  const tf = useTimeFormat();
  const item = (k: string) => rows.find((r) => r.key === k);
  const val = (k: string) => (k in draft ? draft[k] : item(k)?.value);
  const num = (k: string) => Number(val(k)) || 0;
  if (!item('PICK_CLOSE_HOUR') || !item('RESULT_ANNOUNCE_HOUR')) return null;

  const close = num('PICK_CLOSE_HOUR') * 60 + num('PICK_CLOSE_MINUTE');
  const auto = num('RESULT_ANNOUNCE_HOUR') * 60 + num('RESULT_ANNOUNCE_MINUTE');
  const autoOn = !!val('RESULT_AUTO_ANNOUNCE') && String(val('RESULT_AUTO_ANNOUNCE')) !== 'false';
  const invalid = auto < close;
  const dirty = TIMING_KEYS.some((k) => k in changed);

  const setClose = (m: number) => {
    const v = Math.max(60, Math.min(23 * 60 + 59, m)); // picking must stay open at least until 1 AM
    setDraft((d) => {
      const next = { ...d, PICK_CLOSE_HOUR: Math.floor(v / 60), PICK_CLOSE_MINUTE: v % 60 };
      // keep the automatic draw at the same gap after the result time
      const gap = Math.max(0, auto - close);
      const a = clampDay(v + gap);
      return { ...next, RESULT_ANNOUNCE_HOUR: Math.floor(a / 60), RESULT_ANNOUNCE_MINUTE: a % 60 };
    });
  };
  const setAuto = (m: number) => {
    const v = clampDay(m);
    setDraft((d) => ({ ...d, RESULT_ANNOUNCE_HOUR: Math.floor(v / 60), RESULT_ANNOUNCE_MINUTE: v % 60 }));
  };
  const err = errors.RESULT_ANNOUNCE_HOUR || errors.PICK_CLOSE_HOUR || errors.PICK_CLOSE_MINUTE || errors.RESULT_ANNOUNCE_MINUTE;

  return (
    <AdminCard style={{ marginBottom: 14 }}>
      <CardHeader icon="alarm-outline" tone="primary" title="Draw timing" subtitle="Result time and automatic announcement"
        right={dirty ? <Badge label="Unsaved" tone="primary" /> : <Badge label="Live" tone="success" icon="radio-button-on" />} />

      {/* day timeline */}
      <LinearGradient colors={['#172B4D', '#3A4FB8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.timeline}>
        <View style={s.track}>
          <View style={[s.open, { width: `${(close / 1440) * 100}%` }]} />
          {/* result pin is bigger so the auto pin stays visible on top when the two times are close */}
          <View style={[s.pin, s.pinBig, { left: `${(close / 1440) * 100}%`, backgroundColor: '#FFD166' }]} />
          {autoOn ? <View style={[s.pin, { left: `${(auto / 1440) * 100}%`, backgroundColor: '#2DCE89' }]} /> : null}
        </View>
        <View style={s.axis}>
          <Text style={s.axisText}>{tf.hour(0)}</Text>
          <Text style={s.axisText}>{tf.hour(12)}</Text>
          <Text style={s.axisText}>{tf.clock('23:59')}</Text>
        </View>
        <View style={s.legend}>
          <Legend color="rgba(255,255,255,0.55)" text={`Picking ${tf.hour(0)} – ${tf.clock(hhmm(close))}`} />
          <Legend color="#FFD166" text={`Results ${tf.clock(hhmm(close))}`} />
          {autoOn ? <Legend color="#2DCE89" text={`Auto draw ${tf.clock(hhmm(auto))}`} /> : null}
        </View>
      </LinearGradient>

      <TimeRow
        icon="flag-outline"
        tone="#F5A524"
        title="Result time"
        help="Picking closes and results can be announced from this time."
        minutes={close}
        dirty={'PICK_CLOSE_HOUR' in changed || 'PICK_CLOSE_MINUTE' in changed}
        presets={[15, 16, 17, 18, 19, 20].map((h) => ({ m: h * 60, l: tf.hour(h) }))}
        onChange={setClose}
      />

      <View style={[s.autoHead, s.divider]}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={s.title}>Automatic draw</Text>
            {'RESULT_AUTO_ANNOUNCE' in changed ? <View style={s.dirty} /> : null}
          </View>
          <Text style={s.help}>If no lucky number is set, a fair random number is drawn and announced at this time.</Text>
        </View>
        <Switch value={autoOn} onValueChange={(v) => setDraft((d) => ({ ...d, RESULT_AUTO_ANNOUNCE: v }))} trackColor={{ true: A.green, false: '#DEE2E6' }} thumbColor="#FFFFFF" />
      </View>

      <View style={!autoOn && { opacity: 0.4 }} pointerEvents={autoOn ? 'auto' : 'none'}>
        <TimeRow
          icon="flash-outline"
          tone={A.green}
          title="Auto-announce time"
          help="Must be at or after the result time."
          minutes={auto}
          dirty={'RESULT_ANNOUNCE_HOUR' in changed || 'RESULT_ANNOUNCE_MINUTE' in changed}
          presets={[0, 5, 10, 15, 30, 60].map((g) => ({ m: clampDay(close + g), l: g === 0 ? 'Same time' : `+${g >= 60 ? '1 h' : `${g} min`}` }))}
          onChange={setAuto}
          error={invalid}
        />
      </View>

      <View style={[s.summary, (invalid || err) && s.summaryBad]}>
        <Ionicons name={invalid || err ? 'alert-circle' : 'information-circle'} size={18} color={invalid || err ? A.red : A.indigo} />
        <Text style={[s.summaryText, (invalid || err) && { color: '#B42340' }]}>
          {invalid
            ? `The automatic draw (${tf.clock(hhmm(auto))}) can’t be before the result time (${tf.clock(hhmm(close))}).`
            : err
              ? err
              : `Users can pick until ${tf.clock(hhmm(close))}. ` +
                (autoOn
                  ? `At ${tf.clock(hhmm(auto))}, if you haven’t set a number, one is drawn fairly and announced.`
                  : 'Automatic draw is off, so you announce every result yourself.') +
                ' Applies from the next check (within a minute). Users’ apps update when reopened.'}
        </Text>
      </View>
    </AdminCard>
  );
}

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <View style={s.legendItem}>
      <View style={[s.legendDot, { backgroundColor: color }]} />
      <Text style={s.legendText}>{text}</Text>
    </View>
  );
}

function TimeRow({ icon, tone, title, help, minutes, dirty, presets, onChange, error }: {
  icon: string; tone: string; title: string; help: string; minutes: number; dirty: boolean;
  presets: { m: number; l: string }[]; onChange: (m: number) => void; error?: boolean;
}) {
  const tf = useTimeFormat();
  const [open, setOpen] = useState(false);
  const Picker = datePicker();
  const asDate = () => { const d = new Date(); d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0); return d; };

  return (
    <View style={[s.block, s.divider]}>
      <View style={s.blockHead}>
        <View style={[s.blockIcon, { backgroundColor: tone + '1F' }]}><Ionicons name={icon as any} size={16} color={tone} /></View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={s.title}>{title}</Text>
            {dirty ? <View style={s.dirty} /> : null}
          </View>
          <Text style={s.help}>{help}</Text>
        </View>
      </View>

      <View style={s.clockRow}>
        <Pressable onPress={() => onChange(minutes - 5)} style={s.step} hitSlop={6} accessibilityLabel={`${title}: 5 minutes earlier`}>
          <Feather name="minus" size={18} color={A.title} />
        </Pressable>
        <Pressable
          onPress={() => (Picker ? setOpen(true) : null)}
          style={[s.clock, error && { borderColor: A.red }]}
          accessibilityLabel={`${title}: pick a time`}
        >
          <Ionicons name="time" size={18} color={error ? A.red : A.indigo} />
          <Text style={[s.clockText, error && { color: A.red }]}>{tf.clock(hhmm(minutes))}</Text>
          {Picker ? <Feather name="edit-2" size={13} color={A.muted} /> : null}
        </Pressable>
        <Pressable onPress={() => onChange(minutes + 5)} style={s.step} hitSlop={6} accessibilityLabel={`${title}: 5 minutes later`}>
          <Feather name="plus" size={18} color={A.title} />
        </Pressable>
      </View>

      <View style={s.chips}>
        {presets.map((p) => {
          const on = p.m === minutes;
          return (
            <Pressable key={p.l} onPress={() => onChange(p.m)} style={[s.chip, on && s.chipOn]}>
              <Text style={[s.chipText, on && { color: '#FFFFFF' }]}>{p.l}</Text>
            </Pressable>
          );
        })}
      </View>

      {open && Picker ? (
        <Picker
          value={asDate()}
          mode="time"
          is24Hour={tf.format === '24h'}
          display={Platform.OS === 'ios' ? 'spinner' : 'clock'}
          onChange={(e: any, d?: Date) => {
            if (Platform.OS !== 'ios' || e?.type === 'dismissed') setOpen(false);
            if (d && e?.type !== 'dismissed') onChange(d.getHours() * 60 + d.getMinutes());
          }}
        />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  timeline: { borderRadius: 14, padding: 14, marginBottom: 4 },
  track: { height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.14)', justifyContent: 'center' },
  open: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.55)' },
  pin: { position: 'absolute', width: 14, height: 14, borderRadius: 7, marginLeft: -7, borderWidth: 3, borderColor: '#172B4D' },
  pinBig: { width: 24, height: 24, borderRadius: 12, marginLeft: -12, borderWidth: 4 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  axisText: { color: 'rgba(255,255,255,0.6)', fontSize: 10.5, fontWeight: '700' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },

  block: { paddingVertical: 14 },
  blockHead: { flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 12 },
  blockIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { color: A.title, fontSize: 14.5, fontWeight: '800' },
  help: { color: A.muted, fontSize: 12, marginTop: 2 },
  dirty: { width: 7, height: 7, borderRadius: 4, backgroundColor: A.indigo },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  clockRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  step: { width: 46, height: 54, borderRadius: 14, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border, alignItems: 'center', justifyContent: 'center' },
  clock: { flex: 1, height: 54, borderRadius: 14, borderWidth: 1.5, borderColor: '#DDE2FB', backgroundColor: '#F6F8FF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  clockText: { color: A.title, fontSize: 24, fontWeight: '900', letterSpacing: 0.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border },
  chipOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  chipText: { color: A.text, fontSize: 12.5, fontWeight: '700' },
  autoHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  summary: { flexDirection: 'row', gap: 10, marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: '#F3F5FF', borderWidth: 1, borderColor: '#DDE2FB' },
  summaryBad: { backgroundColor: 'rgba(245,54,92,0.07)', borderColor: 'rgba(245,54,92,0.25)' },
  summaryText: { flex: 1, color: A.text, fontSize: 12.5, lineHeight: 18 },
});
