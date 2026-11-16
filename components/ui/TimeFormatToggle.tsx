// Compact 12h | 24h switch. `tone="light"` for white cards, `"dark"` for coloured/gradient backgrounds.
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useTimeFormat } from '@/utils/timeFormat';

export default function TimeFormatToggle({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const tf = useTimeFormat();
  const dark = tone === 'dark';
  return (
    <Pressable
      onPress={tf.toggle}
      hitSlop={8}
      style={[styles.wrap, dark ? styles.wrapDark : styles.wrapLight]}
      accessibilityRole="button"
      accessibilityLabel={`Time format ${tf.format === '12h' ? '12 hour' : '24 hour'}. Tap to switch.`}
    >
      {(['12h', '24h'] as const).map((k) => {
        const on = tf.format === k;
        return (
          <Text
            key={k}
            style={[
              styles.opt,
              dark ? styles.optDark : styles.optLight,
              on && (dark ? styles.onDark : styles.onLight),
            ]}
          >
            {k}
          </Text>
        );
      })}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', borderRadius: 10, padding: 2 },
  wrapLight: { backgroundColor: '#F7FAFC', borderWidth: 1, borderColor: '#E9ECEF' },
  wrapDark: { backgroundColor: 'rgba(0,0,0,0.18)' },
  opt: { fontSize: 11, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
  optLight: { color: '#8898AA' },
  optDark: { color: 'rgba(255,255,255,0.75)' },
  onLight: { backgroundColor: '#5E72E4', color: '#FFFFFF' },
  onDark: { backgroundColor: '#FFFFFF', color: '#1A8F63' },
});
