/**
 * Apple-Widgets–style building blocks: squircle tiles (small 2x2 / medium 4x2),
 * frosted glass or vivid gradient fills, small-caps headers, big bold values,
 * progress rings and home-screen style app icons.
 */
import { LinearGradient } from 'expo-linear-gradient';
import React, { createContext, useContext } from 'react';
import { Pressable, StyleSheet, Text, TextStyle, useWindowDimensions, View, ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Stop, LinearGradient as SvgGradient } from 'react-native-svg';

import { Brand, Card } from '@/constants/brand';

/** true inside white (Argon) widgets so text defaults switch to navy. */
const OnLight = createContext(false);

export const WIDGET_GAP = 14;
export const WIDGET_PAD = 18; // horizontal screen padding
export const WIDGET_RADIUS = 20;

/** Argon Design System gradients (bg-gradient-success / warning / info / primary / danger / default). */
export const WidgetFills = {
  emerald: ['#2DCE89', '#2DCECC'], // success
  mint: ['#5BE3A8', '#2DCE89'],
  sunset: ['#FB6340', '#FBB140'], // warning — warm complement to the indigo background
  gold: ['#FFD600', '#FBB140'],
  ocean: ['#11CDEF', '#1171EF'], // info
  violet: ['#5E72E4', '#825EE4'], // primary
  rose: ['#F5365C', '#F56036'], // danger
  night: ['#172B4D', '#1A174D'], // default
} as const;
export type WidgetFill = keyof typeof WidgetFills;

export function useWidgetSize() {
  const { width } = useWindowDimensions();
  const inner = Math.min(width, 520) - WIDGET_PAD * 2;
  const small = (inner - WIDGET_GAP) / 2;
  return { small, medium: inner, inner };
}

type WidgetProps = {
  size?: 'small' | 'medium' | 'large';
  /** gradient fill; omit for frosted glass */
  fill?: WidgetFill;
  onPress?: () => void;
  style?: ViewStyle | ViewStyle[];
  children: React.ReactNode;
  accessibilityLabel?: string;
};

export function Widget({ size = 'small', fill, onPress, style, children, accessibilityLabel }: WidgetProps) {
  const { small, medium } = useWidgetSize();
  const dims =
    size === 'small' ? { width: small, height: small } :
    size === 'medium' ? { width: medium, minHeight: small } :
    { width: medium, minHeight: small * 2 + WIDGET_GAP };
  // Margins belong on the outer (shadow) wrapper. On the inner tile they stretch the wrapper's white
  // background into a strip under the card instead of leaving a real gap.
  const { margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, marginVertical, ...inner } = StyleSheet.flatten(style) || {};
  const outer = { margin, marginTop, marginBottom, marginLeft, marginRight, marginHorizontal, marginVertical };

  const body = (
    <View style={[styles.tile, dims, !fill && styles.whiteTile, inner]}>
      {fill ? (
        <>
          <LinearGradient colors={WidgetFills[fill]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          {/* soft top sheen like iOS widgets */}
          <LinearGradient
            colors={['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 0.55 }}
            style={StyleSheet.absoluteFill}
          />
        </>
      ) : null}
      <OnLight.Provider value={!fill}>
        <View style={styles.content}>{children}</View>
      </OnLight.Provider>
    </View>
  );

  if (!onPress) return <View style={[styles.shadow, outer]}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.shadow, outer, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}
    >
      {body}
    </Pressable>
  );
}

export function WidgetHeader({
  icon, label, color, right,
}: { icon?: React.ReactNode; label: string; color?: string; right?: React.ReactNode }) {
  const light = useContext(OnLight);
  color = color ?? (light ? Card.muted : Brand.textSecondary);
  return (
    <View style={styles.header}>
      {icon}
      <Text style={[styles.headerText, { color }]} numberOfLines={1}>{label}</Text>
      {right ? <View style={{ marginLeft: 'auto' }}>{right}</View> : null}
    </View>
  );
}

export function WidgetValue({ children, size = 34, color, style }: {
  children: React.ReactNode; size?: number; color?: string; style?: TextStyle;
}) {
  const light = useContext(OnLight);
  color = color ?? (light ? Card.title : Brand.text);
  return (
    <Text style={[styles.value, { fontSize: size, color }, style]} numberOfLines={1} adjustsFontSizeToFit>
      {children}
    </Text>
  );
}

export function WidgetCaption({ children, color, style }: { children: React.ReactNode; color?: string; style?: TextStyle }) {
  const light = useContext(OnLight);
  color = color ?? (light ? Card.text : Brand.textSecondary);
  return <Text style={[styles.caption, { color }, style]} numberOfLines={2}>{children}</Text>;
}

/** Row of two small widgets. */
export function WidgetRow({ children }: { children: React.ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

/** iOS activity-style progress ring. */
export function ProgressRing({
  progress, size = 64, stroke = 8, colors = ['#5BE3A8', '#2DCE89'], track, children,
}: { progress: number; size?: number; stroke?: number; colors?: readonly [string, string]; track?: string; children?: React.ReactNode }) {
  const light = useContext(OnLight);
  track = track ?? (light ? '#E9ECEF' : 'rgba(255,255,255,0.18)');
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress || 0));
  const id = `ring-${colors[0].slice(1)}-${size}`;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <SvgGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </SvgGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2} cy={size / 2} r={r}
          stroke={`url(#${id})`} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - p)}
        />
      </Svg>
      {children}
    </View>
  );
}

/** Home-screen style app icon: gradient squircle + label underneath. */
export function AppIconTile({ icon, label, fill, onPress, badge }: {
  icon: React.ReactNode; label: string; fill: WidgetFill; onPress: () => void; badge?: string;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.appIcon, { opacity: pressed ? 0.75 : 1 }]} accessibilityLabel={label}>
      <View style={styles.appIconShadow}>
        <LinearGradient colors={WidgetFills[fill]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.appIconTile}>
          <LinearGradient
            colors={['rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 0.6 }}
            style={StyleSheet.absoluteFill}
          />
          {icon}
        </LinearGradient>
        {badge ? (
          <View style={styles.badge}><Text style={styles.badgeText}>{badge}</Text></View>
        ) : null}
      </View>
      <Text style={styles.appIconLabel} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function SectionLabel({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10}><Text style={styles.sectionAction}>{action}</Text></Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: WIDGET_RADIUS, overflow: 'hidden' },
  whiteTile: { backgroundColor: Card.bg, borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  content: { flex: 1, padding: 16 },
  shadow: { borderRadius: WIDGET_RADIUS, backgroundColor: Card.bg, ...Card.shadow },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  headerText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.9, textTransform: 'uppercase' },
  value: { fontWeight: '800', letterSpacing: -1 },
  caption: { fontSize: 12.5, fontWeight: '600', marginTop: 2 },
  row: { flexDirection: 'row', gap: WIDGET_GAP, marginBottom: WIDGET_GAP },

  appIcon: { width: '25%', alignItems: 'center', marginBottom: 18 },
  appIconShadow: {
    shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 10, elevation: 6,
  },
  appIconTile: { width: 60, height: 60, borderRadius: 17, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  appIconLabel: { color: Brand.text, fontSize: 12, fontWeight: '600', marginTop: 7 },
  badge: {
    position: 'absolute', top: -6, right: -8, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5,
    backgroundColor: '#FF3B30', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Brand.bg,
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },

  section: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 10, marginBottom: 12, paddingHorizontal: 2 },
  sectionTitle: { color: Brand.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
  sectionAction: { color: Brand.primary, fontSize: 15, fontWeight: '600' },
});
