// Premium balance hero: greeting, wallet balance, mini stats and quick actions.
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import Avatar from '@/components/ui/Avatar';

import { type TKey, useT } from '@/i18n';
type Props = {
  name: string;
  photo: string | null;
  dateLabel: string;
  entered: boolean;
  balance: number;
  earned: number;
  streak: number;
  wins: number;
  friends: number;
  onProfile: () => void;
  onWithdraw: () => void;
  onPick: () => void;
  onInvite: () => void;
};

function greeting(t: (k: TKey) => string) {
  const h = new Date().getHours();
  return h < 12 ? t('hero.morning') : h < 17 ? t('hero.afternoon') : t('hero.evening');
}

/** Counts up to `value` once (premium "ticker" effect). */
function useCountUp(value: number, duration = 900) {
  const [shown, setShown] = useState(0);
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    anim.setValue(0);
    const id = anim.addListener(({ value: v }) => setShown(v * value));
    Animated.timing(anim, { toValue: 1, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => anim.removeListener(id);
  }, [value, duration, anim]);
  return shown;
}

export default function HeroCard(p: Props) {
  const { t } = useT();
  const [hidden, setHidden] = useState(false);
  const shown = useCountUp(p.balance);

  return (
    <View style={styles.shadow}>
      <LinearGradient colors={['#1E2F5C', '#172B4D', '#13213F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
        {/* soft glows */}
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <RadialGradient id="g1" cx="90%" cy="0%" r="70%">
              <Stop offset="0" stopColor="#825EE4" stopOpacity={0.55} />
              <Stop offset="1" stopColor="#825EE4" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="g2" cx="0%" cy="100%" r="60%">
              <Stop offset="0" stopColor="#2DCE89" stopOpacity={0.28} />
              <Stop offset="1" stopColor="#2DCE89" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx="90%" cy="0%" r="70%" fill="url(#g1)" />
          <Circle cx="0%" cy="100%" r="60%" fill="url(#g2)" />
        </Svg>
        <View style={styles.sheen} />

        {/* top row */}
        <View style={styles.top}>
          <Pressable onPress={p.onProfile} accessibilityLabel={t('hero.openProfile')}>
            <Avatar uri={p.photo} name={p.name} size={46} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.date}>{p.dateLabel}</Text>
            <Text style={styles.hello} numberOfLines={1}>{greeting(t)}, {p.name || t('hero.there')}</Text>
          </View>
          <View style={[styles.status, p.entered ? styles.statusOn : styles.statusOff]}>
            <View style={[styles.dot, { backgroundColor: p.entered ? '#2DCE89' : '#FBB140' }]} />
            <Text style={styles.statusText}>{p.entered ? t('hero.entered') : t('hero.notEntered')}</Text>
          </View>
        </View>

        {/* balance */}
        <View style={styles.balanceRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>{t('hero.walletBalance')}</Text>
            <Text style={styles.balance} numberOfLines={1} adjustsFontSizeToFit>
              {hidden ? '₹ • • • •' : `₹${shown.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            </Text>
            <Text style={styles.earned}>
              <Ionicons name="trending-up" size={12} color="#5BE3A8" /> {t('hero.lifetime', { amount: p.earned.toLocaleString('en-IN') })}
            </Text>
          </View>
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10} style={styles.eye} accessibilityLabel={hidden ? t('hero.showBalance') : t('hero.hideBalance')}>
            <Feather name={hidden ? 'eye-off' : 'eye'} size={17} color="rgba(255,255,255,0.8)" />
          </Pressable>
        </View>

        {/* mini stats */}
        <View style={styles.stats}>
          <Stat icon={<Ionicons name="flame" size={15} color="#FB6340" />} value={p.streak} label={t('hero.dayStreak')} />
          <View style={styles.sep} />
          <Stat icon={<MaterialCommunityIcons name="trophy" size={15} color="#FFD600" />} value={p.wins} label={t('profile.wins')} />
          <View style={styles.sep} />
          <Stat icon={<Ionicons name="people" size={15} color="#11CDEF" />} value={p.friends} label={t('profile.friends')} />
        </View>

        {/* quick actions */}
        <View style={styles.actions}>
          <Action icon="arrow-up-right" label={t('dash.withdraw')} onPress={p.onWithdraw} />
          <Action icon="target" label={t('tabs.pick')} onPress={p.onPick} primary />
          <Action icon="user-plus" label={t('profile.invite')} onPress={p.onInvite} />
        </View>
      </LinearGradient>
    </View>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <View style={styles.statTop}>{icon}<Text style={styles.statValue}>{value ?? 0}</Text></View>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Action({ icon, label, onPress, primary }: { icon: any; label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.action, primary && styles.actionPrimary, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
      {primary ? (
        <LinearGradient colors={['#5BE3A8', '#2DCE89', '#1AAE6F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      ) : null}
      <Feather name={icon} size={16} color="#FFFFFF" />
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shadow: { borderRadius: 26, backgroundColor: '#172B4D', shadowColor: '#0B1430', shadowOpacity: 0.45, shadowRadius: 24, shadowOffset: { width: 0, height: 14 }, elevation: 14, marginBottom: 14 },
  card: { borderRadius: 26, padding: 18, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  sheen: { position: 'absolute', top: 0, left: 0, right: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.18)' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  date: { color: 'rgba(255,255,255,0.6)', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  hello: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', marginTop: 1 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1 },
  statusOn: { backgroundColor: 'rgba(45,206,137,0.12)', borderColor: 'rgba(45,206,137,0.35)' },
  statusOff: { backgroundColor: 'rgba(251,177,64,0.12)', borderColor: 'rgba(251,177,64,0.35)' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },

  balanceRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 20 },
  label: { color: 'rgba(255,255,255,0.55)', fontSize: 11, fontWeight: '800', letterSpacing: 1.4 },
  balance: { color: '#FFFFFF', fontSize: 40, fontWeight: '900', letterSpacing: -1, marginTop: 2, fontVariant: ['tabular-nums'] },
  earned: { color: '#5BE3A8', fontSize: 12.5, fontWeight: '700', marginTop: 2 },
  eye: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)', marginBottom: 6 },

  stats: { flexDirection: 'row', alignItems: 'center', marginTop: 16, paddingVertical: 12, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  stat: { flex: 1, alignItems: 'center' },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statValue: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  statLabel: { color: 'rgba(255,255,255,0.55)', fontSize: 11, fontWeight: '700', marginTop: 2 },
  sep: { width: 1, height: 26, backgroundColor: 'rgba(255,255,255,0.1)' },

  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  action: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  actionPrimary: { borderColor: 'transparent', shadowColor: '#2DCE89', shadowOpacity: 0.5, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  actionText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13.5 },
});
