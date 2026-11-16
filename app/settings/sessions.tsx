// app/settings/sessions.tsx — login activity
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppBackground from '@/components/ui/AppBackground';
import { TAB_BAR_SPACE } from '@/components/UserTabBar';
import GlassCard from '@/components/ui/GlassCard';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { Card, IconShape } from '@/constants/brand';
import ApiService from '@/utils/api';
import { DEVICE_NAME } from '@/utils/device';
import { useTimeFormat } from '@/utils/timeFormat';


export default function LoginActivityScreen() {
  const tf = useTimeFormat();
  const when = (iso: string) => tf.dateTime(iso, { year: true });
  const insets = useSafeAreaInsets();
  const [events, setEvents] = useState<any[] | null>(null);

  useEffect(() => {
    ApiService.get('/api/auth/login-activity/')
      .then((r) => r.json())
      .then((d) => setEvents(d.events || []))
      .catch(() => setEvents([]));
  }, []);

  return (
    <AppBackground>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_SPACE }}>
        <ScreenHeader title="Login activity" subtitle="Recent sign-ins to your account" />
        <View style={styles.body}>
          <GlassCard padded={false}>
            {events === null ? (
              <View style={{ padding: 30 }}><ActivityIndicator color="#5E72E4" /></View>
            ) : events.length === 0 ? (
              <Text style={styles.empty}>No sign-ins recorded yet.</Text>
            ) : (
              events.map((e, i) => {
                const thisPhone = e.device === DEVICE_NAME && i === 0;
                return (
                  <View key={e.id} style={[styles.row, i < events.length - 1 && styles.divider]}>
                    <View style={[styles.icon, { backgroundColor: thisPhone ? IconShape.success.bg : IconShape.info.bg }]}>
                      <Ionicons name={e.method === 'google' ? 'logo-google' : 'phone-portrait-outline'} size={18} color={thisPhone ? IconShape.success.fg : IconShape.info.fg} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.device}>{e.device}</Text>
                      <Text style={styles.meta}>{when(e.at)} · {e.method === 'google' ? 'Google' : 'Password'}{e.ip ? ` · ${e.ip}` : ''}</Text>
                    </View>
                    {thisPhone ? <Text style={styles.current}>This phone</Text> : null}
                  </View>
                );
              })
            )}
          </GlassCard>
          <Text style={styles.footer}>Don’t recognise a sign-in? Change your password and use “Sign out other devices” in Settings.</Text>
        </View>
      </ScrollView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 18, width: '100%', maxWidth: 560, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: Card.divider },
  icon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  device: { color: Card.title, fontSize: 14.5, fontWeight: '800' },
  meta: { color: Card.muted, fontSize: 12, marginTop: 1 },
  current: { color: '#1A8F63', fontWeight: '800', fontSize: 12 },
  empty: { color: Card.muted, textAlign: 'center', padding: 24 },
  footer: { color: 'rgba(255,255,255,0.8)', fontSize: 12.5, marginTop: 12, marginHorizontal: 4, lineHeight: 18 },
});
