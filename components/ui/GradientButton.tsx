import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { Brand, BrandGradients } from '@/constants/brand';

type Variant = 'primary' | 'argon' | 'white' | 'ghost' | 'danger';

type Props = {
  title: string;
  onPress?: () => void;
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  /** primary = success green · argon = indigo→purple · white = Argon "neutral" · ghost · danger */
  variant?: Variant;
  /** smaller, sentence-case label — for half-width / inline buttons */
  compact?: boolean;
  style?: ViewStyle;
};

const TEXT: Record<Variant, string> = {
  primary: '#FFFFFF',
  argon: '#FFFFFF',
  white: Brand.indigo,
  ghost: '#FFFFFF',
  danger: Brand.danger,
};

/** Argon-style button: 10px radius, uppercase spaced label, soft lift shadow. */
export default function GradientButton({ title, onPress, icon, loading, disabled, variant = 'primary', compact = false, style }: Props) {
  const inactive = disabled || loading;

  const label = (
    <View style={styles.content}>
      {loading ? (
        <ActivityIndicator color={TEXT[variant]} />
      ) : (
        <>
          {icon}
          <Text style={[styles.text, compact && styles.textCompact, { color: TEXT[variant] }]} numberOfLines={1}>{title}</Text>
        </>
      )}
    </View>
  );

  const gradient = variant === 'primary' ? BrandGradients.primary : variant === 'argon' ? BrandGradients.argon : null;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        (variant === 'primary' || variant === 'argon' || variant === 'white') && styles.lift,
        variant === 'primary' && { shadowColor: Brand.primary },
        variant === 'argon' && { shadowColor: Brand.indigo },
        variant === 'white' && styles.white,
        variant === 'ghost' && styles.ghost,
        variant === 'danger' && styles.danger,
        { opacity: inactive ? 0.6 : 1, transform: [{ translateY: pressed ? 1 : 0 }, { scale: pressed ? 0.985 : 1 }] },
        style,
      ]}
    >
      {gradient ? (
        <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.fill, compact && styles.fillCompact]}>
          {label}
        </LinearGradient>
      ) : (
        <View style={[styles.fill, compact && styles.fillCompact]}>{label}</View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: 10 },
  fill: { borderRadius: 10, paddingVertical: 15, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fillCompact: { paddingVertical: 11, paddingHorizontal: 14 },
  content: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  text: { fontSize: 14, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' },
  textCompact: { fontSize: 14, letterSpacing: 0.2, textTransform: 'none' },
  lift: {
    shadowColor: '#32325D',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  white: { backgroundColor: '#FFFFFF' },
  ghost: { backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
  danger: { backgroundColor: Brand.dangerSoft, borderWidth: 1, borderColor: 'rgba(245,54,92,0.4)' },
});
