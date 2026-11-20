// Animated event banners for the user dashboard (also used as the live preview in Admin › Events).
// Layers: themed gradient · drifting light blobs · effect particles · diagonal shine sweep · content.
// All animation uses the native driver (transform/opacity only) so it stays smooth.
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { translate as tr, useT } from '@/i18n';
export type DashEvent = {
  id: number | string;
  title: string;
  subtitle?: string;
  image?: string | null;
  theme?: string;
  effect?: string;
  cta_label?: string;
  cta_target?: string;
  start_at: string;
  end_at: string;
};

export const EVENT_THEMES: Record<string, { label: string; colors: [string, string, string]; accent: string }> = {
  aurora: { label: 'Aurora', colors: ['#5E72E4', '#825EE4', '#F5365C'], accent: '#FFD166' },
  sunset: { label: 'Sunset', colors: ['#FF512F', '#F09819', '#FFB75E'], accent: '#FFF3B0' },
  ocean: { label: 'Ocean', colors: ['#0F2027', '#1565C0', '#11CDEF'], accent: '#7CF3FF' },
  emerald: { label: 'Emerald', colors: ['#0B6E4F', '#1AAE6F', '#5BE3A8'], accent: '#FFF6A5' },
  royal: { label: 'Royal', colors: ['#2B1055', '#7597DE', '#C471ED'], accent: '#FFD700' },
  midnight: { label: 'Midnight', colors: ['#0B0F2B', '#232B5E', '#5E3BA8'], accent: '#7CF3FF' },
  gold: { label: 'Gold rush', colors: ['#7A4A00', '#D4A017', '#FFE08A'], accent: '#FFFFFF' },
  candy: { label: 'Candy', colors: ['#F857A6', '#FF5858', '#FFB199'], accent: '#FFFFFF' },
};
export const EVENT_EFFECTS: { key: string; label: string; icon: string }[] = [
  { key: 'sparkles', label: 'Sparkles', icon: 'sparkles' },
  { key: 'bubbles', label: 'Bubbles', icon: 'ellipse-outline' },
  { key: 'confetti', label: 'Confetti', icon: 'color-palette' },
  { key: 'glow', label: 'Glow', icon: 'sunny' },
  { key: 'none', label: 'Calm', icon: 'remove-circle-outline' },
];

const BANNER_H = 176;
const rand = (i: number, salt = 1) => {
  const x = Math.sin(i * 12.9898 * salt + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** "Ends in 2d 4h" / "Starts in 35m" / "Ended" — ticks every second in the last hour. */
function useCountdown(startIso: string, endIso: string) {
  const [now, setNow] = useState(Date.now());
  const end = new Date(endIso).getTime();
  const start = new Date(startIso).getTime();
  const left = (now < start ? start : end) - now;
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), left < 3600_000 ? 1000 : 30_000);
    return () => clearInterval(t);
  }, [left < 3600_000]); // eslint-disable-line react-hooks/exhaustive-deps
  if (now >= end) return { label: tr('event.ended'), urgent: false, upcoming: false };
  const s = Math.max(0, Math.floor(left / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const txt = d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m ${String(sec).padStart(2, '0')}s`;
  return { label: now < start ? tr('event.startsIn', { time: txt }) : tr('event.endsIn', { time: txt }), urgent: now >= start && s < 3 * 3600, upcoming: now < start };
}

function useLoop(duration: number, delay = 0, easing = Easing.inOut(Easing.sin)) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration, easing, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration, easing, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [v, duration, delay, easing]);
  return v;
}

function useOneWay(duration: number, delay = 0) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(v, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    anim.start();
    return () => anim.stop();
  }, [v, duration, delay]);
  return v;
}

// ── background pieces ──────────────────────────────────────
function Blob({ size, color, x, y, drift, duration, delay }: { size: number; color: string; x: number; y: number; drift: number; duration: number; delay: number }) {
  const t = useLoop(duration, delay);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: size / 2, backgroundColor: color,
        transform: [
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-drift, drift] }) },
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [drift * 0.6, -drift * 0.6] }) },
          { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.15] }) },
        ],
      }}
    />
  );
}

function Shine({ width }: { width: number }) {
  const t = useOneWay(2200, 2600);
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-width, width * 1.4] }) }, { skewX: '-20deg' }] }]}
    >
      <LinearGradient colors={['transparent', 'rgba(255,255,255,0.28)', 'transparent']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ width: 90, height: '100%' }} />
    </Animated.View>
  );
}

function Sparkle({ i, width, accent }: { i: number; width: number; accent: string }) {
  const t = useLoop(900 + rand(i, 3) * 900, rand(i, 5) * 1800);
  const size = 6 + rand(i, 7) * 9;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', left: rand(i, 2) * (width - 20), top: rand(i, 4) * (BANNER_H - 20),
        opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.1, 1] }),
        transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.2] }) }, { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) }],
      }}
    >
      <Ionicons name="sparkles" size={size} color={i % 3 ? '#FFFFFF' : accent} />
    </Animated.View>
  );
}

function Bubble({ i, width }: { i: number; width: number }) {
  const t = useOneWay(4200 + rand(i, 3) * 3000, rand(i, 9) * 4000);
  const size = 8 + rand(i, 6) * 22;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', left: rand(i, 2) * (width - size), top: BANNER_H, width: size, height: size, borderRadius: size / 2,
        borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.55)', backgroundColor: 'rgba(255,255,255,0.12)',
        opacity: t.interpolate({ inputRange: [0, 0.15, 0.85, 1], outputRange: [0, 1, 0.8, 0] }),
        transform: [
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -(BANNER_H + size + 10)] }) },
          { translateX: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, (rand(i, 8) - 0.5) * 30, 0] }) },
        ],
      }}
    />
  );
}

const CONFETTI = ['#FFD166', '#FFFFFF', '#2DCE89', '#11CDEF', '#F5365C', '#C471ED'];
function Confetti({ i, width }: { i: number; width: number }) {
  const t = useOneWay(3000 + rand(i, 3) * 2500, rand(i, 9) * 3500);
  const w = 5 + rand(i, 4) * 5;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', left: rand(i, 2) * width, top: -14, width: w, height: w * 1.8, borderRadius: 2, backgroundColor: CONFETTI[i % CONFETTI.length],
        opacity: t.interpolate({ inputRange: [0, 0.1, 0.9, 1], outputRange: [0, 1, 1, 0] }),
        transform: [
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, BANNER_H + 28] }) },
          { translateX: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, (rand(i, 8) - 0.5) * 50, (rand(i, 6) - 0.5) * 30] }) },
          { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${rand(i, 5) > 0.5 ? '' : '-'}${360 + Math.round(rand(i, 7) * 360)}deg`] }) },
        ],
      }}
    />
  );
}

