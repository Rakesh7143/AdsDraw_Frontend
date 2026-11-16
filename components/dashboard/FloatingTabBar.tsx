// Floating glass tab bar with a raised centre "Pick" button.
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Tab = { key: string; label: string; icon: React.ReactNode; onPress: () => void; active?: boolean };

export default function FloatingTabBar({ left, right, onCenter, centerLabel = 'Pick' }: {
  left: Tab[];
  right: Tab[];
  onCenter: () => void;
  centerLabel?: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 10) + 4 }]}>
      <View style={styles.bar}>
        <BlurView intensity={Platform.OS === 'ios' ? 50 : 35} tint="dark" experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, styles.tint]} />
        {left.map(({ key, ...t }) => <TabItem key={key} {...t} />)}
        <View style={{ width: 70 }} />
        {right.map(({ key, ...t }) => <TabItem key={key} {...t} />)}
      </View>
      <Pressable onPress={onCenter} style={({ pressed }) => [styles.fab, { transform: [{ scale: pressed ? 0.94 : 1 }] }]} accessibilityLabel={centerLabel}>
        <LinearGradient colors={['#5BE3A8', '#2DCE89', '#1AAE6F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fabInner}>
          <MaterialCommunityIcons name="target" size={28} color="#FFFFFF" />
        </LinearGradient>
        <Text style={styles.fabLabel}>{centerLabel}</Text>
      </Pressable>
    </View>
  );
}

function TabItem({ label, icon, onPress, active }: Omit<Tab, "key">) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.tab, pressed && { opacity: 0.7 }]} accessibilityLabel={label}>
      <View style={[styles.iconWrap, active && styles.iconActive]}>{icon}</View>
      <Text style={[styles.label, active && { color: '#FFFFFF' }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export const TabIcon = {
  home: (active?: boolean) => <Feather name="home" size={20} color={active ? '#FFFFFF' : 'rgba(255,255,255,0.6)'} />,
  ads: () => <MaterialCommunityIcons name="play-circle-outline" size={22} color="rgba(255,255,255,0.6)" />,
  winners: () => <MaterialCommunityIcons name="trophy-outline" size={21} color="rgba(255,255,255,0.6)" />,
  profile: () => <Feather name="user" size={20} color="rgba(255,255,255,0.6)" />,
};

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  bar: {
    width: '100%', maxWidth: 520, flexDirection: 'row', alignItems: 'center', height: 66, borderRadius: 24, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
    shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 16,
  },
  tint: { backgroundColor: 'rgba(23,43,77,0.72)' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  iconWrap: { width: 40, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  iconActive: { backgroundColor: 'rgba(94,114,228,0.45)' },
  label: { color: 'rgba(255,255,255,0.6)', fontSize: 10.5, fontWeight: '700' },
  fab: { position: 'absolute', top: -22, alignItems: 'center' },
  fabInner: {
    width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#1E2F5C',
    shadowColor: '#2DCE89', shadowOpacity: 0.6, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 18,
  },
  fabLabel: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800', marginTop: 3 },
});
