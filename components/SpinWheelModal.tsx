// components/SpinWheelModal.tsx — premium daily spin (casino-style wheel, Roz Pick branding)
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  Path,
  RadialGradient,
  Stop,
  LinearGradient as SvgLinearGradient,
  Text as SvgText,
  TSpan,
} from 'react-native-svg';

import { Brand } from '@/constants/brand';
import ApiService from '../utils/api';
import { useAutoAdBlock } from '@/utils/autoInterstitial';

import { translate as tr, useT } from '@/i18n';
const LOGO = require('@/assets/images/logo.png');

const SEGMENT_COUNT = 6;
const SEG_ANGLE = 360 / SEGMENT_COUNT;
const BULBS = 18;

type Reward = 'none' | 'one_chance' | 'two_chances' | 'fifty_rupees';

// Order matters: the backend reward is mapped to one of these slices.
const SEGMENTS: { icon: string; lines: [string, string]; reward: Reward; fill: [string, string]; text: string }[] = [
  { icon: '😅', lines: ['Better', 'Luck'], reward: 'none', fill: ['#3B4A88', '#1E2A55'], text: '#E3E8FF' },
  { icon: '🎟️', lines: ['1 Extra', 'Pick'], reward: 'one_chance', fill: ['#5BE3A8', '#24B47E'], text: '#FFFFFF' },
  { icon: '😅', lines: ['Better', 'Luck'], reward: 'none', fill: ['#4A5AA0', '#26346B'], text: '#E3E8FF' },
  { icon: '🎟️', lines: ['2 Extra', 'Picks'], reward: 'two_chances', fill: ['#B79CFF', '#7C3AED'], text: '#FFFFFF' },
  { icon: '🎟️', lines: ['1 Extra', 'Pick'], reward: 'one_chance', fill: ['#5BE3A8', '#24B47E'], text: '#FFFFFF' },
  { icon: '💰', lines: ['₹50', 'Cash'], reward: 'fifty_rupees', fill: ['#FFE08A', '#F5A524'], text: '#3B2600' },
];

const RESULT_STYLE: Record<Reward, { emoji: string; title: string; colors: [string, string] }> = {
  none: { emoji: '😅', title: 'So close!', colors: ['#4A5AA0', '#26346B'] },
  one_chance: { emoji: '🎟️', title: '+1 Extra Pick!', colors: ['#5BE3A8', '#24B47E'] },
  two_chances: { emoji: '🎉', title: '+2 Extra Picks!', colors: ['#B79CFF', '#7C3AED'] },
  fifty_rupees: { emoji: '💰', title: '₹50 Won!', colors: ['#FFE08A', '#F5A524'] },
};

function arcPath(r: number, cx: number, cy: number, start: number, end: number) {
  const s = (start * Math.PI) / 180;
  const e = (end * Math.PI) / 180;
  const x1 = cx + r * Math.cos(s);
  const y1 = cy + r * Math.sin(s);
  const x2 = cx + r * Math.cos(e);
  const y2 = cy + r * Math.sin(e);
  return `M ${cx},${cy} L ${x1},${y1} A ${r},${r} 0 0 1 ${x2},${y2} Z`;
}

