// app/draw/index.tsx
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AuthService from '../../utils/auth';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import ApiService from '../../utils/api';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { BASE_URL } from '@/constants/config';
import AppBackground from '@/components/ui/AppBackground';
import TimeFormatToggle from '@/components/ui/TimeFormatToggle';
import { useTimeFormat } from '@/utils/timeFormat';
import { getAppConfig, pickCloseTime } from '@/utils/appConfig';
import { TAB_BAR_SPACE } from '@/components/UserTabBar';
import { friendlyError } from '@/utils/friendlyError';
import { resetToLogin, goBack } from '@/utils/navigation';
const DAILY_AD_LIMIT = 2;
const TOTAL_NUMBERS = 99;
const { width: SCREEN_WIDTH } = Dimensions.get('window');
const isSmallDevice = SCREEN_WIDTH < 380;

// ─── DESIGN TOKENS ─────────────────────────────────────────
const T = {
  bg: "#172B4D",
  bgCard: '#F7FAFC',
  glass: '#FFFFFF',
  glassBorder: '#E9ECEF',
  green: '#2DCE89',
  greenGlow: '#5BE3A8',
  greenDim: 'rgba(45,206,137,0.15)',
  purple: '#5E72E4',
  purpleDim: 'rgba(139,92,246,0.15)',
  blue: '#3B82F6',
  blueDim: 'rgba(59,130,246,0.15)',
  gold: '#F5A524',
  goldDim: 'rgba(245,196,81,0.15)',
  red: '#F5365C',
  white: '#172B4D',
  textSec: '#525F7F',
  textMuted: '#8898AA',
  divider: '#EEF1F6',
};