function Effects({ effect, width, accent }: { effect?: string; width: number; accent: string }) {
  if (!width || effect === 'none' || effect === 'glow') return null;
  const n = effect === 'confetti' ? 18 : effect === 'bubbles' ? 10 : 12;
  return (
    <>
      {Array.from({ length: n }).map((_, i) =>
        effect === 'bubbles' ? <Bubble key={i} i={i + 1} width={width} />
          : effect === 'confetti' ? <Confetti key={i} i={i + 1} width={width} />
            : <Sparkle key={i} i={i + 1} width={width} accent={accent} />
      )}
    </>
  );
}

function Logo({ uri, accent, effect }: { uri?: string | null; accent: string; effect?: string }) {
  const float = useLoop(1800);
  const pulse = useLoop(1400);
  const glow = effect === 'glow';
  return (
    <Animated.View style={{ transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [4, -6] }) }] }}>
      <Animated.View
        pointerEvents="none"
        style={[s.halo, { borderColor: accent, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: glow ? [0.35, 0.9] : [0.15, 0.5] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, glow ? 1.25 : 1.1] }) }] }]}
      />
      {glow ? (
        <Animated.View pointerEvents="none" style={[s.halo, { backgroundColor: accent, borderWidth: 0, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.3] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1.05, 1.45] }) }] }]} />
      ) : null}
      <View style={s.logoBox}>
        {uri ? <Image source={{ uri }} style={s.logo} resizeMode="contain" /> : <Ionicons name="gift" size={44} color="#FFFFFF" />}
      </View>
    </Animated.View>
  );
}

function LiveDot({ color }: { color: string }) {
  const t = useLoop(700);
  return <Animated.View style={[s.liveDot, { backgroundColor: color, opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }), transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.2] }) }] }]} />;
}

