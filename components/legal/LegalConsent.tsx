// components/legal/LegalConsent.tsx — "By continuing you agree…" line for sign-up / sign-in.
// Shown under every button that can create an account (email sign-up and Continue with Google).
// The sentence is translated as a whole; {terms} and {privacy} mark where the two links go, so
// each language can put them in its natural word order.
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { Brand, Card } from '@/constants/brand';
import { useT } from '@/i18n';

export default function LegalConsent() {
  const { t } = useT();
  const parts = t('legal.consent').split(/(\{terms\}|\{privacy\})/);
  return (
    <Text style={styles.text} accessibilityRole="text">
      {parts.map((p, i) =>
        p === '{terms}' ? (
          <Text key={i} style={styles.link} onPress={() => router.push('/profile/terms')} accessibilityRole="link">{t('settings.terms')}</Text>
        ) : p === '{privacy}' ? (
          <Text key={i} style={styles.link} onPress={() => router.push('/profile/privacy-policy')} accessibilityRole="link">{t('settings.privacyPolicy')}</Text>
        ) : (
          p
        ),
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 12.5, lineHeight: 19, color: Card.muted, textAlign: 'center', marginTop: 14, paddingHorizontal: 6 },
  link: { color: Brand.indigo, fontWeight: '700' },
});