export default function PickNumberScreen() {
  const tf = useTimeFormat();
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  // ============ STATE (EXACTLY AS ORIGINAL) ============
  const [pickingClosed, setPickingClosed] = useState(false);
  const [adsWatched, setAdsWatched] = useState(0);
  const [canPick, setCanPick] = useState(false);
  const [submittedNumbers, setSubmittedNumbers] = useState<number[]>([]);
  const [picksUsed, setPicksUsed] = useState(0);
  const [allowedPicks, setAllowedPicks] = useState(1);
  const [previousWinning, setPreviousWinning] = useState<number | null>(null);
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);
  const [successBanner, setSuccessBanner] = useState(false);

  // ─── ANIMATION VALUES ────────────────────────────────────
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  // ─── COUNTDOWN TO THE RESULT TIME (admin setting, default 5:00 PM IST; UI ONLY) ────
  const [closingTimer, setClosingTimer] = useState({ hours: 0, minutes: 0, seconds: 0 });
  const closingInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const [closeAt, setCloseAt] = useState({ h: 17, m: 0 });
  useEffect(() => {
    getAppConfig().then((c) => { if (c) { const t = pickCloseTime(c); setCloseAt({ h: t.h, m: t.m }); } });
  }, []);

  useEffect(() => {
    const updateClosingTimer = () => {
      const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
      const nowIstMs = Date.now() + IST_OFFSET_MS;
      const nowIst = new Date(nowIstMs);

      const targetIst = new Date(nowIst);
      targetIst.setUTCHours(closeAt.h, closeAt.m, 0, 0);

      let targetIstMs = targetIst.getTime();
      if (nowIstMs >= targetIstMs) {
        targetIst.setUTCDate(targetIst.getUTCDate() + 1);
        targetIstMs = targetIst.getTime();
      }

      const diff = targetIstMs - nowIstMs;

      setClosingTimer({
        hours: Math.floor(diff / (1000 * 60 * 60)),
        minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((diff % (1000 * 60)) / 1000),
      });
    };

    updateClosingTimer();
    closingInterval.current = setInterval(updateClosingTimer, 1000);
    return () => { if (closingInterval.current) clearInterval(closingInterval.current); };
  }, [closeAt.h, closeAt.m]);

  // ============ FETCH SCREEN DATA (UNCHANGED) ============
  const fetchData = useCallback(async () => {
    try {
      const response = await ApiService.get('/api/pick-number/status/');
      if (!response.ok) throw new Error(`Server error: ${response.status}`);
      const data = await response.json();
      setAdsWatched(data.ads_watched_today);
      setSubmittedNumbers(data.submitted_numbers || []);
      setPicksUsed(data.picks_used || 0);
      setAllowedPicks(data.allowed_picks || 1);
      setPreviousWinning(data.previous_winning_number);
      setPickingClosed(data.picking_closed || false);
      setCanPick(data.can_pick && !data.picking_closed);
      if (data.picking_closed) {
        Alert.alert('🎉 Winners Announced', 'Number selection is closed for today. Please wait until tomorrow.');
      }
    } catch (error: any) {
      if (error?.message === 'SESSION_EXPIRED') {
        resetToLogin();
        return;
      }
      console.log('Fetch pick status error', error);
      Alert.alert('Error', 'Failed to load pick data. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ============ NUMBER SELECTION (UNCHANGED) ============
  const handleSelectNumber = (num: number) => {
    // Extra picks are for different numbers: the same number twice adds no chance of winning.
    if (submittedNumbers.includes(num)) {
      Alert.alert('Already picked', `You already picked #${num} today. Choose a different number.`);
      return;
    }
    if (picksUsed >= allowedPicks || !canPick) {
      Alert.alert('Cannot select',
        picksUsed >= allowedPicks ? 'You have used all your picks for today.' : 'Please watch 2 ads first.');
      return;
    }
    setSelectedNumber(num);
  };

  const handleRandomPick = () => {
    if (picksUsed >= allowedPicks || !canPick) {
      Alert.alert('Cannot pick', 'Please watch ads first or you have used all your picks.');
      return;
    }
    // only numbers not already picked today
    const free = Array.from({ length: TOTAL_NUMBERS }, (_, k) => k + 1).filter((n) => !submittedNumbers.includes(n));
    if (!free.length) return;
    setSelectedNumber(free[Math.floor(Math.random() * free.length)]);
  };

  // ============ SUBMIT (UNCHANGED) ============
  const handleSubmit = async () => {
    if (!selectedNumber || picksUsed >= allowedPicks || !canPick) return;
    setConfirmModalVisible(false);
    setSubmitting(true);
    try {
      const response = await ApiService.post('/api/pick-number/', { picked_number: selectedNumber });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Submission failed');
      setSubmittedNumbers(prev => [...prev, selectedNumber]);
      setPicksUsed(prev => prev + 1);
      setSelectedNumber(null);
      setSuccessBanner(true);
      Alert.alert('Success', `Your lucky number #${selectedNumber} has been submitted!`);
    } catch (error: any) {
      if (error?.message === 'SESSION_EXPIRED') {
        resetToLogin();
        return;
      }
      Alert.alert('Number not submitted', friendlyError(error, 'We couldn’t submit your number. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  // ============ ANIMATIONS ============
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
  }, []);

  const animatePress = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.95, duration: 100, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start();
  };

  // ============ NUMBER GRID ============
  const renderGrid = () => {
    const columns = isSmallDevice ? 6 : 9;
    const gap = 6;
    const tileSize = (SCREEN_WIDTH - 40 - (columns - 1) * gap) / columns;
    const tiles = [];
    for (let i = 1; i <= TOTAL_NUMBERS; i++) {
      const isSelected = i === selectedNumber;
      const isTodayPick = submittedNumbers.includes(i);
      const isDisabled = isTodayPick || picksUsed >= allowedPicks;
      tiles.push(
        <TouchableOpacity
          key={i}
          activeOpacity={0.7}
          onPress={() => {
            handleSelectNumber(i);
            animatePress();
          }}
          disabled={(!isTodayPick && isDisabled) || (!isTodayPick && !canPick && picksUsed >= allowedPicks) || submitting}
          style={[
            styles.tile,
            {
              width: tileSize,
              height: tileSize,
              borderRadius: tileSize / 3.5,
            },
            isSelected && styles.tileSelected,
            isTodayPick && styles.tileSubmitted,
            isDisabled && styles.tileDisabled,
          ]}
        >
          <Text
            style={[
              styles.tileText,
              (isSelected || isTodayPick) && styles.tileTextSelected,
            ]}
          >
            {i}
          </Text>
        </TouchableOpacity>
      );
    }
    return (
      <View style={[styles.grid, { gap }]}>
        {tiles}
      </View>
    );
  };

  // ============ LOADING ============
  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={T.green} />
        <Text style={styles.loadingText}>Loading pick data...</Text>
      </View>
    );
  }

  // ============ MAIN RENDER ============
  return (
    <AppBackground>
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={fetchData} tintColor={T.green} />
      }
    >
      <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
        {/* ===== HEADER ===== */}
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => goBack('/dashboard')}>
            <Feather name="arrow-left" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Select Your Lucky Number</Text>
            <Text style={styles.headerSubtitle}>
              Choose one number between 1 and 99 before today's draw closes.
            </Text>
          </View>
        </View>

        {/* ===== COUNTDOWN ===== */}
        <View style={styles.glassCard}>
          <View style={styles.countdownHeader}>
            <Feather name="clock" size={16} color={T.textSec} />
            <Text style={styles.countdownLabel}>Selection closes in (IST)</Text>
            <View style={{ marginLeft: 'auto' }}><TimeFormatToggle /></View>
          </View>
          <View style={styles.countdownRow}>
            <View style={styles.countCell}>
              <Text style={styles.countCellValue}>{String(closingTimer.hours).padStart(2, '0')}</Text>
              <Text style={styles.countCellUnit}>HRS</Text>
            </View>
            <Text style={styles.countColon}>:</Text>
            <View style={styles.countCell}>
              <Text style={styles.countCellValue}>{String(closingTimer.minutes).padStart(2, '0')}</Text>
              <Text style={styles.countCellUnit}>MIN</Text>
            </View>
            <Text style={styles.countColon}>:</Text>
            <View style={styles.countCell}>
              <Text style={styles.countCellValue}>{String(closingTimer.seconds).padStart(2, '0')}</Text>
              <Text style={styles.countCellUnit}>SEC</Text>
            </View>
          </View>
          <Text style={styles.nowClock}>Now {tf.clock(now, true)} IST</Text>
          <Text style={styles.countdownHint}>Daily selection window: {tf.hour(0)} – {tf.clock(`${closeAt.h}:${String(closeAt.m).padStart(2, "0")}`)} IST</Text>
        </View>

        {/* ===== STATUS CARDS ===== */}
        <View style={styles.statusRow}>
          <StatusCard
            icon={<MaterialCommunityIcons name="play-circle-outline" size={20} color={T.green} />}
            label="Ads Watched"
            value={`${adsWatched}/${DAILY_AD_LIMIT}`}
            accent={T.green}
          />
          <StatusCard
            icon={<MaterialCommunityIcons name="trophy-outline" size={20} color={T.gold} />}
            label="Previous Win"
            value={previousWinning ? `#${previousWinning}` : 'N/A'}
            accent={T.gold}
          />
          <StatusCard
            icon={<Ionicons name="pricetag-outline" size={20} color={picksUsed > 0 ? T.green : T.gold} />}
            label="Picks Left"
            value={`${allowedPicks - picksUsed}/${allowedPicks}`}
            accent={picksUsed >= allowedPicks ? T.green : T.gold}
          />
        </View>

        {/* ===== WARNINGS ===== */}
        {!canPick && picksUsed === 0 && !pickingClosed && (
          <View style={[styles.glassCard, styles.warningCard]}>
            <View style={styles.warningContent}>
              <Feather name="alert-triangle" size={20} color="#F59E0B" />
              <View style={{ flex: 1 }}>
                <Text style={styles.warningTitle}>Watch Ads Required</Text>
                <Text style={styles.warningText}>
                  You must watch {DAILY_AD_LIMIT} ads today before picking a number.
                  You've watched {adsWatched}.
                </Text>
              </View>
            </View>
            <TouchableOpacity style={styles.watchAdsBtn} onPress={() => goBack('/dashboard')}>
              <Text style={styles.watchAdsBtnText}>Watch Ads Now →</Text>
            </TouchableOpacity>
          </View>
        )}

        {pickingClosed && (
          <View style={[styles.glassCard, styles.closedCard]}>
            <View style={styles.closedContent}>
              <Ionicons name="time-outline" size={32} color={T.gold} />
              <Text style={styles.closedTitle}>Selection Closed</Text>
              <Text style={styles.closedText}>Number selection has closed for today. Winners will be announced soon.</Text>
            </View>
          </View>
        )}

        {/* ===== NUMBER GRID ===== */}
        {!pickingClosed && (
          <View style={styles.glassCard}>
            <View style={styles.gridHeader}>
              <MaterialCommunityIcons name="apps" size={18} color={T.textSec} />
              <Text style={styles.gridTitle}>Select Your Number</Text>
            </View>
            {renderGrid()}
          </View>
        )}

        {/* ===== ACTION BUTTONS ===== */}
        {!pickingClosed && (
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.randomBtn]}
              onPress={handleRandomPick}
              disabled={!canPick || picksUsed >= allowedPicks || submitting}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons name="dice-5" size={18} color={T.purple} />
              <Text style={styles.randomBtnText}>Random</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.actionBtn,
                styles.submitBtn,
                (selectedNumber === null || !canPick || picksUsed >= allowedPicks || submitting) && styles.btnDisabled,
              ]}
              onPress={() => setConfirmModalVisible(true)}
              disabled={selectedNumber === null || !canPick || picksUsed >= allowedPicks || submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>Submit Number</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* ===== SUCCESS BANNER ===== */}
        {successBanner && submittedNumbers.length > 0 && (
          <View style={[styles.glassCard, styles.successBanner]}>
            <Feather name="check-circle" size={24} color={T.green} style={{ marginRight: 12 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.successTitle}>Success!</Text>
              <Text style={styles.successText}>
                Submitted: {submittedNumbers.map(n => `#${n}`).join(', ')}. Good luck!
              </Text>
            </View>
          </View>
        )}

        {/* ===== CONFIRMATION MODAL ===== */}
        <Modal
          visible={confirmModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setConfirmModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Confirm Selection</Text>
              <Text style={styles.modalNumber}>{selectedNumber}</Text>
              <Text style={styles.modalNote}>This cannot be changed after submission.</Text>
              <View style={styles.modalBtnRow}>
                <TouchableOpacity
                  style={[styles.modalBtn, styles.cancelBtn]}
                  onPress={() => setConfirmModalVisible(false)}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalBtn, styles.confirmBtn]}
                  onPress={handleSubmit}
                >
                  <Text style={styles.confirmBtnText}>Confirm</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </Animated.View>
    </ScrollView>
    </AppBackground>
  );
}