// ─── Confetti (positions fixed per burst, brand colours, full-screen fall) ───
function Confetti({ active, width, height }: { active: boolean; width: number; height: number }) {
  const pieces = useMemo(
    () =>
      active
        ? Array.from({ length: 60 }).map(() => ({
            anim: new Animated.Value(0),
            x: Math.random() * width,
            drift: (Math.random() - 0.5) * 120,
            size: 6 + Math.random() * 9,
            color: ['#2DCE89', '#FFD86B', '#A78BFA', '#FF7EB3', '#4FACFE', '#FFFFFF'][Math.floor(Math.random() * 6)],
            round: Math.random() > 0.5,
            delay: Math.random() * 500,
            duration: 1800 + Math.random() * 1400,
          }))
        : [],
    [active, width]
  );

  useEffect(() => {
    pieces.forEach((p) =>
      Animated.timing(p.anim, {
        toValue: 1,
        duration: p.duration,
        delay: p.delay,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start()
    );
  }, [pieces]);

  if (!active) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            top: -20,
            left: p.x,
            width: p.size,
            height: p.round ? p.size : p.size * 0.45,
            borderRadius: p.round ? p.size / 2 : 2,
            backgroundColor: p.color,
            opacity: p.anim.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateY: p.anim.interpolate({ inputRange: [0, 1], outputRange: [0, height + 40] }) },
              { translateX: p.anim.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
              { rotate: p.anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${540 + i * 7}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

// ─── Blinking rim bulbs (two alternating groups) ───
function Bulbs({ size, ring, fast }: { size: number; ring: number; fast: boolean }) {
  const blink = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const d = fast ? 160 : 650;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(blink, { toValue: 1, duration: d, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 0, duration: d, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [fast, blink]);

  const r = size / 2 - ring / 2;
  const items = Array.from({ length: BULBS }).map((_, i) => {
    const a = ((i * 360) / BULBS - 90) * (Math.PI / 180);
    return { x: size / 2 + r * Math.cos(a), y: size / 2 + r * Math.sin(a), even: i % 2 === 0 };
  });
  const on = blink;
  const off = blink.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const bulb = 9;

  return (
    <View style={[StyleSheet.absoluteFill, { width: size, height: size }]} pointerEvents="none">
      {items.map((b, i) => (
        <Animated.View
          key={i}
          style={[
            styles.bulb,
            {
              left: b.x - bulb / 2,
              top: b.y - bulb / 2,
              width: bulb,
              height: bulb,
              borderRadius: bulb / 2,
              opacity: (b.even ? on : off).interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
            },
          ]}
        />
      ))}
    </View>
  );
}

export default function SpinWheelModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useT();
  const { width, height } = useWindowDimensions();
  const WHEEL = Math.min(width * 0.78, 320);
  const RING = Math.round(WHEEL * 0.075); // gold rim thickness
  const FACE = WHEEL - RING * 2; // coloured face diameter
  const R = FACE / 2;

  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [reward, setReward] = useState<Reward | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  // the wheel is a game: no auto ad while it is open (it waits until the modal closes)
  useAutoAdBlock('spin-wheel', visible);

  const rotation = useRef(new Animated.Value(0)).current;
  const modalScale = useRef(new Animated.Value(0.85)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const tick = useRef(new Animated.Value(0)).current;
  const resultPop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      modalScale.setValue(0.85);
      return;
    }
    Animated.spring(modalScale, { toValue: 1, friction: 7, tension: 50, useNativeDriver: true }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [visible, modalScale, glow]);

  // pointer "ticks" against the pegs while the wheel turns
  useEffect(() => {
    if (!spinning) {
      tick.stopAnimation();
      Animated.spring(tick, { toValue: 0, useNativeDriver: true }).start();
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(tick, { toValue: 1, duration: 70, useNativeDriver: true }),
        Animated.timing(tick, { toValue: 0, duration: 90, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [spinning, tick]);

  const spin = async () => {
    setSpinning(true);
    setResult(null);
    setReward(null);
    setErrorMessage(null);
    setShowConfetti(false);
    resultPop.setValue(0);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    try {
      const res = await ApiService.post(`/api/spin/`, {});
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || tr('spin.wrong'));
        setSpinning(false);
        return;
      }

      const won: Reward = data.reward;
      const matching = SEGMENTS.map((s, i) => (s.reward === won ? i : -1)).filter((i) => i >= 0);
      const targetIndex = matching[Math.floor(Math.random() * matching.length)] ?? 0;

      // Slice i spans [i*60°, (i+1)*60°] measured clockwise from 3 o'clock.
      // The pointer sits at 12 o'clock (270°), so rotate by 270° − slice centre.
      const segmentMid = (targetIndex + 0.5) * SEG_ANGLE;
      const jitter = (Math.random() - 0.5) * SEG_ANGLE * 0.5; // land inside the slice, not dead centre
      const targetDeg = 270 - segmentMid + jitter;
      const fullSpins = 8 + Math.floor(Math.random() * 4);
      const finalAngle = fullSpins * 360 + targetDeg;

      rotation.setValue(0);
      Animated.timing(rotation, {
        toValue: finalAngle,
        duration: 5200,
        easing: Easing.bezier(0.12, 0.8, 0.12, 1), // fast start, long suspenseful slow-down
        useNativeDriver: true,
      }).start(() => {
        setResult(data.message);
        setReward(won);
        setSpinning(false);
        Animated.spring(resultPop, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true }).start();
        if (won !== 'none') {
          setShowConfetti(true);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        } else {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        }
      });
    } catch (err: any) {
      setErrorMessage(err?.message === 'SESSION_EXPIRED' ? tr('spin.expired') : tr('spin.network'));
      setSpinning(false);
    }
  };

  const handleClose = () => {
    if (spinning) return;
    setResult(null);
    setReward(null);
    setErrorMessage(null);
    setShowConfetti(false);
    onClose();
  };

  const rotate = rotation.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] });
  const pointerRotate = tick.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-14deg'] });
  const haloScale = glow.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.06] });
  const haloOpacity = glow.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.95] });
  const resultStyle = reward ? RESULT_STYLE[reward] : null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <Animated.View style={[styles.card, { transform: [{ scale: modalScale }] }]}>
          <LinearGradient colors={['#3A4FB8', '#25357A', '#172B4D']} style={StyleSheet.absoluteFill} />
          <LinearGradient
            colors={['rgba(255,216,107,0.18)', 'rgba(255,216,107,0)']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 0.4 }}
            style={StyleSheet.absoluteFill}
          />

          {!spinning && (
            <Pressable onPress={handleClose} style={styles.closeX} hitSlop={10} accessibilityLabel={t('common.close')}>
              <Feather name="x" size={18} color={Brand.textSecondary} />
            </Pressable>
          )}

          {/* Header */}
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{t('spin.daily')}</Text>
          </View>
          <Text style={styles.title}>
            {t('spin.titleA')}<Text style={{ color: '#FFD86B' }}>{t('spin.titleB')}</Text>
          </Text>
          <Text style={styles.subtitle}>{t('spin.sub')}</Text>

          {/* Wheel */}
          <View style={{ width: WHEEL, height: WHEEL + 18, alignItems: 'center', justifyContent: 'flex-end', marginTop: 8 }}>
            {/* breathing halo */}
            <Animated.View
              pointerEvents="none"
              style={[styles.halo, { width: WHEEL * 1.35, height: WHEEL * 1.35, bottom: -WHEEL * 0.175, opacity: haloOpacity, transform: [{ scale: haloScale }] }]}
            >
              <Svg width={WHEEL * 1.35} height={WHEEL * 1.35}>
                <Defs>
                  <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
                    <Stop offset="0.45" stopColor="#FFD86B" stopOpacity={0.35} />
                    <Stop offset="0.7" stopColor="#2DCE89" stopOpacity={0.12} />
                    <Stop offset="1" stopColor="#2DCE89" stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Circle cx={(WHEEL * 1.35) / 2} cy={(WHEEL * 1.35) / 2} r={(WHEEL * 1.35) / 2} fill="url(#halo)" />
              </Svg>
            </Animated.View>

            <View style={{ width: WHEEL, height: WHEEL }}>
              {/* gold rim */}
              <Svg width={WHEEL} height={WHEEL} style={StyleSheet.absoluteFill}>
                <Defs>
                  <SvgLinearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0" stopColor="#FFF1B8" />
                    <Stop offset="0.35" stopColor="#F5C451" />
                    <Stop offset="0.7" stopColor="#B7791F" />
                    <Stop offset="1" stopColor="#FFE08A" />
                  </SvgLinearGradient>
                </Defs>
                <Circle cx={WHEEL / 2} cy={WHEEL / 2} r={WHEEL / 2 - 1} fill="url(#rim)" />
                <Circle cx={WHEEL / 2} cy={WHEEL / 2} r={R + 2} fill="#3B2600" opacity={0.6} />
              </Svg>

              <Bulbs size={WHEEL} ring={RING} fast={spinning} />

              {/* rotating face */}
              <Animated.View style={{ position: 'absolute', left: RING, top: RING, width: FACE, height: FACE, transform: [{ rotate }] }}>
                <Svg width={FACE} height={FACE}>
                  <Defs>
                    {SEGMENTS.map((seg, i) => (
                      <RadialGradient key={i} id={`seg${i}`} cx="50%" cy="50%" r="50%">
                        <Stop offset="0.2" stopColor={seg.fill[1]} />
                        <Stop offset="1" stopColor={seg.fill[0]} />
                      </RadialGradient>
                    ))}
                    <RadialGradient id="gloss" cx="50%" cy="30%" r="70%">
                      <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.18} />
                      <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
                    </RadialGradient>
                  </Defs>
                  {SEGMENTS.map((seg, i) => {
                    const start = i * SEG_ANGLE;
                    const mid = start + SEG_ANGLE / 2;
                    const rad = (mid * Math.PI) / 180;
                    const tx = R + R * 0.64 * Math.cos(rad);
                    const ty = R + R * 0.64 * Math.sin(rad);
                    const ix = R + R * 0.86 * Math.cos(rad);
                    const iy = R + R * 0.86 * Math.sin(rad);
                    // text reads outward from the hub
                    const textRot = mid + 90;
                    return (
                      <G key={i}>
                        <Path d={arcPath(R, R, R, start, start + SEG_ANGLE)} fill={`url(#seg${i})`} stroke="#F5C451" strokeWidth={1.5} />
                        <SvgText x={ix} y={iy} fontSize={FACE * 0.075} textAnchor="middle" alignmentBaseline="central" rotation={textRot} origin={`${ix}, ${iy}`}>
                          {seg.icon}
                        </SvgText>
                        <SvgText
                          x={tx}
                          y={ty}
                          fill={seg.text}
                          fontSize={FACE * 0.052}
                          fontWeight="800"
                          textAnchor="middle"
                          rotation={textRot}
                          origin={`${tx}, ${ty}`}
                        >
                          <TSpan x={tx} dy={-FACE * 0.012}>{seg.lines[0]}</TSpan>
                          <TSpan x={tx} dy={FACE * 0.06}>{seg.lines[1]}</TSpan>
                        </SvgText>
                      </G>
                    );
                  })}
                  {/* pegs between slices */}
                  {SEGMENTS.map((_, i) => {
                    const a = (i * SEG_ANGLE * Math.PI) / 180;
                    return <Circle key={`peg${i}`} cx={R + (R - 5) * Math.cos(a)} cy={R + (R - 5) * Math.sin(a)} r={3.2} fill="#FFF1B8" stroke="#B7791F" strokeWidth={1} />;
                  })}
                  <Circle cx={R} cy={R} r={R} fill="url(#gloss)" />
                </Svg>
              </Animated.View>

              {/* hub with logo (static) */}
              <View style={[styles.hub, { width: FACE * 0.27, height: FACE * 0.27, borderRadius: FACE * 0.135, left: WHEEL / 2 - FACE * 0.135, top: WHEEL / 2 - FACE * 0.135 }]}>
                <LinearGradient colors={['#FFF1B8', '#F5C451', '#B7791F']} style={[StyleSheet.absoluteFill, { borderRadius: FACE * 0.135 }]} />
                <Image source={LOGO} style={{ width: FACE * 0.2, height: FACE * 0.2, borderRadius: FACE * 0.05 }} />
              </View>
            </View>

            {/* pointer */}
            <Animated.View style={[styles.pointer, { top: 0, transform: [{ rotate: pointerRotate }] }]}>
              <Svg width={38} height={46} viewBox="0 0 38 46">
                <Defs>
                  <SvgLinearGradient id="ptr" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0" stopColor="#FFF1B8" />
                    <Stop offset="0.5" stopColor="#F5C451" />
                    <Stop offset="1" stopColor="#B7791F" />
                  </SvgLinearGradient>
                </Defs>
                <Path d="M19 45 L4 16 A16 16 0 1 1 34 16 Z" fill="url(#ptr)" stroke="#7A4E0B" strokeWidth={1.5} />
                <Circle cx={19} cy={15} r={6} fill="#FF5E62" stroke="#FFF1B8" strokeWidth={2} />
              </Svg>
            </Animated.View>
          </View>

          {/* Prize legend */}
          {!result && !errorMessage && (
            <View style={styles.legend}>
              <LegendChip color="#2DCE89" label={t('spin.one')} />
              <LegendChip color="#A78BFA" label={t('spin.two')} />
            </View>
          )}

          {/* Actions / result */}
          <View style={styles.footer}>
            {!result && !errorMessage && (
              <Pressable
                onPress={spin}
                disabled={spinning}
                style={({ pressed }) => [styles.spinShadow, { opacity: spinning ? 0.75 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
              >
                <LinearGradient colors={['#FFE08A', '#F5A524', '#D97706']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.spinBtn}>
                  <Text style={styles.spinText}>{spinning ? t('spin.luck') : t('spin.now')}</Text>
                </LinearGradient>
              </Pressable>
            )}

            {result && resultStyle && (
              <Animated.View style={{ width: '100%', transform: [{ scale: resultPop }], opacity: resultPop }}>
                <LinearGradient colors={resultStyle.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.resultCard}>
                  <Text style={styles.resultEmoji}>{resultStyle.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.resultTitle, reward === 'none' && { color: '#fff' }]}>{resultStyle.title}</Text>
                    <Text style={[styles.resultMsg, reward === 'none' && { color: 'rgba(255,255,255,0.8)' }]}>{result}</Text>
                  </View>
                </LinearGradient>
                <Pressable onPress={handleClose} style={styles.doneBtn}>
                  <Text style={styles.doneText}>{reward === 'none' ? t('spin.tomorrow') : t('spin.awesome')}</Text>
                </Pressable>
              </Animated.View>
            )}

            {errorMessage && (
              <View style={{ width: '100%' }}>
                <View style={styles.errorCard}>
                  <Text style={styles.resultEmoji}>⏳</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.errorTitle}>{t('spin.later')}</Text>
                    <Text style={styles.errorText}>{errorMessage}</Text>
                  </View>
                </View>
                <Pressable onPress={handleClose} style={styles.doneBtn}>
                  <Text style={styles.doneText}>{t('common.close')}</Text>
                </Pressable>
              </View>
            )}
          </View>
        </Animated.View>

        <Confetti active={showConfetti} width={width} height={height} />
      </View>
    </Modal>
  );
}

