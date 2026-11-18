// app/games/index.tsx — Games hub: coin balance + convert, today's limits, the 7 games,
// and one place to see every score.
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Href, router, Stack, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import GameIcon from '@/components/games/GameIcon';
import AppBackground from '@/components/ui/AppBackground';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { TAB_BAR_SPACE } from '@/components/UserTabBar';
import { Brand } from '@/constants/brand';
import { GAMES } from '@/constants/games';
import { GamesApi, type CoinEntry, type GamesHome, type GameStats } from '@/utils/gamesApi';
import { friendlyError } from '@/utils/friendlyError';
import { resetToLogin } from '@/utils/navigation';

const fmt = (n: number) => Number(n || 0).toLocaleString('en-IN');
const KIND_LABEL: Record<CoinEntry['kind'], string> = {
  pickup: 'Bonus coin',
  goal: 'Goal reward',
  playtime: 'Play-time bonus',
  convert: 'Converted to wallet',
};

function Coin({ size = 18 }: { size?: number }) {
  return (
    <LinearGradient colors={['#FFF3B0', '#FFCF33', '#E39A00']} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.55, fontWeight: '900', color: '#9A6400' }}>R</Text>
    </LinearGradient>
  );
}

function Bar({ value, color }: { value: number; color: string }) {
  return (
    <View style={s.barTrack}>
      <View style={[s.barFill, { width: `${Math.max(0, Math.min(1, value)) * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

export default function GamesHub() {
  const [data, setData] = useState<GamesHome | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [converting, setConverting] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await GamesApi.home());
      setError('');
    } catch (e: any) {
      if (e?.message !== 'SESSION_EXPIRED') setError(friendlyError(e, 'Could not load games.'));
      else resetToLogin();
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // reload every time the hub comes back into view (e.g. after a game)
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const stats: Record<string, GameStats> = {};
  (data?.games || []).forEach((g) => (stats[g.slug] = g));
  const w = data?.wallet;
  const today = data?.today;
  const canConvert = !!w && w.coins >= w.block;

  const convert = () => {
    if (!w || !canConvert) return;
    const coins = Math.floor(w.coins / w.block) * w.block;
    Alert.alert('Convert coins', `Convert ${fmt(coins)} coins into ₹${fmt(w.convertible_rupees)} in your wallet?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Convert',
        onPress: async () => {
          setConverting(true);
          try {
            const r = await GamesApi.convert();
            Alert.alert('Done', `₹${fmt(r.rupees)} added to your wallet.\nWallet balance: ₹${fmt(r.money_balance)}`);
            load();
          } catch (e: any) {
            Alert.alert('Could not convert', friendlyError(e, 'Please try again.'));
          } finally {
            setConverting(false);
          }
        },
      },
    ]);
  };

  const minutes = today ? Math.floor(today.seconds_played / 60) : 0;

  return (
    <AppBackground>
      {/* No open animation here: on Android the app-wide fade_from_bottom transition can get stuck fully
          transparent when a screen this heavy mounts during it, leaving only the blue window background. */}
      <Stack.Screen options={{ animation: 'none' }} />
      <ScreenHeader title="Games" subtitle="Play, score and earn coins" />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: TAB_BAR_SPACE + 16 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor="#fff" />}>
        {/* coin wallet */}
        <LinearGradient colors={['#3B2A8C', '#5E72E4']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.wallet}>
          <View style={s.walletTop}>
            <Coin size={44} />
            <View style={{ flex: 1 }}>
              <Text style={s.walletLabel}>YOUR COINS</Text>
              <Text style={s.walletCoins}>{w ? fmt(w.coins) : '—'}</Text>
            </View>
            <Pressable
              onPress={convert}
              disabled={!canConvert || converting}
              style={({ pressed }) => [s.convertBtn, !canConvert && s.convertOff, pressed && { opacity: 0.8 }]}>
              {converting ? <ActivityIndicator color="#1B1340" /> : <Text style={[s.convertText, !canConvert && { color: 'rgba(255,255,255,0.7)' }]}>{canConvert ? `Get ₹${fmt(w!.convertible_rupees)}` : 'Convert'}</Text>}
            </Pressable>
          </View>
          {w ? (
            <>
              <Bar value={(w.coins % w.block) / w.block} color="#FFD54A" />
              <Text style={s.walletHint}>
                {canConvert
                  ? `You can convert now. Every ${fmt(w.block)} coins = ₹${fmt(w.rupees_per_block)}.`
                  : `${fmt(w.to_next)} more coins to convert · ${fmt(w.block)} coins = ₹${fmt(w.rupees_per_block)}`}
              </Text>
            </>
          ) : null}
        </LinearGradient>

        {/* today */}
        {today ? (
          <View style={s.todayRow}>
            <View style={s.todayCard}>
              <Text style={s.todayLabel}>Coins today</Text>
              <Text style={s.todayValue}>{today.earned} / {today.cap}</Text>
              <Bar value={today.earned / Math.max(1, today.cap)} color={Brand.primary} />
              <Text style={s.todayFoot}>{today.earned >= today.cap ? 'Daily limit reached' : 'Daily limit from playing'}</Text>
            </View>
            <View style={s.todayCard}>
              <Text style={s.todayLabel}>Play-time bonus</Text>
              <Text style={s.todayValue}>{today.bonus_claimed ? `+${today.bonus_coins} earned` : `${Math.min(minutes, today.bonus_minutes)} / ${today.bonus_minutes} min`}</Text>
              <Bar value={today.bonus_claimed ? 1 : minutes / Math.max(1, today.bonus_minutes)} color="#FFD54A" />
              <Text style={s.todayFoot}>{today.bonus_claimed ? 'Claimed for today' : `+${today.bonus_coins} coins, once a day`}</Text>
            </View>
          </View>
        ) : null}

        {error ? (
          <Pressable onPress={() => { setLoading(true); load(); }} style={s.error}>
            <Text style={s.errorText}>{error.replace(/[.!]+$/, '')}. Tap to retry.</Text>
          </Pressable>
        ) : null}
        {loading && !data ? <ActivityIndicator color="#fff" style={{ marginTop: 30 }} /> : null}

        {/* games */}
        <Text style={s.section}>All games</Text>
        <View style={s.grid}>
          {GAMES.map((g) => {
            const st = stats[g.slug];
            return (
              <Pressable key={g.slug} onPress={() => router.push(`/games/${g.slug}` as Href)} style={({ pressed }) => [s.cardWrap, pressed && { transform: [{ scale: 0.97 }] }]}>
                <LinearGradient colors={g.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.card}>
                  <MaterialCommunityIcons name={g.icon as any} size={84} color="rgba(255,255,255,0.16)" style={s.cardGhost} />
                  <View style={s.cardIcon}>
                    <GameIcon slug={g.slug} size={58} />
                  </View>
                  <Text style={s.cardName} numberOfLines={1}>{g.name}</Text>
                  <Text style={s.cardTag} numberOfLines={2}>{g.tagline}</Text>
                  <View style={s.cardFoot}>
                    <View style={s.chip}><Text style={s.chipText}>Best {fmt(st?.best_score || 0)}</Text></View>
                    <View style={s.chip}><Text style={s.chipText}>Stage {st?.stage || 1}</Text></View>
                  </View>
                </LinearGradient>
              </Pressable>
            );
          })}
        </View>

        {/* all scores in one place */}
        <View style={s.sectionRow}>
          <Text style={[s.section, { marginTop: 0, marginBottom: 0 }]}>My scores</Text>
          <Pressable onPress={() => router.push('/games/history' as Href)} style={({ pressed }) => [s.historyBtn, pressed && { opacity: 0.75 }]} accessibilityLabel="Open my game history">
            <MaterialCommunityIcons name="chart-bar" size={15} color="#fff" />
            <Text style={s.historyText}>History & charts</Text>
          </Pressable>
        </View>
        <View style={s.table}>
          <View style={[s.tr, s.thRow]}>
            <Text style={[s.th, { flex: 2.2, textAlign: 'left' }]}>Game</Text>
            <Text style={s.th}>Best</Text>
            <Text style={s.th}>Last</Text>
            <Text style={s.th}>Plays</Text>
            <Text style={s.th}>Coins</Text>
          </View>
          {GAMES.map((g, i) => {
            const st = stats[g.slug];
            return (
              <View key={g.slug} style={[s.tr, i === GAMES.length - 1 && { borderBottomWidth: 0 }]}>
                <View style={{ flex: 2.2, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <GameIcon slug={g.slug} size={28} />
                  <Text style={s.tdName} numberOfLines={1}>{g.name}</Text>
                </View>
                <Text style={[s.td, s.tdStrong]}>{fmt(st?.best_score || 0)}</Text>
                <Text style={s.td}>{fmt(st?.last_score || 0)}</Text>
                <Text style={s.td}>{fmt(st?.plays || 0)}</Text>
                <Text style={[s.td, { color: '#FFD54A' }]}>{fmt(st?.coins_earned || 0)}</Text>
              </View>
            );
          })}
        </View>

        {/* coin history */}
        {data?.recent?.length ? (
          <>
            <Text style={s.section}>Recent coins</Text>
            <View style={s.table}>
              {data.recent.map((r, i) => (
                <View key={i} style={[s.tr, i === data.recent.length - 1 && { borderBottomWidth: 0 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.tdName}>{KIND_LABEL[r.kind] || r.kind}</Text>
                    <Text style={s.histSub} numberOfLines={1}>
                      {[r.game, new Date(r.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                  <Text style={[s.histAmt, { color: r.amount < 0 ? '#FF8FA3' : '#7DFF8A' }]}>{r.amount > 0 ? '+' : '−'}{fmt(Math.abs(r.amount))}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        <Text style={s.note}>
          How coins work: bonus coins (+5 to +50) appear now and then while you play, and each game pays a goal reward
          when you beat your highest stage (once a day per game). Playing {today?.bonus_minutes ?? 60} minutes in a day adds a
          one-time bonus. There is a daily coin limit, so coins build up over many days. {fmt(w?.block ?? 1000)} coins = ₹{fmt(w?.rupees_per_block ?? 10)}.
        </Text>
      </ScrollView>
    </AppBackground>
  );
}

const s = StyleSheet.create({
  wallet: { borderRadius: 22, padding: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  walletTop: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  walletLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  walletCoins: { color: '#fff', fontSize: 34, fontWeight: '900', fontVariant: ['tabular-nums'] },
  walletHint: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, marginTop: 8 },
  convertBtn: { backgroundColor: '#FFD54A', paddingHorizontal: 16, paddingVertical: 11, borderRadius: 14, minWidth: 92, alignItems: 'center' },
  convertOff: { backgroundColor: 'rgba(255,255,255,0.14)' },
  convertText: { color: '#1B1340', fontWeight: '900', fontSize: 14 },

  barTrack: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },

  todayRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  todayCard: { flex: 1, backgroundColor: Brand.surface, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: Brand.border, gap: 6 },
  todayLabel: { color: Brand.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  todayValue: { color: '#fff', fontSize: 17, fontWeight: '900' },
  todayFoot: { color: Brand.textMuted, fontSize: 11.5 },

  error: { marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: Brand.dangerSoft, borderWidth: 1, borderColor: Brand.danger },
  errorText: { color: '#FFD0D8', fontWeight: '700', textAlign: 'center' },

  section: { color: '#fff', fontSize: 17, fontWeight: '900', marginTop: 22, marginBottom: 10 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 10 },
  historyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12, backgroundColor: 'rgba(79,142,240,0.28)', borderWidth: 1, borderColor: '#4F8EF0' },
  historyText: { color: '#fff', fontSize: 12.5, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cardWrap: { flexBasis: '47%', flexGrow: 1 },
  card: { borderRadius: 20, padding: 14, minHeight: 168, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  cardGhost: { position: 'absolute', right: -14, top: -8 },
  cardIcon: { width: 58, height: 58, borderRadius: 14, marginBottom: 10, elevation: 6, backgroundColor: 'rgba(0,0,0,0.2)' },
  cardName: { color: '#fff', fontSize: 16, fontWeight: '900' },
  cardTag: { color: 'rgba(255,255,255,0.88)', fontSize: 12, marginTop: 3, lineHeight: 16, minHeight: 32 },
  cardFoot: { flexDirection: 'row', gap: 6, marginTop: 10, flexWrap: 'wrap' },
  chip: { backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 9, paddingHorizontal: 8, paddingVertical: 4 },
  chipText: { color: '#fff', fontSize: 11, fontWeight: '800' },

  table: { backgroundColor: Brand.surface, borderRadius: 18, borderWidth: 1, borderColor: Brand.border, overflow: 'hidden' },
  tr: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  thRow: { backgroundColor: 'rgba(255,255,255,0.06)' },
  th: { flex: 1, color: Brand.textMuted, fontSize: 10.5, fontWeight: '800', textAlign: 'right', textTransform: 'uppercase', letterSpacing: 0.5 },
  td: { flex: 1, color: Brand.textSecondary, fontSize: 13, textAlign: 'right', fontVariant: ['tabular-nums'] },
  tdStrong: { color: '#fff', fontWeight: '900' },
  tdName: { color: '#fff', fontSize: 13, fontWeight: '700', flexShrink: 1 },
  histSub: { color: Brand.textMuted, fontSize: 11.5, marginTop: 2 },
  histAmt: { fontSize: 15, fontWeight: '900', fontVariant: ['tabular-nums'] },
  note: { color: Brand.textMuted, fontSize: 12, lineHeight: 17, marginTop: 16 },
});
