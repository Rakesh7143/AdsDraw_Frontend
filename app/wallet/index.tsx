// app/wallet/index.tsx
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AuthService from '../../utils/auth';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as Clipboard from "expo-clipboard";
import ApiService from '../../utils/api';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { BASE_URL, WEBSITE_URL } from '@/constants/config';
import AppBackground from '@/components/ui/AppBackground';
import { useTimeFormat } from '@/utils/timeFormat';
import { TAB_BAR_SPACE } from '@/components/UserTabBar';
import { resetToLogin } from '@/utils/navigation';
const MIN_WITHDRAWAL = 300;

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

export default function WalletScreen() {
  const tf = useTimeFormat();
  // ─── STATE ─────────────────────────────────────────────
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [walletData, setWalletData] = useState({
    available_balance: 0,
    total_earnings: 0,
    total_withdrawn: 0,
    referral_earnings: 0,
    updated_at: '',
  });
  const [stats, setStats] = useState({
    total_wins: 0,
    total_losses: 0,
    win_rate: 0,
    current_streak: 0,
    best_streak: 0,
    total_picks: 0,
  });
  const [pickHistory, setPickHistory] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [referralInfo, setReferralInfo] = useState({
    referral_code: '',
    referral_count: 0,
    referral_earnings: 0,
    earnings_per_referral: 5,
  });

  const fadeAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, []);

  const getAuthHeaders = async () => {
    const token = await AuthService.getValidAccessToken();

    if (!token) {
      await AuthService.logout();
      resetToLogin();
      return null;
    }

    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  };

  // ─── FETCH DATA ──────────────────────────────────────
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const walletRes = await ApiService.get(`/api/wallet/`);
      const walletJson = await walletRes.json();
      if (walletRes.ok) {
        setWalletData(walletJson.wallet);
        setStats(walletJson.stats);
      }

      const historyRes = await ApiService.get(`/api/pick-history/`);
      if (historyRes.ok) {
        const historyData = await historyRes.json();
        setPickHistory(historyData.pick_history || historyData);
      }

      const withdrawalRes = await ApiService.get(`/api/withdrawal-history/`);
      if (withdrawalRes.ok) {
        const withdrawalData = await withdrawalRes.json();
        setWithdrawals(withdrawalData.withdrawals || withdrawalData);
      }

      const refRes = await ApiService.get(`/api/referral-stats/`);
      if (refRes.ok) {
        const refData = await refRes.json();
        setReferralInfo(refData.referral);
      }
    } catch (err: any) {
      if (err?.message === 'SESSION_EXPIRED') {
        resetToLogin();
        return;
      }
      Alert.alert('Error', 'Failed to load wallet data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);
  const onRefresh = () => { setRefreshing(true); fetchData(); };

  // ─── WITHDRAW ────────────────────────────────────────
  const handleWithdraw = async () => {
    if (walletData.available_balance < MIN_WITHDRAWAL) {
      Alert.alert('Not Eligible', `Minimum withdrawal: ₹${MIN_WITHDRAWAL}`);
      return;
    }
    Alert.alert(
      'Confirm Withdrawal',
      `Withdraw ₹${walletData.available_balance.toFixed(2)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            try {
              setLoading(true);
              const res = await ApiService.post(`/api/withdrawal/`, {
                amount: walletData.available_balance,
                payment_method: 'upi',
              });
              const data = await res.json();
              if (res.ok) {
                Alert.alert('✅ Success', data.message || 'Withdrawal request submitted!');
                await fetchData();
              } else {
                Alert.alert('❌ Error', data.error || 'Withdrawal failed');
              }
            } catch (err: any) {
              if (err?.message === 'SESSION_EXPIRED') {
                resetToLogin();
                return;
              }
              Alert.alert('❌ Network Error', 'Check your connection and try again');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  if (loading && !refreshing) {
    return (
      <View style={[styles.centered, { backgroundColor: T.bg }]}>
        <ActivityIndicator size="large" color={T.green} />
        <Text style={styles.loadingText}>Loading wallet...</Text>
      </View>
    );
  }

  const isEligible = walletData.available_balance >= MIN_WITHDRAWAL;
  const remaining = Math.max(MIN_WITHDRAWAL - walletData.available_balance, 0);
  const progressPercent = Math.min((walletData.available_balance / MIN_WITHDRAWAL) * 100, 100);

  // ─── STAT ROWS (3 + 3) ───────────────────────────────
  const statRows = [
    [
      { icon: 'trophy-outline', family: 'mci', value: stats.total_wins, label: 'Total Wins', color: T.gold },
      { icon: 'x-circle', family: 'feather', value: stats.total_losses, label: 'Losses', color: T.red },
      { icon: 'trending-up', family: 'feather', value: `${stats.win_rate}%`, label: 'Win Rate', color: T.green },
    ],
    [
      { icon: 'flame', family: 'ionicons', value: stats.current_streak, label: 'Streak', color: '#F97316' },
      { icon: 'star', family: 'feather', value: stats.best_streak, label: 'Best Streak', color: T.purple },
      { icon: 'target', family: 'feather', value: stats.total_picks, label: 'Total Picks', color: T.blue },
    ],
  ];

  return (
    <AppBackground>
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={T.green} />
      }
    >
      <Animated.View style={{ opacity: fadeAnim }}>

        {/* ── HERO BALANCE CARD ── */}
        <View style={styles.heroCard}>
          <LinearGradient
            colors={[T.greenDim, 'transparent']}
            style={styles.heroGlow}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
          >
            <View style={styles.heroHeaderRow}>
              <MaterialCommunityIcons name="wallet-outline" size={18} color={T.textSec} />
              <Text style={styles.heroLabel}>Available Balance</Text>
            </View>
            <Text style={styles.heroBalance}>₹{walletData.available_balance.toFixed(2)}</Text>
            <Text style={styles.heroUpdated}>
              Last updated: {walletData.updated_at
                ? tf.clock(new Date(walletData.updated_at), true) : '—'}
            </Text>

            <View style={styles.heroStatsRow}>
              <View style={styles.heroStatItem}>
                <MaterialCommunityIcons name="cash-plus" size={16} color={T.green} />
                <Text style={styles.heroStatValue}>₹{walletData.total_earnings.toFixed(0)}</Text>
                <Text style={styles.heroStatLabel}>Earned</Text>
              </View>
              <View style={styles.heroStatDivider} />
              <View style={styles.heroStatItem}>
                <MaterialCommunityIcons name="bank-transfer-out" size={16} color={T.textSec} />
                <Text style={styles.heroStatValue}>₹{walletData.total_withdrawn.toFixed(0)}</Text>
                <Text style={styles.heroStatLabel}>Withdrawn</Text>
              </View>
              <View style={styles.heroStatDivider} />
              <View style={styles.heroStatItem}>
                <Ionicons name="people-outline" size={16} color={T.gold} />
                <Text style={styles.heroStatValue}>₹{walletData.referral_earnings.toFixed(0)}</Text>
                <Text style={styles.heroStatLabel}>Referrals</Text>
              </View>
            </View>
          </LinearGradient>
        </View>

        {/* ── WITHDRAWAL SECTION ── */}
        <View style={styles.glassCard}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="bank-transfer" size={18} color={T.green} />
            <Text style={styles.cardTitle}>Withdraw Funds</Text>
            <View style={[styles.eligibilityBadge, isEligible ? styles.eligibleBadge : styles.notEligibleBadge]}>
              <Text style={[styles.eligibilityText, { color: isEligible ? T.green : T.gold }]}>
                {isEligible ? 'Eligible' : 'Not Eligible'}
              </Text>
            </View>
          </View>

          <View style={styles.progressContainer}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressLabel}>Min: ₹{MIN_WITHDRAWAL}</Text>
              <Text style={styles.progressLabel}>
                ₹{walletData.available_balance.toFixed(2)} / ₹{MIN_WITHDRAWAL}
              </Text>
            </View>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressFill, { width: `${progressPercent}%` as any }]} />
            </View>
          </View>

          <Text style={styles.withdrawInfo}>
            {isEligible
              ? '🎉 You can withdraw your balance now.'
              : `Need ₹${remaining.toFixed(2)} more to reach minimum.`}
          </Text>

          <TouchableOpacity
            style={[styles.withdrawBtn, !isEligible && styles.withdrawBtnDisabled]}
            onPress={handleWithdraw}
            disabled={!isEligible}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={isEligible ? [T.green, '#16C784'] : ['#2a2a2a', '#1a1a1a']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={styles.withdrawGradient}
            >
              <MaterialCommunityIcons
                name="bank-transfer"
                size={18}
                color={isEligible ? '#FFFFFF' : T.textMuted}
              />
              <Text style={[styles.withdrawBtnText, !isEligible && { color: T.textMuted }]}>
                {isEligible ? 'Withdraw Now' : 'Locked'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* ── STATISTICS — 3 per row ── */}
        <Text style={styles.sectionTitle}>Your Statistics</Text>
        <View style={styles.statsGrid}>
          {statRows.map((row, rowIdx) => (
            <View key={rowIdx} style={styles.statsRow}>
              {row.map((item, idx) => (
                <StatCard
                  key={idx}
                  icon={item.icon}
                  family={item.family as any}
                  value={item.value}
                  label={item.label}
                  color={item.color}
                />
              ))}
            </View>
          ))}
        </View>

        {/* ── RECENT PICKS HISTORY ── */}
        <View style={styles.glassCard}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="history" size={18} color={T.green} />
            <Text style={styles.cardTitle}>Recent Picks</Text>
            <Text style={styles.cardSubtitle}>Last 5 entries</Text>
          </View>

          {/* Column Headers */}
          <View style={styles.pickTableHeader}>
            <Text style={[styles.pickHeaderText, { flex: 1.2 }]}>Date</Text>
            <Text style={[styles.pickHeaderText, { flex: 1, textAlign: 'center' }]}>Your Pick</Text>
            <Text style={[styles.pickHeaderText, { flex: 1, textAlign: 'center' }]}>Winner</Text>
            <Text style={[styles.pickHeaderText, { flex: 0.9, textAlign: 'center' }]}>Result</Text>
            <Text style={[styles.pickHeaderText, { flex: 1, textAlign: 'right' }]}>Prize</Text>
          </View>

          {pickHistory.length === 0 ? (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="history" size={36} color={T.textMuted} />
              <Text style={styles.emptyTitle}>No picks yet</Text>
              <Text style={styles.emptyText}>Your pick history will appear here</Text>
            </View>
          ) : (
            pickHistory.slice(0, 5).map((item, idx) => (
              <View
                key={idx}
                style={[
                  styles.pickRow,
                  idx % 2 === 0 && styles.pickRowAlt,
                  idx === pickHistory.slice(0, 5).length - 1 && { borderBottomWidth: 0 },
                ]}
              >
                {/* Date */}
                <View style={{ flex: 1.2 }}>
                  <Text style={styles.pickDate}>{item.date}</Text>
                </View>

                {/* Your Pick */}
                <View style={{ flex: 1, alignItems: 'center' }}>
                  <View style={styles.yourPickBadge}>
                    <Text style={styles.yourPickText}>#{item.picked_number}</Text>
                  </View>
                </View>

                {/* Winning Number */}
                <View style={{ flex: 1, alignItems: 'center' }}>
                  <View style={[styles.winnerBadge, item.is_winner && styles.winnerBadgeActive]}>
                    <Text style={[styles.winnerBadgeText, item.is_winner && { color: T.gold }]}>
                      #{item.winning_number}
                    </Text>
                  </View>
                </View>

                {/* Result */}
                <View style={{ flex: 0.9, alignItems: 'center' }}>
                  <View style={[
                    styles.resultChip,
                    item.is_winner ? styles.resultChipWin : styles.resultChipLoss,
                  ]}>
                    <Text style={[styles.resultChipText, { color: item.is_winner ? T.green : T.red }]}>
                      {item.is_winner ? '🏆 Won' : '✗ Lost'}
                    </Text>
                  </View>
                </View>

                {/* Prize */}
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text style={[styles.pickPrize, { color: item.is_winner ? T.green : T.textMuted }]}>
                    {item.is_winner ? `+₹${item.prize_amount}` : '—'}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        {/* ── WITHDRAWAL HISTORY ── */}
        <View style={styles.glassCard}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="bank-transfer-out" size={18} color={T.purple} />
            <Text style={styles.cardTitle}>Withdrawal History</Text>
          </View>

          {withdrawals.length === 0 ? (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="bank-off-outline" size={36} color={T.textMuted} />
              <Text style={styles.emptyTitle}>No withdrawals yet</Text>
              <Text style={styles.emptyText}>Your withdrawal requests will appear here</Text>
            </View>
          ) : (
            withdrawals.map((item, idx) => {
              const isApproved = item.status === 'Approved' || item.status === 'Paid';
              const isPending = item.status === 'Pending';
              const statusColor = isApproved ? T.green : isPending ? T.gold : T.red;
              return (
                <View
                  key={idx}
                  style={[
                    styles.withdrawalRow,
                    idx === withdrawals.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <View style={styles.withdrawalLeft}>
                    <MaterialCommunityIcons name="bank-transfer-out" size={20} color={statusColor} />
                    <View style={{ marginLeft: 10 }}>
                      <Text style={styles.withdrawalAmount}>₹{item.amount}</Text>
                      <Text style={styles.withdrawalDate}>{item.date}</Text>
                    </View>
                  </View>
                  <View style={[
                    styles.statusBadge,
                    isApproved ? styles.statusApproved :
                      isPending ? styles.statusPending : styles.statusRejected,
                  ]}>
                    <Text style={[styles.statusText, { color: statusColor }]}>{item.status}</Text>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* ── REFERRAL EARNINGS ── */}
        <View style={[styles.glassCard, { borderColor: T.purple + '30', marginBottom: 30 }]}>
          <View style={styles.sectionHeader}>
            <Ionicons name="gift-outline" size={18} color={T.purple} />
            <Text style={styles.cardTitle}>Referral Earnings</Text>
          </View>

          <View style={styles.refStatsRow}>
            <View style={styles.refStatItem}>
              <Text style={styles.refStatValue}>{referralInfo.referral_count}</Text>
              <Text style={styles.refStatLabel}>Referrals</Text>
            </View>
            <View style={styles.refStatDivider} />
            <View style={styles.refStatItem}>
              <Text style={[styles.refStatValue, { color: T.green }]}>
                ₹{referralInfo.referral_earnings.toFixed(2)}
              </Text>
              <Text style={styles.refStatLabel}>Earned</Text>
            </View>
            <View style={styles.refStatDivider} />
            <View style={styles.refStatItem}>
              <Text style={[styles.refStatValue, { color: T.gold }]}>
                ₹{referralInfo.earnings_per_referral}
              </Text>
              <Text style={styles.refStatLabel}>Per Referral</Text>
            </View>
          </View>

          <View style={styles.refCodeBox}>
            <View>
              <Text style={styles.refCodeLabel}>Your Referral Code</Text>
              <Text style={styles.refCode}>{referralInfo.referral_code || '—'}</Text>
            </View>
            <TouchableOpacity
              style={styles.copyBtn}
              onPress={async () => {
                await Clipboard.setStringAsync(
                  referralInfo.referral_code
                );

                Alert.alert(
                  "Copied",
                  `Code ${referralInfo.referral_code} copied!`
                );
              }}
            >
              <Feather name="copy" size={14} color={T.purple} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.waBtn}
            onPress={() => {
              const message = encodeURIComponent(
                `Join me on Roz Pick! Use code: ${referralInfo.referral_code} to get bonus ₹10! Sign up: ${WEBSITE_URL}`
              );
              Linking.openURL(`whatsapp://send?text=${message}`)
                .catch(() => Alert.alert('WhatsApp not installed'));
            }}
          >
            <Ionicons name="logo-whatsapp" size={16} color="#25D366" />
            <Text style={styles.waBtnText}>Share on WhatsApp</Text>
          </TouchableOpacity>
        </View>

      </Animated.View>
    </ScrollView>
    </AppBackground>
  );
}