function LegendChip({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.chip}>
      <View style={[styles.chipDot, { backgroundColor: color }]} />
      <Text style={styles.chipText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 20,
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(245,196,81,0.35)',
  },
  closeX: {
    position: 'absolute', top: 14, right: 14, zIndex: 5, width: 34, height: 34, borderRadius: 17,
    alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)',
  },
  badge: {
    paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12,
    backgroundColor: 'rgba(245,196,81,0.14)', borderWidth: 1, borderColor: 'rgba(245,196,81,0.4)',
  },
  badgeText: { color: '#FFD86B', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  title: { color: '#fff', fontSize: 30, fontWeight: '900', letterSpacing: -0.5, marginTop: 10 },
  subtitle: { color: Brand.textSecondary, fontSize: 13, marginTop: 4, textAlign: 'center' },

  halo: { position: 'absolute', alignSelf: 'center' },
  bulb: {
    position: 'absolute',
    backgroundColor: '#FFF8DC',
    shadowColor: '#FFD86B', shadowOpacity: 1, shadowRadius: 6, shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  hub: {
    position: 'absolute', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 10,
  },
  pointer: {
    position: 'absolute', alignSelf: 'center', zIndex: 10,
    shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 6, shadowOffset: { width: 0, height: 4 }, elevation: 12,
  },

  legend: { flexDirection: 'row', gap: 8, marginTop: 18 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
  },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { color: Brand.textSecondary, fontSize: 12, fontWeight: '700' },

  footer: { width: '100%', marginTop: 18, alignItems: 'center' },
  spinShadow: {
    width: '100%', borderRadius: 22,
    shadowColor: '#F5A524', shadowOpacity: 0.55, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 12,
  },
  spinBtn: { borderRadius: 22, paddingVertical: 17, alignItems: 'center' },
  spinText: { color: '#2A1B00', fontSize: 18, fontWeight: '900', letterSpacing: 1.5 },

  resultCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 22 },
  resultEmoji: { fontSize: 38 },
  resultTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  resultMsg: { color: 'rgba(3,20,13,0.8)', fontSize: 13.5, fontWeight: '600', marginTop: 2 },
  doneBtn: {
    marginTop: 12, paddingVertical: 15, borderRadius: 20, alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  doneText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  errorCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 22,
    backgroundColor: 'rgba(255,107,107,0.10)', borderWidth: 1, borderColor: 'rgba(255,107,107,0.3)',
  },
  errorTitle: { color: '#FFB4B4', fontSize: 17, fontWeight: '800' },
  errorText: { color: Brand.textSecondary, fontSize: 13.5, marginTop: 2 },
});
