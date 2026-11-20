import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { goBack } from '@/utils/navigation';

import { useT } from '@/i18n';
type Props = {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onBack?: () => void;
};

/** Transparent header that sits on the Argon gradient: white back chip, title, optional right action. */
export default function ScreenHeader({ title, subtitle, right, onBack }: Props) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.row, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={onBack ?? (() => goBack())} style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]} hitSlop={8} accessibilityLabel={t('a11y.goBack')}>
        <Feather name="arrow-left" size={20} color="#FFFFFF" />
      </Pressable>
      <View style={styles.titles}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

export function HeaderChip({ icon, onPress, label }: { icon: React.ReactNode; onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]} hitSlop={8} accessibilityLabel={label}>
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingBottom: 12, gap: 12 },
  chip: {
    width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)',
  },
  titles: { flex: 1 },
  title: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', letterSpacing: -0.2 },
  subtitle: { color: 'rgba(255,255,255,0.78)', fontSize: 13, marginTop: 1 },
  right: { minWidth: 42, alignItems: 'flex-end' },
});
