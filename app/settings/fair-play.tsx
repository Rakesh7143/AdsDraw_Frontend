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
import { AppConfig, getAppConfig, pickCloseTime } from '@/utils/appConfig';
import { useTimeFormat } from '@/utils/timeFormat';

import { localeOf, useT } from '@/i18n';
const inr = (n: any) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function FairPlayScreen() {
  const { t } = useT();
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
  const resultAt = r?.result_time ? tf.clock(r.result_time) : '';

  return (
    <AppBackground>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_SPACE }}>
        <ScreenHeader title={t('settings.howResults')} subtitle={t('fair.subtitle')} />
        <View style={styles.body}>
          {!r ? (
            <GlassCard><ActivityIndicator color="#5E72E4" /></GlassCard>
          ) : (
            <GlassCard>
              <Step n={1} tone="primary" icon="time-outline" title={t('fair.s1Title', { time: tf.clock(pickCloseTime(cfg).hhmm) })}
                text={t(r.ads_for_daily_pick ? 'fair.s1TextAds' : 'fair.s1Text', { from: r.number_range[0], to: r.number_range[1], ads: r.ads_for_daily_pick, time: tf.clock(pickCloseTime(cfg).hhmm) })} />
              <Step n={2} tone="info" icon="megaphone-outline" title={t('fair.s2Title')}
                chip={resultAt ? t('fair.resultsAt', { time: resultAt }) : undefined}
                text={t('fair.s2Text')} />
              <Step n={3} tone="success" icon="people-outline" title={t('fair.s3Title')}
                text={t('fair.s3Text', { pct: r.winner_share_percent })} />
              <Step n={4} tone="warning" icon="wallet-outline" title={t('fair.s4Title')}
                text={t('fair.s4Text', { min: Number(r.min_withdrawal).toFixed(0), hours: cfg?.support.payout_sla_hours ?? 24 })} />
              <Step n={5} tone="danger" icon="lock-closed-outline" title={t('fair.s5Title')} last
                text={t('fair.s5Text')} />
            </GlassCard>
          )}

          <Text style={styles.section}>{t('fair.history')}</Text>
          <GlassCard padded={false}>
            {history === null ? (
              <View style={{ padding: 24 }}><ActivityIndicator color="#5E72E4" /></View>
            ) : history.length === 0 ? (
              <Text style={styles.empty}>{t('fair.noResults')}</Text>
            ) : (
              history.map((h, i) => (
                <View key={h.date} style={[styles.row, i < history.length - 1 && styles.divider]}>
                  <View style={styles.ball}><Text style={styles.ballText}>{h.winning_number}</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.date}>{new Date(h.date).toLocaleDateString(localeOf(), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</Text>
                    <Text style={styles.meta}>{t('fair.poolWinners', { pool: inr(h.prize_pool), n: h.winners })}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.paid}>{inr(h.paid)}</Text>
                    <Text style={styles.meta}>{t('fair.paid')}</Text>
                  </View>
                </View>
              ))
            )}
          </GlassCard>

          <Text style={styles.section}>{t('fair.responsibly')}</Text>
          <GlassCard>
            <Text style={styles.p}>{t('fair.resp1')}</Text>
            <Text style={[styles.p, { marginTop: 8 }]}>{t('fair.resp2')}</Text>
          </GlassCard>
        </View>
      </ScrollView>
    </AppBackground>
  );
}

function Step({ n, tone, icon, title, text, chip, last }: { n: number; tone: IconTone; icon: string; title: string; text: string; chip?: string; last?: boolean }) {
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
        {chip ? (
          <View style={[styles.chip, { backgroundColor: IconShape[tone].bg }]}>
            <Ionicons name="time-outline" size={13} color={IconShape[tone].fg} />
            <Text style={[styles.chipText, { color: IconShape[tone].fg }]}>{chip}</Text>
          </View>
        ) : null}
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
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginTop: 6 },
  chipText: { fontSize: 12, fontWeight: '800' },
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
