/**
 * Admin console UI kit — Argon Dashboard style:
 * light grey workspace, white cards with soft shadows, colour-coded icon shapes,
 * status badges, segmented filters and compact action buttons.
 */
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';

import { Card, IconShape, IconTone } from '@/constants/brand';

export const A = {
  page: '#F4F5F7',
  card: '#FFFFFF',
  title: '#172B4D',
  text: '#525F7F',
  muted: '#8898AA',
  border: '#E9ECEF',
  divider: '#F0F2F7',
  soft: '#F7FAFC',
  indigo: '#5E72E4',
  purple: '#825EE4',
  green: '#2DCE89',
  greenDark: '#1A8F63',
  orange: '#FB6340',
  red: '#F5365C',
  cyan: '#11CDEF',
  gold: '#F5A524',
};

export const STATUS: Record<string, { label: string; tone: IconTone }> = {
  pending: { label: 'Pending', tone: 'warning' },
  approved: { label: 'Approved', tone: 'info' },
  paid: { label: 'Paid', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  credited: { label: 'Credited', tone: 'success' },
  uncredited: { label: 'Not credited', tone: 'warning' },
};

export const inr = (n: any, digits = 0) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

// ── Cards ───────────────────────────────────────────────
export function AdminCard({ children, style, padded = true }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[]; padded?: boolean }) {
  return <View style={[s.card, padded && { padding: 16 }, style]}>{children}</View>;
}

