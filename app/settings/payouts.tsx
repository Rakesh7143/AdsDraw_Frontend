// app/settings/payouts.tsx — withdrawal history with payment proofs
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppBackground from '@/components/ui/AppBackground';
import { TAB_BAR_SPACE } from '@/components/UserTabBar';
import GlassCard from '@/components/ui/GlassCard';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { Card, IconShape, IconTone } from '@/constants/brand';
import ApiService from '@/utils/api';

import { localeOf, useT } from '@/i18n';
const TONE: Record<string, IconTone> = { Paid: 'success', Approved: 'info', Pending: 'warning', Rejected: 'danger' };

export default function PayoutsScreen() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<any[] | null>(null);
  const [proof, setProof] = useState<string | null>(null);

  useEffect(() => {
    ApiService.get('/api/withdrawal-history/?all=1')
      .then((r) => r.json())
      .then((d) => setRows(Array.isArray(d) ? d : []))
      .catch(() => setRows([]));
  }, []);

  const isImage = (u: string) => /\.(png|jpe?g|webp|gif)(\?|$)/i.test(u);

  return (
    <AppBackground>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_SPACE }}>
        <ScreenHeader title={t('wallet.history')} subtitle={t('pay.sub')} />
        <View style={styles.body}>
          <GlassCard padded={false}>
            {rows === null ? (
              <View style={{ padding: 30 }}><ActivityIndicator color="#5E72E4" /></View>
            ) : rows.length === 0 ? (
              <Text style={styles.empty}>{t('pay.none')}</Text>
            ) : (
              rows.map((w, i) => {
                const tone = TONE[w.status] || 'default';
                return (
                  <View key={w.id ?? i} style={[styles.row, i < rows.length - 1 && styles.divider]}>
                    <View style={[styles.icon, { backgroundColor: IconShape[tone].bg }]}>
                      <Ionicons name={w.status === 'Paid' ? 'checkmark-done' : w.status === 'Rejected' ? 'close' : 'time-outline'} size={18} color={IconShape[tone].fg} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.amount}>₹{Number(w.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</Text>
                      <Text style={styles.meta}>
                        Requested {w.date}
                        {w.paid_at ? t('pay.paidOn', { date: new Date(w.paid_at).toLocaleDateString(localeOf(), { day: 'numeric', month: 'short' }) }) : ''}
                      </Text>
                    </View>
                    {w.proof_url ? (
                      <Pressable onPress={() => (isImage(w.proof_url) ? setProof(w.proof_url) : Linking.openURL(w.proof_url))} style={styles.proofBtn}>
                        <Ionicons name="receipt-outline" size={14} color="#1A8F63" />
                        <Text style={styles.proofText}>{t('pay.proof')}</Text>
                      </Pressable>
                    ) : (
                      <View style={[styles.status, { backgroundColor: IconShape[tone].bg }]}>
                        <Text style={[styles.statusText, { color: IconShape[tone].fg }]}>{w.status}</Text>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </GlassCard>
        </View>
      </ScrollView>

      <Modal visible={!!proof} transparent animationType="fade" onRequestClose={() => setProof(null)}>
        <Pressable style={styles.overlay} onPress={() => setProof(null)}>
          {proof ? <Image source={{ uri: proof }} style={styles.proofImage} resizeMode="contain" /> : null}
          <Text style={styles.close}>{t('pay.tapClose')}</Text>
        </Pressable>
      </Modal>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 18, width: '100%', maxWidth: 560, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: Card.divider },
  icon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  amount: { color: Card.title, fontSize: 16, fontWeight: '900' },
  meta: { color: Card.muted, fontSize: 12 },
  proofBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9, backgroundColor: 'rgba(45,206,137,0.13)' },
  proofText: { color: '#1A8F63', fontWeight: '800', fontSize: 12.5 },
  status: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontWeight: '800', fontSize: 11.5 },
  empty: { color: Card.muted, textAlign: 'center', padding: 24 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  proofImage: { width: '100%', height: '80%' },
  close: { color: 'rgba(255,255,255,0.7)', marginTop: 12 },
});
