// components/SpinWheelModal.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Easing,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, {
  Defs,
  G,
  Path,
  Stop,
  LinearGradient as SvgLinearGradient,
  Text as SvgText,
} from 'react-native-svg';
import Colors from '../constants/colors';
import ApiService from '../utils/api';
import AuthService from '../utils/auth';

import { BASE_URL } from '@/constants/config';
const { width: SCREEN_WIDTH } = Dimensions.get('window');
const WHEEL_SIZE = 270;
const RADIUS = WHEEL_SIZE / 2;
const SEGMENT_COUNT = 6;

const SEGMENTS = [
  { label: '😞 Better\nLuck', reward: 'none', gradient: ['#E2E8F0', '#CBD5E1'] },
  { label: '🎟️ 1 Extra\nPick', reward: 'one_chance', gradient: ['#FEF3C7', '#FDE68A'] },
  { label: '😞 Better\nLuck', reward: 'none', gradient: ['#E2E8F0', '#CBD5E1'] },
  { label: '🎟️ 2 Extra\nPicks', reward: 'two_chances', gradient: ['#FDE68A', '#FBBF24'] },
  { label: '🎟️ 1 Extra\nPick', reward: 'one_chance', gradient: ['#FEF3C7', '#FDE68A'] },
  { label: '💰 50\nRupees', reward: 'fifty_rupees', gradient: ['#FDE68A', '#F59E0B'] },
];

const getArcPath = (startAngle: number, endAngle: number): string => {
  const startRad = (startAngle * Math.PI) / 180;
  const endRad = (endAngle * Math.PI) / 180;
  const x1 = RADIUS + RADIUS * Math.cos(startRad);
  const y1 = RADIUS + RADIUS * Math.sin(startRad);
  const x2 = RADIUS + RADIUS * Math.cos(endRad);
  const y2 = RADIUS + RADIUS * Math.sin(endRad);
  return `M ${RADIUS},${RADIUS} L ${x1},${y1} A ${RADIUS},${RADIUS} 0 0 1 ${x2},${y2} Z`;
};

