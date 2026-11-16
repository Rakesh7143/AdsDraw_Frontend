import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View, ViewProps } from 'react-native';

import { Brand } from '@/constants/brand';

/**
 * Argon-style animated background:
 *  - navy → indigo → purple gradient (Argon "bg-gradient-default/primary")
 *  - large translucent floating circles (Argon hero "shape" spans), each slowly
 *    rising/falling and breathing on its own timing
 *  - a slowly shifting colour wash so the gradient feels alive
 */

type Shape = { size: number; x: number; y: number; opacity: number; float: number; duration: number; delay: number };

function FloatingShape({ size, x, y, opacity, float, duration, delay }: Shape) {
  const t = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [t, duration, delay]);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: `rgba(255,255,255,${opacity})`,
        transform: [
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -float] }) },
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, float * 0.25] }) },
          { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
        ],
      }}
    />
  );
}

type Props = ViewProps & {
  /** "hero" = brighter indigo/purple (auth, splash); "default" = deeper navy for content screens. */
  variant?: 'default' | 'hero';
};

export default function AppBackground({ variant = 'default', style, children, ...rest }: Props) {
  const { width, height } = useWindowDimensions();
  const hero = variant === 'hero';
  const wash = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(wash, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(wash, { toValue: 0, duration: 9000, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [wash]);

  // Argon hero shapes: a mix of large, medium and small circles at fixed spots.
  const shapes = useMemo<Shape[]>(() => {
    const W = width, H = height;
    return [
      { size: W * 0.62, x: -W * 0.22, y: -W * 0.18, opacity: 0.07, float: 26, duration: 7000, delay: 0 },
      { size: W * 0.34, x: W * 0.72, y: H * 0.08, opacity: 0.1, float: 30, duration: 6200, delay: 600 },
      { size: W * 0.16, x: W * 0.12, y: H * 0.3, opacity: 0.12, float: 22, duration: 5200, delay: 300 },
      { size: W * 0.44, x: W * 0.62, y: H * 0.42, opacity: 0.06, float: 34, duration: 8200, delay: 900 },
      { size: W * 0.1, x: W * 0.46, y: H * 0.22, opacity: 0.16, float: 18, duration: 4600, delay: 1200 },
      { size: W * 0.24, x: -W * 0.06, y: H * 0.62, opacity: 0.09, float: 28, duration: 6800, delay: 400 },
      { size: W * 0.13, x: W * 0.78, y: H * 0.74, opacity: 0.12, float: 20, duration: 5600, delay: 1500 },
      { size: W * 0.55, x: W * 0.18, y: H * 0.84, opacity: 0.05, float: 30, duration: 9000, delay: 800 },
    ];
  }, [width, height]);

  const baseColors = hero
    ? (['#5E72E4', '#6A63E2', '#825EE4'] as const)
    : (['#172B4D', '#2B3F8A', '#5E72E4'] as const);

  return (
    <View style={[styles.root, style]} {...rest}>
      <LinearGradient colors={baseColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />

      {/* slowly breathing secondary wash (purple ↔ cyan) */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: wash.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.45] }) }]} pointerEvents="none">
        <LinearGradient
          colors={hero ? ['rgba(17,205,239,0)', 'rgba(17,205,239,0.35)'] : ['rgba(130,94,228,0)', 'rgba(130,94,228,0.55)']}
          start={{ x: 0, y: 0.2 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {shapes.map((s, i) => (
          <FloatingShape key={i} {...s} />
        ))}
      </View>

      {/* top-left light + bottom shade keep text readable */}
      <LinearGradient
        colors={['rgba(255,255,255,0.10)', 'rgba(255,255,255,0)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.6, y: 0.5 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <LinearGradient
        colors={['rgba(15,30,61,0)', 'rgba(15,30,61,0.45)']}
        start={{ x: 0.5, y: 0.5 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Brand.bg },
});
