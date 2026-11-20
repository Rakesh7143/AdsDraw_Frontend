// components/games/CoinStatus.tsx — "today's coins" status for the games hub and each game.
// Deliberately shows NO numbers: the server keeps the daily limit and today's total private and
// only says whether coins are still open and whether the first-win bonus is waiting.
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { TodayStats } from '@/utils/gamesApi';

type State = 'first' | 'open' | 'done';

const COPY: Record<State, { icon: string; title: string; text: string; colors: [string, string]; tint: string }> = {
  first: {
    icon: 'trophy-award',
    title: 'First-win bonus is waiting',
    text: 'Win any game today to collect today’s biggest coin reward.',
    colors: ['#8A5A00', '#E0A100'],
    tint: '#FFE9A3',
  },
  open: {
    icon: 'star-four-points',
    title: 'Coins are on',
    text: 'Every win earns coins, and gold coins pop up while you play.',
    colors: ['#1A7F5A', '#2DCE89'],
    tint: '#D7FFE9',
  },
  done: {
    icon: 'weather-night',
    title: 'Today’s coins collected',
    text: 'Play for fun and beat your best score. Coins are back tomorrow.',
    colors: ['#2E3A6E', '#5E72E4'],
    tint: '#DCE3FF',
  },
};

export function coinState(today?: TodayStats | null): State {
  if (!today) return 'open';
  if (!today.coins_open) return 'done';
  return today.first_win_open ? 'first' : 'open';
}

/** Full card (games hub). `compact` = one-line strip (game screen). */
export default function CoinStatus({ today, compact = false }: { today?: TodayStats | null; compact?: boolean }) {
  const c = COPY[coinState(today)];
  if (compact) {
    return (
      <View style={[st.strip, { borderColor: c.colors[1] + '66', backgroundColor: c.colors[1] + '1F' }]}>
        <MaterialCommunityIcons name={c.icon as any} size={18} color={c.tint} />
        <Text style={[st.stripText, { color: c.tint }]} numberOfLines={2}>
          <Text style={st.bold}>{c.title}. </Text>{c.text}
        </Text>
      </View>
    );
  }
  return (
    <LinearGradient colors={c.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.card}>
      <View style={st.icon}><MaterialCommunityIcons name={c.icon as any} size={26} color="#fff" /></View>
      <View style={{ flex: 1 }}>
        <Text style={st.kicker}>TODAY</Text>
        <Text style={st.title}>{c.title}</Text>
        <Text style={st.text}>{c.text}</Text>
      </View>
    </LinearGradient>
  );
}

const st = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 20, padding: 16, marginTop: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  icon: { width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  kicker: { color: 'rgba(255,255,255,0.75)', fontSize: 10.5, fontWeight: '900', letterSpacing: 1.2 },
  title: { color: '#fff', fontSize: 17, fontWeight: '900', marginTop: 1 },
  text: { color: 'rgba(255,255,255,0.88)', fontSize: 12.5, lineHeight: 18, marginTop: 2 },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1 },
  stripText: { flex: 1, fontSize: 12.5, lineHeight: 17 },
  bold: { fontWeight: '900' },
});
