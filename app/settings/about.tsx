// app/settings/about.tsx — app & company details (from admin settings)
import React, { useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppLogo from '@/components/ui/AppLogo';
import AppBackground from '@/components/ui/AppBackground';
import { TAB_BAR_SPACE } from '@/components/UserTabBar';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { SettingsRow, SettingsSection } from '@/components/ui/SettingsList';
import { WEBSITE_URL } from '@/constants/config';
import { AppConfig, displayVersion, getAppConfig } from '@/utils/appConfig';

export default function AboutScreen() {
  const insets = useSafeAreaInsets();
  const [cfg, setCfg] = useState<AppConfig | null>(null);

  useEffect(() => {
    getAppConfig(true).then(setCfg);
  }, []);

  const c = cfg?.company;
  return (
    <AppBackground>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_SPACE }}>
        <ScreenHeader title="About" />
        <View style={styles.body}>
          <View style={styles.brand}>
            <AppLogo size={80} wordmark="below" />
            <Text style={styles.version}>Version {displayVersion(cfg)}</Text>
            <Text style={styles.made}>Made in India 🇮🇳</Text>
          </View>

          <SettingsSection title="Company">
            <SettingsRow icon="business-outline" label="Registered name" value={c?.name || 'Not provided'} />
            <SettingsRow icon="location-outline" tone="info" label="Address" hint={c?.address || 'Not provided'} />
            <SettingsRow icon="receipt-outline" tone="warning" label="GSTIN" value={c?.gstin || '—'} last />
          </SettingsSection>

          <SettingsSection title="Contact">
            <SettingsRow icon="mail-outline" tone="primary" label="Support" value={cfg?.support.email} hint={cfg?.support.hours}
              onPress={() => cfg && Linking.openURL(`mailto:${cfg.support.email}`)} />
            <SettingsRow icon="globe-outline" tone="success" label="Website" value={WEBSITE_URL.replace(/^https?:\/\//, '')} onPress={() => Linking.openURL(WEBSITE_URL)} last />
          </SettingsSection>
        </View>
      </ScrollView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 18, width: '100%', maxWidth: 560, alignSelf: 'center' },
  brand: { alignItems: 'center', marginTop: 10 },
  version: { color: 'rgba(255,255,255,0.85)', fontWeight: '700', marginTop: 10 },
  made: { color: 'rgba(255,255,255,0.7)', fontSize: 12.5, marginTop: 2 },
});