// ── one banner ─────────────────────────────────────────────
export function EventBanner({ event, onPress, width: fixedWidth }: { event: DashEvent; onPress?: (e: DashEvent) => void; width?: number }) {
  const { t } = useT();
  const theme = EVENT_THEMES[event.theme || ''] || EVENT_THEMES.aurora;
  const [w, setW] = useState(fixedWidth || 0);
  const cd = useCountdown(event.start_at, event.end_at);
  const press = useRef(new Animated.Value(1)).current;
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(enter, { toValue: 1, friction: 7, tension: 50, useNativeDriver: true }).start();
  }, [enter]);
  const width = fixedWidth || w;
  const tappable = !!onPress && !!event.cta_target;

  return (
    <Animated.View style={{ opacity: enter, transform: [{ scale: Animated.multiply(press, enter.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] })) }] }}>
      <Pressable
        disabled={!tappable}
        onPress={() => onPress?.(event)}
        onPressIn={() => Animated.spring(press, { toValue: 0.97, useNativeDriver: true }).start()}
        onPressOut={() => Animated.spring(press, { toValue: 1, friction: 4, useNativeDriver: true }).start()}
        onLayout={fixedWidth ? undefined : (e) => setW(e.nativeEvent.layout.width)}
        style={[s.card, { shadowColor: theme.colors[1] }]}
        accessibilityRole={tappable ? 'button' : undefined}
        accessibilityLabel={`${event.title}. ${event.subtitle || ''} ${cd.label}`}
      >
        <LinearGradient colors={theme.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        {width ? (
          <>
            <Blob size={170} color="rgba(255,255,255,0.14)" x={width * 0.55} y={-70} drift={18} duration={4200} delay={0} />
            <Blob size={120} color="rgba(0,0,0,0.14)" x={-40} y={BANNER_H - 70} drift={14} duration={5200} delay={600} />
            <Blob size={70} color={theme.accent + '33'} x={width * 0.35} y={BANNER_H * 0.45} drift={22} duration={3600} delay={300} />
            <Effects effect={event.effect} width={width} accent={theme.accent} />
            <Shine width={width} />
          </>
        ) : null}

        <View style={s.content}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <View style={[s.pill, cd.urgent && { backgroundColor: 'rgba(245,54,92,0.9)' }]}>
              {cd.upcoming ? <Feather name="clock" size={10} color="#FFFFFF" /> : <LiveDot color={cd.urgent ? '#FFFFFF' : '#2DCE89'} />}
              <Text style={s.pillText}>{cd.upcoming ? t('event.comingSoon') : t('event.live')} · {cd.label}</Text>
            </View>
            <Text style={s.title} numberOfLines={2}>{event.title || 'Event title'}</Text>
            {event.subtitle ? <Text style={s.subtitle} numberOfLines={2}>{event.subtitle}</Text> : null}
            {event.cta_target ? (
              <View style={s.cta}>
                <Text style={[s.ctaText, { color: theme.colors[1] }]} numberOfLines={1}>{event.cta_label || t('event.open')}</Text>
                <View style={[s.ctaArrow, { backgroundColor: theme.colors[1] }]}><Feather name="arrow-right" size={12} color="#FFFFFF" /></View>
              </View>
            ) : null}
          </View>
          <Logo uri={event.image} accent={theme.accent} effect={event.effect} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

// ── carousel (several live events) ─────────────────────────
export default function EventCarousel({ events, onOpen }: { events: DashEvent[]; onOpen?: (e: DashEvent) => void }) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const ref = useRef<ScrollView>(null);
  const touching = useRef(false);
  const list = useMemo(() => events.filter((e) => new Date(e.end_at).getTime() > Date.now()), [events]);

  useEffect(() => {
    if (list.length < 2 || !width) return;
    const t = setInterval(() => {
      if (touching.current) return;
      setIndex((i) => {
        const next = (i + 1) % list.length;
        ref.current?.scrollTo({ x: next * width, animated: true });
        return next;
      });
    }, 6000);
    return () => clearInterval(t);
  }, [list.length, width]);

  if (!list.length) return null;
  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width) setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
    touching.current = false;
  };

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ marginBottom: 16 }}>
      {width ? (
        <ScrollView
          ref={ref}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScrollBeginDrag={() => { touching.current = true; }}
          onMomentumScrollEnd={onEnd}
          scrollEnabled={list.length > 1}
        >
          {list.map((e) => (
            <View key={e.id} style={{ width }}>
              <EventBanner event={e} onPress={onOpen} width={width} />
            </View>
          ))}
        </ScrollView>
      ) : <View style={{ height: BANNER_H }} />}
      {list.length > 1 ? (
        <View style={s.dots}>
          {list.map((e, i) => <View key={e.id} style={[s.dot, i === index && s.dotOn]} />)}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    height: BANNER_H, borderRadius: 24, overflow: 'hidden', backgroundColor: '#5E72E4',
    shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8,
  },
  content: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 16 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.25)' },
  pillText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  title: { color: '#FFFFFF', fontSize: 21, fontWeight: '900', marginTop: 8, textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 2 } },
  subtitle: { color: 'rgba(255,255,255,0.9)', fontSize: 12.5, fontWeight: '600', marginTop: 3, lineHeight: 17 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', marginTop: 10, paddingLeft: 13, paddingRight: 4, paddingVertical: 4, borderRadius: 16, backgroundColor: '#FFFFFF' },
  ctaText: { fontSize: 12.5, fontWeight: '900', maxWidth: 130 },
  ctaArrow: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', left: -8, top: -8, width: 112, height: 112, borderRadius: 56, borderWidth: 2 },
  logoBox: {
    width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.45)',
  },
  logo: { width: 84, height: 84 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(23,43,77,0.2)' },
  dotOn: { width: 18, backgroundColor: '#5E72E4' },
});
