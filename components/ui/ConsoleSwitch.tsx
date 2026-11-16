// Admin-only "Admin console" switch for the user app (card + compact header chip).
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/constants/brand';
import { switchToAdmin } from '@/utils/consoleMode';

/** Full-width card (profile screen). */
export function AdminConsoleCard() {
  return (
    <Pressable onPress={switchToAdmin} style={({ pressed }) => [styles.cardWrap, pressed && { transform: [{ scale: 0.985 }] }]} accessibilityRole="button" accessibilityLabel="Switch to admin console">
      <LinearGradient colors={['#172B4D', '#1A174D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
        <View style={styles.circle} />
        <LinearGradient colors={['#FB6340', '#FBB140']} style={styles.icon}>
          <Ionicons name="shield-checkmark" size={24} color="#FFFFFF" />
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Admin console</Text>
            <View style={styles.badge}><Text style={styles.badgeText}>ADMIN</Text></View>
          </View>
          <Text style={styles.sub}>Manage draws, payouts, users & referrals</Text>
        </View>
        <View style={styles.go}>
          <Feather name="repeat" size={16} color="#172B4D" />
        </View>
      </LinearGradient>
    </Pressable>
  );
}

/** Compact chip for headers (dashboard). */
export function AdminConsoleChip() {
  return (
    <Pressable onPress={switchToAdmin} style={({ pressed }) => [styles.chip, pressed && { opacity: 0.8 }]} accessibilityLabel="Switch to admin console" hitSlop={6}>
      <Ionicons name="shield-checkmark" size={15} color="#FBB140" />
      <Text style={styles.chipText}>Admin</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardWrap: { borderRadius: Card.radius, ...Card.shadow, backgroundColor: '#172B4D' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: Card.radius, overflow: 'hidden' },
  circle: { position: 'absolute', right: -40, top: -50, width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.06)' },
  icon: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: '#FFFFFF', fontSize: 16.5, fontWeight: '900' },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(251,177,64,0.2)' },
  badgeText: { color: '#FBB140', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  sub: { color: 'rgba(255,255,255,0.72)', fontSize: 12.5, marginTop: 2 },
  go: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, height: 34, borderRadius: 17,
    backgroundColor: 'rgba(23,43,77,0.55)', borderWidth: 1, borderColor: 'rgba(251,177,64,0.55)',
  },
  chipText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12.5 },
});
