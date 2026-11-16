// app/settings/fair-play.tsx — How results work (from live server rules) + public result history
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppBackground from '@/components/ui/AppBackground';
import { TAB_BAR_SPACE } from '@/components/UserTabBar';
import GlassCard from '@/components/ui/GlassCard';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { Card, IconShape, IconTone } from '@/constants/brand';
import ApiService from '@/utils/api';
import { AppConfig, getAppConfig } from '@/utils/appConfig';
import { useTimeFormat } from '@/utils/timeFormat';

const inr = (n: any) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function FairPlayScreen() {
  const insets = useSafeAreaInsets();
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  const [history, setHistory] = useState<any[] | null>(null);

  useEffect(() => {
    getAppConfig(true).then(setCfg);
    ApiService.get('/api/results/history/')
      .then((r) => r.json())
      .then((d) => setHistory(d.results || []))
      .catch(() => setHistory([]));
  }, []);

  const r = cfg?.rules;
  const tf = useTimeFormat();
  const hourLabel = tf.hour;
  const timeLabel = (hhmm: string) => tf.clock(hhmm);

  return (
    <AppBackground>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_SPACE }}>
        <ScreenHeader title="How results work" subtitle="Clear rules, published results" />
        <View style={styles.body}>
          {!r ? (
            <GlassCard><ActivityIndicator color="#5E72E4" /></GlassCard>
          ) : (
            <GlassCard>
              <Step n={1} tone="primary" icon="time-outline" title={`Pick a number before ${hourLabel(r.pick_close_hour)}`}
                text={`Choose one number from ${r.number_range[0]} to ${r.number_range[1]} each day${r.ads_for_daily_pick ? ` after watching ${r.ads_for_daily_pick} ads` : ''}. Picking closes at ${hourLabel(r.pick_close_hour)}.`} />
              <Step n={2} tone="info" icon="shuffle-outline" title="The lucky number is chosen"
                text={r.auto_draw
                  ? `The admin sets the day’s lucky number, or — if none is set — at ${timeLabel(r.auto_draw_time)} the system draws one at random from ${r.number_range[0]}–${r.number_range[1]}. Every number has the same chance; what players picked is never used to choose it.`
                  : 'The admin sets and announces the day’s lucky number after picking closes.'} />
              <Step n={3} tone="success" icon="people-outline" title="Winners share the prize pool"
                text={`${r.winner_share_percent}% of the day’s prize pool is shared equally between everyone who picked the lucky number. If nobody picked it, no prize is paid that day.`} />
              <Step n={4} tone="warning" icon="wallet-outline" title="Winnings go to your wallet"
                text={`Prizes are credited instantly when the result is announced. Withdraw from ₹${Number(r.min_withdrawal).toFixed(0)} to your UPI ID — paid within ${cfg?.support.payout_sla_hours} hours, with a payment proof you can view.`} />
              <Step n={5} tone="danger" icon="lock-closed-outline" title="One result, published once" last
                text="Each day’s result can only be published and paid once, and every result is listed below for anyone to check." />
            </GlassCard>
          )}

          <Text style={styles.section}>Result history</Text>
          <GlassCard padded={false}>
            {history === null ? (
              <View style={{ padding: 24 }}><ActivityIndicator color="#5E72E4" /></View>
            ) : history.length === 0 ? (
              <Text style={styles.empty}>No results yet.</Text>
            ) : (
              history.map((h, i) => (
                <View key={h.date} style={[styles.row, i < history.length - 1 && styles.divider]}>
                  <View style={styles.ball}><Text style={styles.ballText}>{h.winning_number}</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.date}>{new Date(h.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</Text>
                    <Text style={styles.meta}>{h.method} · {h.winners} winner{h.winners === 1 ? '' : 's'}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.paid}>{inr(h.paid)}</Text>
                    <Text style={styles.meta}>paid</Text>
                  </View>
                </View>
              ))
            )}
          </GlassCard>

          <Text style={styles.section}>Play responsibly</Text>
          <GlassCard>
            <Text style={styles.p}>Roz Pick is for fun. Play only with time you can spare, take breaks, and never borrow to play. You must be 18 or older.</Text>
            <Text style={[styles.p, { marginTop: 8 }]}>Need a break? Turn on App lock or delete your account anytime from Settings.</Text>
          </GlassCard>
        </View>
      </ScrollView>
    </AppBackground>
  );
}

function Step({ n, tone, icon, title, text, last }: { n: number; tone: IconTone; icon: string; title: string; text: string; last?: boolean }) {
  return (
    <View style={styles.step}>
      <View style={{ alignItems: 'center' }}>
        <View style={[styles.stepIcon, { backgroundColor: IconShape[tone].bg }]}>
          <Ionicons name={icon as any} size={18} color={IconShape[tone].fg} />
        </View>
        {!last ? <View style={styles.line} /> : null}
      </View>
      <View style={{ flex: 1, paddingBottom: last ? 0 : 16 }}>
        <Text style={styles.stepNum}>STEP {n}</Text>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={styles.stepText}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 18, width: '100%', maxWidth: 560, alignSelf: 'center' },
  step: { flexDirection: 'row', gap: 14 },
  stepIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1, width: 2, backgroundColor: Card.divider, marginTop: 4 },
  stepNum: { color: Card.muted, fontSize: 10.5, fontWeight: '800', letterSpacing: 1 },
  stepTitle: { color: Card.title, fontSize: 15, fontWeight: '800', marginTop: 1 },
  stepText: { color: Card.text, fontSize: 13.5, lineHeight: 19, marginTop: 3 },
  section: { color: '#FFFFFF', fontSize: 13, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', marginTop: 22, marginBottom: 8, marginLeft: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: Card.divider },
  ball: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(94,114,228,0.12)' },
  ballText: { color: '#5E72E4', fontWeight: '900', fontSize: 16 },
  date: { color: Card.title, fontWeight: '800', fontSize: 14 },
  meta: { color: Card.muted, fontSize: 12 },
  paid: { color: '#1A8F63', fontWeight: '900', fontSize: 14.5 },
  empty: { color: Card.muted, textAlign: 'center', padding: 24 },
  p: { color: Card.text, fontSize: 13.5, lineHeight: 19 },
});
