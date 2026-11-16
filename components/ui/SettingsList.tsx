// Argon-style settings list: white grouped cards with colour-coded icon shapes.
import { Feather, Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Card, IconShape, IconTone } from '@/constants/brand';

export function SettingsSection({ title, footer, children }: { title?: string; footer?: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      {title ? <Text style={styles.sectionTitle}>{title}</Text> : null}
      <View style={styles.card}>{children}</View>
      {footer ? <Text style={styles.footer}>{footer}</Text> : null}
    </View>
  );
}

type RowProps = {
  icon: string;
  tone?: IconTone;
  label: string;
  hint?: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  last?: boolean;
  loading?: boolean;
  badge?: string;
  switchValue?: boolean;
  onSwitch?: (v: boolean) => void;
};

export function SettingsRow({ icon, tone = 'primary', label, hint, value, onPress, danger, last, loading, badge, switchValue, onSwitch }: RowProps) {
  const isSwitch = typeof switchValue === 'boolean';
  const t = danger ? 'danger' : tone;
  return (
    <Pressable
      onPress={isSwitch ? () => onSwitch?.(!switchValue) : onPress}
      disabled={!onPress && !isSwitch}
      style={({ pressed }) => [styles.row, !last && styles.divider, pressed && { backgroundColor: Card.bgSoft }]}
      accessibilityRole={isSwitch ? 'switch' : 'button'}
    >
      <View style={[styles.icon, { backgroundColor: IconShape[t].bg }]}>
        <Ionicons name={icon as any} size={18} color={IconShape[t].fg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.label, danger && { color: IconShape.danger.fg }]} numberOfLines={1}>{label}</Text>
        {hint ? <Text style={styles.hint} numberOfLines={2}>{hint}</Text> : null}
      </View>
      {badge ? <View style={styles.badge}><Text style={styles.badgeText}>{badge}</Text></View> : null}
      {value ? <Text style={styles.value} numberOfLines={1}>{value}</Text> : null}
      {loading ? (
        <ActivityIndicator size="small" color={IconShape.primary.fg} />
      ) : isSwitch ? (
        <Switch value={switchValue} onValueChange={onSwitch} trackColor={{ true: '#5E72E4', false: '#DEE2E6' }} thumbColor="#FFFFFF" />
      ) : onPress ? (
        <Feather name="chevron-right" size={18} color="#CAD1D7" />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 20 },
  sectionTitle: { color: '#FFFFFF', fontSize: 13, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8, marginLeft: 4, opacity: 0.9 },
  card: { backgroundColor: Card.bg, borderRadius: Card.radius, overflow: 'hidden', ...Card.shadow },
  footer: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 8, marginHorizontal: 6, lineHeight: 17 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 13, paddingHorizontal: 15, backgroundColor: Card.bg },
  divider: { borderBottomWidth: 1, borderBottomColor: Card.divider },
  icon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  label: { color: Card.title, fontSize: 15, fontWeight: '700' },
  hint: { color: Card.muted, fontSize: 12.5, marginTop: 1 },
  value: { color: Card.muted, fontSize: 13.5, fontWeight: '600', maxWidth: 140 },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 7, backgroundColor: 'rgba(45,206,137,0.14)' },
  badgeText: { color: '#1A8F63', fontSize: 11, fontWeight: '800' },
});