const Confetti = ({ active }: { active: boolean }) => {
  const [confettiPieces, setConfettiPieces] = useState<Animated.Value[]>([]);
  useEffect(() => {
    if (active) {
      const pieces = Array.from({ length: 50 }).map(() => new Animated.Value(0));
      setConfettiPieces(pieces);
      pieces.forEach((anim) => {
        Animated.loop(
          Animated.sequence([
            Animated.timing(anim, {
              toValue: 1,
              duration: 800 + Math.random() * 1200,
              useNativeDriver: true,
            }),
            Animated.timing(anim, {
              toValue: 0,
              duration: 0,
              useNativeDriver: true,
            }),
          ]),
          { iterations: 2 }
        ).start();
      });
    } else {
      setConfettiPieces([]);
    }
  }, [active]);

  if (!active || confettiPieces.length === 0) return null;

  return (
    <View style={styles.confettiContainer} pointerEvents="none">
      {confettiPieces.map((anim, idx) => {
        const randomX = Math.random() * SCREEN_WIDTH;
        const randomColor = ['#6C63FF', '#FBBF24', '#22C55E', '#EF4444', '#8B5CF6'][
          Math.floor(Math.random() * 5)
        ];
        const size = 6 + Math.random() * 12;
        const isCircle = Math.random() > 0.5;
        return (
          <Animated.View
            key={idx}
            style={[
              styles.confetti,
              {
                left: randomX,
                backgroundColor: isCircle ? randomColor : 'transparent',
                width: size,
                height: size,
                borderRadius: isCircle ? size / 2 : 0,
                borderWidth: isCircle ? 0 : 1,
                borderColor: isCircle ? 'transparent' : randomColor,
                transform: [
                  {
                    translateY: anim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-50, SCREEN_WIDTH + 50],
                    }),
                  },
                  {
                    rotate: anim.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', '360deg'],
                    }),
                  },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
};

export default function SpinWheelModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const rotation = useRef(new Animated.Value(0)).current;
  const [cumulativeAngle, setCumulativeAngle] = useState(0);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const modalScale = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    if (visible) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.2, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      ).start();
      Animated.spring(modalScale, { toValue: 1, friction: 8, tension: 40, useNativeDriver: true }).start();
    } else {
      modalScale.setValue(0.8);
    }
  }, [visible]);

  const getAuthHeaders = async () => {
    const token = await AuthService.getValidAccessToken();

    if (!token) {
      await AuthService.logout();
      setErrorMessage('Session expired. Please login again.');
      return null;
    }

    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  };

  const spin = async () => {
    setSpinning(true);
    setResult(null);
    setErrorMessage(null);
    setShowConfetti(false);

    try {
      const res = await ApiService.post(`/api/spin/`, {});
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || 'Something went wrong');
        setSpinning(false);
        return;
      }

      const reward = data.reward;
      console.log("BACKEND RESPONSE:", data);
      console.log("REWARD:", data.reward);
      console.log("MESSAGE:", data.message);
      const indicesForReward = (type: string) =>
        SEGMENTS.reduce<number[]>((acc, seg, idx) => {
          if (seg.reward === type) acc.push(idx);
          return acc;
        }, []);
      let targetIndex;

      const matchingIndices = indicesForReward(reward);

      targetIndex =
        matchingIndices[
        Math.floor(Math.random() * matchingIndices.length)
        ] ?? 0;

      console.log("Reward:", reward);
      console.log("Target Index:", targetIndex);
      console.log("Segment Reward:", SEGMENTS[targetIndex]?.reward);

      const segmentAngle = 360 / SEGMENT_COUNT;
      const segmentMid = (targetIndex + 0.5) * segmentAngle;       // centre of target segment
      // Pointer is at 12 o'clock = 90° (clockwise from 3 o'clock)
      const targetDeg = 270 - segmentMid;
      const fullSpins = 15 + Math.floor(Math.random() * 6);        // 15‑20 full rotations
      const finalAngle = fullSpins * 360 + targetDeg;

      rotation.setValue(0);
      setCumulativeAngle(0);

      Animated.timing(rotation, {
        toValue: finalAngle,
        duration: 5000,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        setResult(data.message);
        setSpinning(false);
        if (reward !== 'none') setShowConfetti(true);
      });
    } catch (err: any) {
      if (err?.message === 'SESSION_EXPIRED') {
        setErrorMessage('Session expired. Please login again.');
        setSpinning(false);
        return;
      }
      setErrorMessage('Network error – please try again.');
      setSpinning(false);
    }
  };

  const handleClose = () => {
    setResult(null);
    setErrorMessage(null);
    setSpinning(false);
    setShowConfetti(false);
    onClose();
  };

  const rotateInterpolate = rotation.interpolate({
    inputRange: [0, 7200],
    outputRange: ['0deg', '7200deg'],
  });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <Confetti active={showConfetti} />
        <Animated.View style={[styles.container, { transform: [{ scale: modalScale }] }]}>
          <Text style={styles.title}>🎡 Daily Spin</Text>
          <Text style={styles.subtitle}>Spin once per day for extra picks!</Text>

          <View style={styles.wheelContainer}>
            {/* Perfectly centred pointer */}
            <View style={styles.pointer}>
              <Text style={styles.pointerText}>▼</Text>
            </View>

            <Animated.View style={[styles.wheelShadow, { transform: [{ rotate: rotateInterpolate }] }]}>
              <Svg width={WHEEL_SIZE} height={WHEEL_SIZE}>
                <Defs>
                  {SEGMENTS.map((seg, index) => (
                    <SvgLinearGradient id={`grad${index}`} key={index} x1="0%" y1="0%" x2="100%" y2="100%">
                      <Stop offset="0%" stopColor={seg.gradient[0]} />
                      <Stop offset="100%" stopColor={seg.gradient[1]} />
                    </SvgLinearGradient>
                  ))}
                </Defs>
                <G rotation={0} origin={`${RADIUS}, ${RADIUS}`}>
                  {SEGMENTS.map((seg, index) => {
                    const startAngle = index * (360 / SEGMENT_COUNT);
                    const endAngle = startAngle + 360 / SEGMENT_COUNT;
                    const path = getArcPath(startAngle, endAngle);
                    const midAngle = (startAngle + endAngle) / 2;
                    const midRad = (midAngle * Math.PI) / 180;
                    const textX = RADIUS + RADIUS * 0.65 * Math.cos(midRad);
                    const textY = RADIUS + RADIUS * 0.65 * Math.sin(midRad);
                    const textRotation = midAngle > 90 && midAngle < 270 ? midAngle + 180 : midAngle;

                    return (
                      <G key={index}>
                        <Path d={path} fill={`url(#grad${index})`} stroke="#FFFFFF" strokeWidth={2} />
                        <SvgText
                          x={textX}
                          y={textY}
                          fill="#1E293B"
                          fontSize="12"
                          fontWeight="bold"
                          textAnchor="middle"
                          alignmentBaseline="central"
                          rotation={textRotation}
                          origin={`${textX}, ${textY}`}
                        >
                          {seg.label}
                        </SvgText>
                      </G>
                    );
                  })}
                </G>
              </Svg>
            </Animated.View>
          </View>

          {spinning && (
            <View style={styles.spinButtonContainer}>
              <ActivityIndicator size="large" color={Colors.primary} />
              <Text style={styles.spinningText}>Spinning…</Text>
            </View>
          )}

          {!spinning && !result && !errorMessage && (
            <TouchableOpacity style={styles.spinButton} onPress={spin} activeOpacity={0.8}>
              <View style={styles.spinButtonGradient}>
                <Text style={styles.spinButtonText}>🎡 SPIN</Text>
              </View>
            </TouchableOpacity>
          )}

          {result && !spinning && (
            <View style={styles.resultContainer}>
              <Text style={styles.resultText}>{result}</Text>
              <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
                <Text style={styles.closeButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          )}

          {errorMessage && !spinning && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorTitle}>⏳ Oops!</Text>
              <Text style={styles.errorText}>{errorMessage}</Text>
              <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
                <Text style={styles.closeButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    width: SCREEN_WIDTH * 0.9,
    maxWidth: 420,
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 24,
    textAlign: 'center',
  },
  wheelContainer: {
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  pointer: {
    position: 'absolute',
    top: -12,
    zIndex: 10,
    alignSelf: 'center',
  },
  pointerText: {
    fontSize: 32,
    color: Colors.primary,
  },
  wheelShadow: {
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    borderRadius: RADIUS,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  spinButtonContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  spinningText: {
    marginTop: 8,
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
  },
  spinButton: {
    borderRadius: 30,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#FBBF24',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  spinButtonGradient: {
    backgroundColor: '#FBBF24',
    paddingVertical: 15,
    paddingHorizontal: 45,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinButtonText: {
    fontWeight: '800',
    fontSize: 18,
    color: '#1E293B',
    letterSpacing: 0.5,
  },
  resultContainer: {
    alignItems: 'center',
  },
  resultText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 16,
    textAlign: 'center',
    lineHeight: 22,
  },
  errorContainer: {
    alignItems: 'center',
    marginTop: 10,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#EF4444',
    marginBottom: 8,
  },
  errorText: {
    fontSize: 15,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 22,
  },
  closeButton: {
    backgroundColor: Colors.primary,
    borderRadius: 25,
    paddingVertical: 12,
    paddingHorizontal: 28,
    elevation: 4,
  },
  closeButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  confettiContainer: {
    ...StyleSheet.absoluteFillObject,
  },
  confetti: {
    position: 'absolute',
    top: 0,
  },
});