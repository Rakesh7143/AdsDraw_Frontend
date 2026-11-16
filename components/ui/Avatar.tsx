import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';

import { Brand, BrandGradients } from '@/constants/brand';

type Props = {
  uri?: string | null;
  name?: string;
  size?: number;
  ring?: boolean;
  loading?: boolean;
};

function initialsOf(name?: string) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'U';
  return ((parts[0][0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** Round profile picture with a brand gradient ring; falls back to initials. */
export default function Avatar({ uri, name, size = 96, ring = true, loading = false }: Props) {
  const ringWidth = ring ? Math.max(2, size * 0.035) : 0;
  const gap = ring ? Math.max(2, size * 0.035) : 0;
  const inner = size - (ringWidth + gap) * 2;

  const content = (
    <View style={[styles.inner, { width: inner, height: inner, borderRadius: inner / 2 }]}>
      {uri ? (
        <Image source={{ uri }} style={{ width: inner, height: inner, borderRadius: inner / 2 }} />
      ) : (
        <LinearGradient
          colors={['#5E72E4', '#825EE4']}
          style={[StyleSheet.absoluteFill, styles.center, { borderRadius: inner / 2 }]}
        >
          <Text style={[styles.initials, { fontSize: inner * 0.38 }]}>{initialsOf(name)}</Text>
        </LinearGradient>
      )}
      {loading && (
        <View style={[StyleSheet.absoluteFill, styles.center, styles.loading, { borderRadius: inner / 2 }]}>
          <ActivityIndicator color={Brand.primary} />
        </View>
      )}
    </View>
  );

  if (!ring) return content;

  return (
    <LinearGradient
      colors={BrandGradients.primary}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.center, styles.ringShadow, { width: size, height: size, borderRadius: size / 2 }]}
    >
      <View style={[styles.center, { width: size - ringWidth * 2, height: size - ringWidth * 2, borderRadius: size / 2, backgroundColor: '#FFFFFF' }]}>
        {content}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  inner: { overflow: 'hidden', backgroundColor: Brand.bgElevated },
  initials: { color: '#FFFFFF', fontWeight: '800' },
  loading: { backgroundColor: 'rgba(23,43,77,0.55)' },
  ringShadow: {
    shadowColor: Brand.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 12,
  },
});
