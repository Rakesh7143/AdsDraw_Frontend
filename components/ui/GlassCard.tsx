import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Platform, StyleSheet, View, ViewProps } from 'react-native';

import { Brand, Card } from '@/constants/brand';

type Props = ViewProps & {
  /** white = Argon card (default) · glass = frosted, for content that must stay on the gradient */
  tone?: 'white' | 'glass';
  /** coloured top accent line (Argon card-stats style) */
  accent?: string;
  highlight?: boolean;
  padded?: boolean;
};

/** Argon card: white, soft lifted shadow, rounded. Optional coloured top accent. */
export default function GlassCard({ tone = 'white', accent, highlight = false, padded = true, style, children, ...rest }: Props) {
  if (tone === 'glass') {
    return (
      <View style={[styles.glass, highlight && { borderColor: Brand.borderStrong }, padded && styles.padded, style]} {...rest}>
        <BlurView intensity={Platform.OS === 'ios' ? 40 : 30} tint="dark" experimentalBlurMethod="dimezisBlurView" style={StyleSheet.absoluteFill} pointerEvents="none" />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.07)' }]} pointerEvents="none" />
        {children}
      </View>
    );
  }

  return (
    <View style={[styles.shadowWrap, style]} {...rest}>
      <View style={[styles.white, highlight && { borderColor: 'rgba(94,114,228,0.35)' }, padded && styles.padded]}>
        {accent ? (
          <LinearGradient colors={[accent, accent + '00']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.accent} />
        ) : null}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadowWrap: { borderRadius: Card.radius, backgroundColor: Card.bg, ...Card.shadow },
  white: {
    backgroundColor: Card.bg,
    borderRadius: Card.radius,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    overflow: 'hidden',
  },
  accent: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  glass: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', borderRadius: Card.radius, overflow: 'hidden' },
  padded: { padding: 18 },
});