// ============ SUB‑COMPONENT: STATUS CARD ============
function StatusCard({ icon, label, value, accent }: any) {
  return (
    <View style={[styles.statusCard, { borderColor: accent + '30' }]}>
      {icon}
      <Text style={styles.statusLabel}>{label}</Text>
      <Text style={[styles.statusValue, { color: accent }]}>{value}</Text>
    </View>
  );
}

// ============ STYLES ============
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: 20,
    paddingTop: 50,
    paddingBottom: TAB_BAR_SPACE,
  },
  loadingText: {
    marginTop: 12,
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
  },
  // Header
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerCenter: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },
  // Glass card
  glassCard: {
    backgroundColor: T.glass,
    shadowColor: '#32325D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
    borderWidth: 1,
    borderColor: T.glassBorder,
    borderRadius: 24,
    padding: 18,
    marginBottom: 16,
  },
  // Countdown
  countdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  countdownLabel: {
    fontSize: 12,
    color: T.textMuted,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  countdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  countCell: {
    alignItems: 'center',
    minWidth: 64,
    backgroundColor: T.bgCard,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: T.glassBorder,
  },
  countCellValue: {
    fontSize: 32,
    fontWeight: '800',
    color: T.green,
    letterSpacing: 2,
  },
  countCellUnit: {
    fontSize: 9,
    color: T.textMuted,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 2,
  },
  countColon: {
    fontSize: 28,
    fontWeight: '800',
    color: T.green,
    marginTop: -8,
  },
  nowClock: { fontSize: 13, color: T.white, fontWeight: '800', textAlign: 'center', marginTop: 10, fontVariant: ['tabular-nums'] },
  countdownHint: {
    fontSize: 11,
    color: T.textMuted,
    textAlign: 'center',
  },
  // Status row
  statusRow: {
    flexDirection: 'row',
    marginBottom: 16,
    gap: 8,
  },
  statusCard: {
    flex: 1,
    backgroundColor: T.glass,
    shadowColor: '#32325D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  statusLabel: {
    fontSize: 10,
    color: T.textMuted,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  statusValue: {
    fontSize: 14,
    fontWeight: '800',
  },
  // Warning card
  warningCard: {
    borderColor: '#F59E0B30',
    backgroundColor: 'rgba(245,158,11,0.05)',
  },
  warningContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  warningTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F59E0B',
    marginBottom: 4,
  },
  warningText: {
    fontSize: 13,
    color: T.textSec,
    lineHeight: 20,
  },
  watchAdsBtn: {
    alignSelf: 'flex-end',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: T.goldDim,
    borderWidth: 1,
    borderColor: T.gold + '40',
  },
  watchAdsBtnText: {
    color: T.gold,
    fontWeight: '700',
    fontSize: 13,
  },
  // Closed card
  closedCard: {
    borderColor: T.goldDim,
  },
  closedContent: {
    alignItems: 'center',
    gap: 12,
  },
  closedTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: T.gold,
  },
  closedText: {
    fontSize: 13,
    color: T.textSec,
    textAlign: 'center',
    lineHeight: 20,
  },
  // Number grid
  gridHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  gridTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: T.white,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  tile: {
    backgroundColor: T.glass,
    shadowColor: '#32325D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
    borderWidth: 1.5,
    borderColor: T.glassBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  tileSelected: {
    backgroundColor: T.greenDim,
    borderColor: T.green,
    shadowColor: T.green,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 6,
    transform: [{ scale: 1.05 }],
  },
  tileSubmitted: {
    backgroundColor: T.goldDim,
    borderColor: T.gold,
    opacity: 0.8,
  },
  tileDisabled: {
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderColor: T.glassBorder,
    opacity: 0.4,
  },
  tileText: {
    fontSize: isSmallDevice ? 11 : 13,
    fontWeight: '700',
    color: T.white,
  },
  tileTextSelected: {
    color: '#FFFFFF',
  },
  // Action buttons
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  randomBtn: {
    backgroundColor: T.glass,
    shadowColor: '#32325D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
    borderWidth: 1,
    borderColor: T.purple + '50',
    flexDirection: 'row',
    gap: 8,
  },
  randomBtnText: {
    fontWeight: '700',
    fontSize: 15,
    color: T.purple,
  },
  submitBtn: {
    backgroundColor: T.green,
    shadowColor: T.green,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  submitBtnText: {
    fontWeight: '800',
    fontSize: 16,
    color: '#FFFFFF',
  },
  btnDisabled: {
    opacity: 0.5,
    elevation: 0,
    shadowOpacity: 0,
  },
  // Success banner
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderColor: T.greenDim,
  },
  successTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: T.green,
    marginBottom: 2,
  },
  successText: {
    fontSize: 13,
    color: T.textSec,
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: T.bgCard,
    borderWidth: 1,
    borderColor: T.glassBorder,
    borderRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: T.white,
  },
  modalNumber: {
    fontSize: 48,
    fontWeight: '900',
    color: T.green,
    marginVertical: 12,
    textShadowColor: T.green,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  modalNote: {
    fontSize: 13,
    color: T.textMuted,
    textAlign: 'center',
    marginBottom: 24,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 30,
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: T.glass,
    shadowColor: '#32325D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
    borderWidth: 1,
    borderColor: T.glassBorder,
  },
  cancelBtnText: {
    fontWeight: '700',
    color: T.textSec,
  },
  confirmBtn: {
    backgroundColor: T.green,
    shadowColor: T.green,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  confirmBtnText: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
});