export function CardHeader({ title, subtitle, icon, tone = 'primary', right }: {
  title: string; subtitle?: string; icon?: string; tone?: IconTone; right?: React.ReactNode;
}) {
  return (
    <View style={s.cardHeader}>
      {icon ? <IconShapeView icon={icon} tone={tone} size={36} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={s.cardTitle} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={s.cardSubtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function IconShapeView({ icon, tone = 'primary', size = 40, round = false }: { icon: string; tone?: IconTone; size?: number; round?: boolean }) {
  return (
    <View style={{ width: size, height: size, borderRadius: round ? size / 2 : size * 0.3, alignItems: 'center', justifyContent: 'center', backgroundColor: IconShape[tone].bg }}>
      <Ionicons name={icon as any} size={size * 0.48} color={IconShape[tone].fg} />
    </View>
  );
}

/** Argon "card-stats": label, big value, coloured round icon, optional footnote. */
export function StatTile({ label, value, icon, colors, foot, style }: {
  label: string; value: string; icon: string; colors: [string, string]; foot?: string; style?: ViewStyle;
}) {
  return (
    <View style={[s.card, s.statTile, style]}>
      <View style={{ flex: 1 }}>
        <Text style={s.statLabel} numberOfLines={1}>{label}</Text>
        <Text style={s.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      </View>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.statIcon}>
        <Ionicons name={icon as any} size={20} color="#FFFFFF" />
      </LinearGradient>
      {foot ? <Text style={s.statFoot} numberOfLines={1}>{foot}</Text> : null}
    </View>
  );
}

// ── Small pieces ────────────────────────────────────────
export function Badge({ label, tone = 'primary', icon }: { label: string; tone?: IconTone; icon?: string }) {
  return (
    <View style={[s.badge, { backgroundColor: IconShape[tone].bg }]}>
      {icon ? <Ionicons name={icon as any} size={11} color={IconShape[tone].fg} /> : null}
      <Text style={[s.badgeText, { color: IconShape[tone].fg }]}>{label}</Text>
    </View>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const st = STATUS[status] || { label: status, tone: 'default' as IconTone };
  return <Badge label={st.label} tone={st.tone} />;
}

export function Initials({ name, size = 40, tone = 'primary' }: { name?: string; size?: number; tone?: IconTone }) {
  const parts = (name || '?').trim().split(/\s+/);
  const ini = ((parts[0]?.[0] || '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: IconShape[tone].bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: IconShape[tone].fg, fontWeight: '800', fontSize: size * 0.36 }}>{ini}</Text>
    </View>
  );
}

export function Btn({ title, onPress, tone = 'primary', variant = 'solid', icon, loading, disabled, style, small }: {
  title: string; onPress: () => void; tone?: IconTone; variant?: 'solid' | 'soft' | 'outline';
  icon?: string; loading?: boolean; disabled?: boolean; style?: ViewStyle; small?: boolean;
}) {
  const fg = IconShape[tone].fg;
  const solid = variant === 'solid';
  const color = solid ? '#FFFFFF' : fg;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        solid && { backgroundColor: fg, ...s.btnShadow, shadowColor: fg },
        variant === 'soft' && { backgroundColor: IconShape[tone].bg },
        variant === 'outline' && { borderWidth: 1, borderColor: fg + '55', backgroundColor: '#FFFFFF' },
        { opacity: disabled ? 0.5 : pressed ? 0.85 : 1, transform: [{ translateY: pressed ? 1 : 0 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} size="small" />
      ) : (
        <>
          {icon ? <Ionicons name={icon as any} size={small ? 14 : 16} color={color} /> : null}
          <Text style={[s.btnText, small && { fontSize: 12.5 }, { color }]} numberOfLines={1}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function SearchBar({ value, onChangeText, placeholder }: { value: string; onChangeText: (t: string) => void; placeholder: string }) {
  return (
    <View style={s.search}>
      <Feather name="search" size={17} color={A.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#ADB5BD"
        style={s.searchInput}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={10}>
          <Feather name="x-circle" size={16} color={A.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Segmented filter chips with optional counts. */
export function Segmented<T extends string>({ options, value, onChange }: {
  options: { key: T; label: string; count?: number }[]; value: T; onChange: (k: T) => void;
}) {
  return (
    <View style={s.segmented}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable key={o.key} onPress={() => onChange(o.key)} style={[s.segment, active && s.segmentActive]}>
            <Text style={[s.segmentText, active && s.segmentTextActive]} numberOfLines={1}>{o.label}</Text>
            {o.count !== undefined && o.count > 0 ? (
              <View style={[s.segmentCount, active && { backgroundColor: 'rgba(255,255,255,0.25)' }]}>
                <Text style={[s.segmentCountText, active && { color: '#FFFFFF' }]}>{o.count}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function EmptyState({ icon, title, text, tone = 'primary' }: { icon: string; title: string; text?: string; tone?: IconTone }) {
  return (
    <View style={s.empty}>
      <IconShapeView icon={icon} tone={tone} size={58} />
      <Text style={s.emptyTitle}>{title}</Text>
      {text ? <Text style={s.emptyText}>{text}</Text> : null}
    </View>
  );
}

export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <AdminCard padded={false}>
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={[s.skelRow, i < rows - 1 && s.divider]}>
          <View style={[s.skel, { width: 40, height: 40, borderRadius: 20 }]} />
          <View style={{ flex: 1, gap: 8 }}>
            <View style={[s.skel, { width: '60%', height: 12 }]} />
            <View style={[s.skel, { width: '35%', height: 10 }]} />
          </View>
        </View>
      ))}
    </AdminCard>
  );
}

export function SectionLabel({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <View style={s.sectionLabel}>
      <Text style={s.sectionLabelText}>{title}</Text>
      {right}
    </View>
  );
}

export function KeyValue({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  return (
    <View style={s.kv}>
      <Text style={s.kvLabel}>{label}</Text>
      <Text style={[s.kvValue, valueColor ? { color: valueColor } : null]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

export const adminStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 16 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  name: { color: A.title, fontSize: 15, fontWeight: '700' },
  meta: { color: A.muted, fontSize: 12, marginTop: 1 },
  amount: { color: A.title, fontSize: 16, fontWeight: '800' },
});

const s = StyleSheet.create({
  card: { backgroundColor: A.card, borderRadius: 16, ...Card.shadow, shadowOpacity: 0.1, shadowRadius: 16, elevation: 4 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  cardTitle: { color: A.title, fontSize: 16, fontWeight: '800' },
  cardSubtitle: { color: A.muted, fontSize: 12.5, marginTop: 1 },

  statTile: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', padding: 14, gap: 10 },
  statLabel: { color: A.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
  statValue: { color: A.title, fontSize: 22, fontWeight: '800', marginTop: 3 },
  statIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  statFoot: { width: '100%', color: A.muted, fontSize: 11.5, marginTop: -2 },

  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.3, textTransform: 'uppercase' },

  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10 },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 11, borderRadius: 8 },
  btnShadow: { shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  btnText: { fontSize: 14, fontWeight: '800' },

  search: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, height: 46, borderRadius: 12,
    backgroundColor: A.card, borderWidth: 1, borderColor: A.border,
  },
  searchInput: { flex: 1, color: A.title, fontSize: 14.5 },

  segmented: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  segment: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 20,
    backgroundColor: A.card, borderWidth: 1, borderColor: A.border,
  },
  segmentActive: { backgroundColor: A.indigo, borderColor: A.indigo },
  segmentText: { color: A.text, fontSize: 13, fontWeight: '700' },
  segmentTextActive: { color: '#FFFFFF' },
  segmentCount: { minWidth: 20, paddingHorizontal: 5, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: A.soft },
  segmentCountText: { color: A.text, fontSize: 11, fontWeight: '800' },

  empty: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 20 },
  emptyTitle: { color: A.title, fontSize: 16, fontWeight: '800', marginTop: 12 },
  emptyText: { color: A.muted, fontSize: 13, textAlign: 'center', marginTop: 4 },

  skelRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  skel: { backgroundColor: '#EDF0F5', borderRadius: 6 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },

  sectionLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 10 },
  sectionLabelText: { color: A.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' },

  kv: { flex: 1 },
  kvLabel: { color: A.muted, fontSize: 11.5, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  kvValue: { color: A.title, fontSize: 15, fontWeight: '800', marginTop: 2 },
});
