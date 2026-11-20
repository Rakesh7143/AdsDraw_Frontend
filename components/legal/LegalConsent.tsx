// components/legal/LegalConsent.tsx — "By continuing you agree…" line for sign-up / sign-in.
// Shown under every button that can create an account (email sign-up and Continue with Google).
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { Brand, Card } from '@/constants/brand';

export default function LegalConsent({ action = 'continuing' }: { action?: string }) {
  return (
    <Text style={styles.text} accessibilityRole="text">
      By {action}, you confirm you are 18 or older and agree to our{' '}
      <Text style={styles.link} onPress={() => router.push('/profile/terms')} accessibilityRole="link">Terms & Conditions</Text>
      {' '}and{' '}
      <Text style={styles.link} onPress={() => router.push('/profile/privacy-policy')} accessibilityRole="link">Privacy Policy</Text>.
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 12.5, lineHeight: 19, color: Card.muted, textAlign: 'center', marginTop: 14, paddingHorizontal: 6 },
  link: { color: Brand.indigo, fontWeight: '700' },
});
