// "Today's journey": watch ads → pick number → result, with live step states.
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useT } from '@/i18n';
type Step = { key: string; title: string; sub: string; done: boolean; active: boolean; icon: string; onPress?: () => void };

export default function JourneyCard({ adsWatched, adsNeeded, pick, resultTime, picking, closeLabel = '5:00 PM', onAds, onPick, onResult }: {
  adsWatched: number;
  adsNeeded: number;
  pick: number | null | undefined;
  resultTime: string;
  picking: boolean;
  closeLabel?: string;
  onAds: () => void;
  onPick: () => void;
  onResult: () => void;
}) {
  const { t } = useT();
  const adsDone = adsWatched >= adsNeeded;
  const picked = !!pick;
  const steps: Step[] = [
    { key: 'ads', title: t('journey.watchAds'), sub: adsDone ? t('journey.completed') : t('journey.watched', { done: adsWatched, total: adsNeeded }), done: adsDone, active: !adsDone, icon: 'play', onPress: onAds },
    { key: 'pick', title: t('journey.pickNumber'), sub: picked ? t('journey.youPicked', { n: pick }) : picking ? t('journey.openUntil', { time: closeLabel }) : t('journey.closed'), done: picked, active: adsDone && !picked && picking, icon: 'locate', onPress: onPick },
    { key: 'result', title: t('journey.result'), sub: t('journey.at', { time: resultTime }), done: false, active: picked, icon: 'trophy', onPress: onResult },
  ];
  const progress = (Number(adsDone) + Number(picked)) / 2;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>{t('journey.title')}</Text>
        <Text style={styles.pct}>{Math.round(progress * 100)}%</Text>
      </View>
      <View style={styles.track}>
        <LinearGradient colors={['#5E72E4', '#825EE4']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${Math.max(6, progress * 100)}%` }]} />
      </View>

      <View style={styles.steps}>
        {steps.map((st, i) => (
          <React.Fragment key={st.key}>
            <Pressable onPress={st.onPress} style={({ pressed }) => [styles.step, pressed && { opacity: 0.7 }]}>
              {st.done ? (
                <LinearGradient colors={['#5BE3A8', '#2DCE89']} style={styles.bubble}>
                  <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                </LinearGradient>
              ) : (
                <View style={[styles.bubble, st.active ? styles.bubbleActive : styles.bubbleIdle]}>
                  <Ionicons name={st.icon as any} size={16} color={st.active ? '#5E72E4' : '#ADB5BD'} />
                </View>
              )}
              <Text style={[styles.stepTitle, !st.done && !st.active && { color: '#8898AA' }]}>{st.title}</Text>
              <Text style={[styles.stepSub, st.active && { color: '#5E72E4' }]} numberOfLines={1}>{st.sub}</Text>
            </Pressable>
            {i < steps.length - 1 ? <View style={[styles.connector, st.done && { backgroundColor: '#2DCE89' }]} /> : null}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 16, marginBottom: 14, shadowColor: '#32325D', shadowOpacity: 0.16, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#172B4D', fontSize: 16, fontWeight: '900' },
  pct: { color: '#5E72E4', fontSize: 13, fontWeight: '900' },
  track: { height: 6, borderRadius: 3, backgroundColor: '#EEF1F6', marginTop: 10, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  steps: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 16 },
  step: { flex: 1, alignItems: 'center' },
  bubble: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  bubbleActive: { backgroundColor: 'rgba(94,114,228,0.12)', borderWidth: 2, borderColor: '#5E72E4' },
  bubbleIdle: { backgroundColor: '#F7FAFC', borderWidth: 1, borderColor: '#E9ECEF' },
  stepTitle: { color: '#172B4D', fontSize: 12.5, fontWeight: '800', marginTop: 8 },
  stepSub: { color: '#8898AA', fontSize: 11, fontWeight: '600', marginTop: 1 },
  connector: { width: 24, height: 2, backgroundColor: '#E9ECEF', marginTop: 19 },
});
