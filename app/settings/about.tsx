// app/settings/about.tsx — About Roz Pick: brand, what the app offers, contact and legal links.
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Href, router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openLegalWeb } from '@/components/legal/LegalDocument';
import AppBackground from '@/components/ui/AppBackground';
import AppLogo from '@/components/ui/AppLogo';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { SettingsRow, SettingsSection } from '@/components/ui/SettingsList';
import { TAB_BAR_SPACE } from '@/components/UserTabBar';
import { Brand, Card } from '@/constants/brand';
import { SUPPORT_EMAIL, WEBSITE_URL } from '@/constants/config';
import { AppConfig, displayVersion, getAppConfig } from '@/utils/appConfig';
import { type TKey, useT } from '@/i18n';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const FEATURES: { icon: IconName; tint: string; title: TKey; text: TKey }[] = [
  { icon: 'grid-outline', tint: Brand.indigo, title: 'about.fDaily', text: 'about.fDailyText' },
  { icon: 'game-controller-outline', tint: Brand.violet, title: 'about.fGames', text: 'about.fGamesText' },
  { icon: 'wallet-outline', tint: Brand.primary, title: 'about.fUpi', text: 'about.fUpiText' },
  { icon: 'shield-checkmark-outline', tint: Brand.warning, title: 'about.fFair', text: 'about.fFairText' },
];

export default function AboutScreen() {
  const insets = useSafeAreaInsets();
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  const { t } = useT();

  useEffect(() => {
    getAppConfig(true).then(setCfg);
  }, []);

  const support = cfg?.support?.email || SUPPORT_EMAIL;
  const year = new Date().getFullYear();

  return (
    <AppBackground>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_SPACE }} showsVerticalScrollIndicator={false}>
        <ScreenHeader title={t('about.title')} subtitle="Roz Pick" />
        <View style={styles.body}>
          {/* ─── HERO ─────────────────────────────────── */}
          <LinearGradient colors={['rgba(255,255,255,0.20)', 'rgba(255,255,255,0.06)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <AppLogo size={84} wordmark="below" />
            <Text style={styles.tagline}>{t('about.tagline')}</Text>
            <Text style={styles.subTagline}>{t('brand.tagline')}</Text>
            <View style={styles.chips}>
              <Chip icon="pricetag-outline" text={t('common.version', { v: displayVersion(cfg) })} />
              <Chip icon="gift-outline" text={t('about.free')} />
              <Chip icon="flag-outline" text={t('about.madeInIndia')} />
            </View>
          </LinearGradient>

          {/* ─── WHAT YOU CAN DO ──────────────────────── */}
          <View style={styles.card}>
            <Text style={styles.kicker}>{t('about.whatYouCanDo')}</Text>
            <View style={styles.grid}>
              {FEATURES.map((f) => (
                <View key={f.title} style={styles.tile}>
                  <View style={[styles.tileIcon, { backgroundColor: f.tint + '1F' }]}>
                    <Ionicons name={f.icon} size={20} color={f.tint} />
                  </View>
                  <Text style={styles.tileTitle}>{t(f.title)}</Text>
                  <Text style={styles.tileText}>{t(f.text)}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* ─── CONTACT ──────────────────────────────── */}
          <SettingsSection title={t('about.contact')}>
            <SettingsRow icon="mail-outline" tone="primary" label={t('about.support')} value={support} hint={cfg?.support?.hours}
              onPress={() => Linking.openURL(`mailto:${support}?subject=Roz%20Pick%20support`)} />
            <SettingsRow icon="globe-outline" tone="success" label={t('about.website')} value={WEBSITE_URL.replace(/^https?:\/\//, '')}
              onPress={() => Linking.openURL(WEBSITE_URL)} last />
          </SettingsSection>

          {/* ─── LEGAL ────────────────────────────────── */}
          <SettingsSection title={t('about.legal')}>
            <SettingsRow icon="document-text-outline" tone="default" label={t('settings.terms')} onPress={() => router.push('/profile/terms')} />
            <SettingsRow icon="shield-checkmark-outline" tone="primary" label={t('settings.privacyPolicy')} onPress={() => router.push('/profile/privacy-policy')} />
            <SettingsRow icon="ribbon-outline" tone="info" label={t('settings.howResults')} onPress={() => router.push('/settings/fair-play' as Href)} />
            <SettingsRow icon="trash-outline" tone="danger" label={t('about.deleteWeb')} hint={t('about.deleteWebHint')} onPress={() => openLegalWeb('delete-account')} last />
          </SettingsSection>

          <Text style={styles.footer}>{t('about.copyright', { year })}</Text>
        </View>
      </ScrollView>
    </AppBackground>
  );
}

function Chip({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.chip}>
      <Ionicons name={icon} size={13} color="#FFFFFF" />
      <Text style={styles.chipText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 18, width: '100%', maxWidth: 560, alignSelf: 'center' },

  hero: {
    alignItems: 'center', borderRadius: 24, paddingVertical: 24, paddingHorizontal: 16, marginTop: 6,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)',
  },
  tagline: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '700', marginTop: 12, textAlign: 'center' },
  subTagline: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, lineHeight: 18, marginTop: 6, textAlign: 'center', paddingHorizontal: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 14 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.24)',
  },
  chipText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },

  card: { backgroundColor: Card.bg, borderRadius: Card.radius, padding: 16, marginTop: 16, ...Card.shadow },
  kicker: { fontSize: 12, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', color: Card.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginTop: 12 },
  tile: { width: '48.5%', backgroundColor: Card.bgSoft, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: Card.border },
  tileIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  tileTitle: { fontSize: 14, fontWeight: '800', color: Card.title },
  tileText: { fontSize: 12.5, lineHeight: 18, color: Card.text, marginTop: 2 },

  footer: { textAlign: 'center', color: 'rgba(255,255,255,0.6)', fontSize: 12, fontWeight: '600', marginTop: 6, marginBottom: 8 },
});
