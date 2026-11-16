import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { Brand } from '@/constants/brand';

const LOGO = require('@/assets/images/logo.png');

type Props = {
  size?: number;
  /** Glow halo behind the logo. */
  glow?: boolean;
  /** Gentle breathing animation (splash / loading). */
  pulse?: boolean;
  /** Show the "Roz Pick" word mark next to / under the icon. */
  wordmark?: 'none' | 'right' | 'below';
  style?: ViewStyle;
};

export default function AppLogo({ size = 64, glow = true, pulse = false, wordmark = 'none', style }: Props) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!pulse) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, anim]);

  const scale = pulse ? anim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) : 1;
  const haloOpacity = pulse ? anim.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) : 0.8;
  const halo = size * 2.1;

  const icon = (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {glow && (
        <Animated.View pointerEvents="none" style={[styles.halo, { width: halo, height: halo, opacity: haloOpacity }]}>
          <Svg width={halo} height={halo}>
            <Defs>
              <RadialGradient id="logoHalo" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={Brand.primary} stopOpacity={0.45} />
                <Stop offset="0.5" stopColor={Brand.primary} stopOpacity={0.12} />
                <Stop offset="1" stopColor={Brand.primary} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={halo / 2} cy={halo / 2} r={halo / 2} fill="url(#logoHalo)" />
          </Svg>
        </Animated.View>
      )}
      <Animated.Image
        source={LOGO}
        style={{ width: size, height: size, transform: [{ scale }] }}
        resizeMode="contain"
        accessibilityLabel="Roz Pick logo"
      />
    </View>
  );

  if (wordmark === 'none') return <View style={style}>{icon}</View>;

  return (
    <View style={[wordmark === 'right' ? styles.row : styles.column, style]}>
      {icon}
      <View style={wordmark === 'right' ? { marginLeft: size * 0.22 } : { marginTop: size * 0.22, alignItems: 'center' }}>
        <Text style={[styles.word, { fontSize: Math.max(18, size * (wordmark === 'right' ? 0.42 : 0.36)) }]}>
          Roz <Text style={{ color: Brand.primary }}>Pick</Text>
        </Text>
      </View>
    </View>
  );
}

// Static image export for places that only need the bitmap (e.g. headers)
export function LogoImage({ size = 32 }: { size?: number }) {
  return <Image source={LOGO} style={{ width: size, height: size }} resizeMode="contain" />;
}

const styles = StyleSheet.create({
  halo: { position: 'absolute' },
  row: { flexDirection: 'row', alignItems: 'center' },
  column: { alignItems: 'center' },
  word: { color: Brand.text, fontWeight: '800', letterSpacing: 0.5 },
});