// ─── STAT CARD COMPONENT ─────────────────────────────
type IconFamily = 'feather' | 'mci' | 'ionicons';

function StatCard({
  icon, label, value, color, family = 'feather',
}: {
  icon: string; label: string; value: string | number; color: string; family?: IconFamily;
}) {
  const renderIcon = () => {
    if (family === 'mci') return <MaterialCommunityIcons name={icon as any} size={22} color={color} />;
    if (family === 'ionicons') return <Ionicons name={icon as any} size={22} color={color} />;
    return <Feather name={icon as any} size={22} color={color} />;
  };

  return (
    <View style={[styles.statCard, { borderColor: color + '25' }]}>
      <View style={[styles.statIconWrap, { backgroundColor: color + '15' }]}>
        {renderIcon()}
      </View>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

// ─── STYLES ──────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "transparent" },
  content: { paddingBottom: TAB_BAR_SPACE },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: 'rgba(255,255,255,0.8)', fontSize: 14 },

  /* Hero Card */
  heroCard: {
    marginHorizontal: 20,
    marginTop: 60,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: T.glassBorder,
    backgroundColor: T.glass,
    shadowColor: '#32325D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
  },
  heroGlow: { padding: 24, alignItems: 'center' },
  heroHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  heroLabel: { fontSize: 12, color: T.textSec, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 1 },
  heroBalance: { fontSize: 44, fontWeight: '900', color: T.green, letterSpacing: -1, marginBottom: 4 },
  heroUpdated: { fontSize: 11, color: T.textMuted, marginBottom: 20 },
  heroStatsRow: {
    flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center',
    width: '100%', paddingTop: 16, borderTopWidth: 1, borderTopColor: T.divider,
  },
  heroStatItem: { alignItems: 'center', gap: 4, flex: 1 },
  heroStatDivider: { width: 1, height: 36, backgroundColor: T.divider },
  heroStatValue: { fontSize: 15, fontWeight: '700', color: T.white },
  heroStatLabel: { fontSize: 10, color: T.textMuted, fontWeight: '500', textTransform: 'uppercase', letterSpacing: 0.5 },

  /* Glass Card */
  glassCard: {
    backgroundColor: T.glass,
    shadowColor: '#32325D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
    borderWidth: 1,
    borderColor: T.glassBorder,
    borderRadius: 24,
    marginHorizontal: 20,
    marginTop: 20,
    padding: 18,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: T.white, flex: 1 },
  cardSubtitle: { fontSize: 11, color: T.textMuted, fontWeight: '500' },

  /* Eligibility Badge */
  eligibilityBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, borderWidth: 1 },
  eligibleBadge: { backgroundColor: T.greenDim, borderColor: T.green + '40' },
  notEligibleBadge: { backgroundColor: T.goldDim, borderColor: T.gold + '40' },
  eligibilityText: { fontWeight: '700', fontSize: 11 },

  /* Progress */
  progressContainer: { marginBottom: 12 },
  progressLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressLabel: { fontSize: 11, color: T.textMuted },
  progressBarBg: { height: 8, backgroundColor: T.bgCard, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: T.green, borderRadius: 4 },
  withdrawInfo: { fontSize: 12, color: T.textSec, marginTop: 8, marginBottom: 16 },

  /* Withdraw Button */
  withdrawBtn: { borderRadius: 30, overflow: 'hidden', shadowColor: T.green, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 6 },
  withdrawBtnDisabled: { shadowOpacity: 0, elevation: 0 },
  withdrawGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 16 },
  withdrawBtnText: { fontWeight: '800', color: '#FFFFFF', fontSize: 16 },

  /* Section Title */
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#FFFFFF', marginLeft: 20, marginTop: 28, marginBottom: 14 },

  /* ── STATS GRID: outer wrapper + rows of 3 ── */
  statsGrid: {
    marginHorizontal: 20,
    gap: 10,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,                      // equal width in row
    backgroundColor: T.glass,
    shadowColor: '#32325D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    alignItems: 'center',
    gap: 6,
  },
  statIconWrap: {
    width: 42, height: 42, borderRadius: 21,
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 4,
  },
  statValue: { fontSize: 20, fontWeight: '800' },
  statLabel: { fontSize: 10, color: T.textMuted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.3, textAlign: 'center' },

  /* Pick history table */
  pickTableHeader: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 8, paddingHorizontal: 4,
    marginBottom: 4, borderBottomWidth: 1, borderBottomColor: T.divider,
  },
  pickHeaderText: { fontSize: 10, color: T.textMuted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  pickRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 12, paddingHorizontal: 4,
    borderBottomWidth: 1, borderBottomColor: T.divider,
  },
  pickRowAlt: { backgroundColor: 'rgba(255,255,255,0.015)', borderRadius: 10 },
  pickDate: { fontSize: 11, color: T.textSec, fontWeight: '500' },
  yourPickBadge: { backgroundColor: T.blueDim, borderWidth: 1, borderColor: T.blue + '40', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  yourPickText: { fontSize: 12, fontWeight: '700', color: T.blue },
  winnerBadge: { backgroundColor: T.bgCard, borderWidth: 1, borderColor: T.glassBorder, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  winnerBadgeActive: { backgroundColor: T.goldDim, borderColor: T.gold + '40' },
  winnerBadgeText: { fontSize: 12, fontWeight: '700', color: T.textMuted },
  resultChip: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 4, alignItems: 'center' },
  resultChipWin: { backgroundColor: T.greenDim },
  resultChipLoss: { backgroundColor: 'rgba(255,92,92,0.1)' },
  resultChipText: { fontSize: 10, fontWeight: '700' },
  pickPrize: { fontSize: 12, fontWeight: '700' },

  /* Withdrawal Row */
  withdrawalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: T.divider },
  withdrawalLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  withdrawalAmount: { fontSize: 15, fontWeight: '700', color: T.white },
  withdrawalDate: { fontSize: 11, color: T.textMuted, marginTop: 2 },

  /* Status Badges */
  statusBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  statusApproved: { backgroundColor: T.greenDim, borderColor: T.green + '40' },
  statusPending: { backgroundColor: T.goldDim, borderColor: T.gold + '40' },
  statusRejected: { backgroundColor: 'rgba(255,92,92,0.1)', borderColor: T.red + '40' },
  statusText: { fontWeight: '700', fontSize: 11 },

  /* Empty State */
  emptyState: { alignItems: 'center', paddingVertical: 28, gap: 6 },
  emptyTitle: { color: T.textSec, fontSize: 14, fontWeight: '600', marginTop: 4 },
  emptyText: { color: T.textMuted, fontSize: 12, textAlign: 'center' },

  /* Referral */
  refStatsRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around',
    backgroundColor: T.bgCard, borderRadius: 16, paddingVertical: 16,
    marginBottom: 16, borderWidth: 1, borderColor: T.glassBorder,
  },
  refStatItem: { alignItems: 'center', flex: 1, gap: 4 },
  refStatDivider: { width: 1, height: 32, backgroundColor: T.divider },
  refStatValue: { fontSize: 18, fontWeight: '800', color: T.white },
  refStatLabel: { fontSize: 10, color: T.textMuted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.3 },
  refCodeBox: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: T.bgCard, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14,
    borderWidth: 1, borderStyle: 'dashed', borderColor: T.purple + '40', marginBottom: 14,
  },
  refCodeLabel: { fontSize: 10, color: T.textMuted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  refCode: { fontSize: 18, fontWeight: '800', color: T.purple, letterSpacing: 2 },
  copyBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: T.purpleDim, justifyContent: 'center', alignItems: 'center' },
  waBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: 'rgba(37,211,102,0.1)', borderWidth: 1, borderColor: 'rgba(37,211,102,0.25)',
    borderRadius: 14, paddingVertical: 14,
  },
  waBtnText: { fontWeight: '700', color: '#25D366', fontSize: 14 },
});
