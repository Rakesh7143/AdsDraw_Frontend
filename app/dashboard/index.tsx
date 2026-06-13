// app/dashboard/index.tsx
import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Dimensions,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { WebView } from "react-native-webview";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Colors from "../../constants/colors";

const BASE_URL = "http://10.176.157.57:8000";
const ADSTERRA_URL =
  "https://www.effectivecpmnetwork.com/mbr662pg?key=da5ea0b2f2e8ff55604984e449467343";

export default function DashboardScreen() {
  // User data state
  const [userName, setUserName] = useState("Rahul");
  const [walletBalance, setWalletBalance] = useState(125.6);
  const [totalEarnings, setTotalEarnings] = useState(3840);
  const [streak, setStreak] = useState(12);
  const [todayPick, setTodayPick] = useState<number | null>(42);
  const [previousWinning, setPreviousWinning] = useState(67);
  const [entryStatus, setEntryStatus] = useState<"submitted" | "pending" | "not_played">("submitted");
  const [isEligible, setIsEligible] = useState(true);
  const [refCode, setRefCode] = useState("RAHULX42AD");
  const [refEarnings, setRefEarnings] = useState(60);
  const [refCount, setRefCount] = useState(12);

  // Ad modal
  const [adModalVisible, setAdModalVisible] = useState(false);
  const [adCountdown, setAdCountdown] = useState(30);
  const [adCompleted, setAdCompleted] = useState(false);
  const [adLoading, setAdLoading] = useState(true);

  // Fetch user data from backend
  const fetchDashboardData = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem("accessToken");
      if (!token) {
        router.replace("/auth/login");
        return;
      }

      // Fetch wallet data
      const walletRes = await fetch(`${BASE_URL}/api/wallet/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const walletData = await walletRes.json();
      if (walletData.success) {
        setWalletBalance(walletData.wallet.available_balance);
        setTotalEarnings(walletData.wallet.total_earnings);
        setStreak(walletData.stats.current_streak);
        // set entry status etc. from other endpoints if available
      }

      // Fetch user profile
      const profileRes = await fetch(`${BASE_URL}/api/auth/profile/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const profileData = await profileRes.json();
      if (profileData.status === "success") {
        const user = profileData.user;
        setUserName(user.first_name || user.username);
        setRefCode(user.referral_id);
        // Referral data could be fetched from /api/referral-stats/
      }
    } catch (error) {
      console.log("Fetch error", error);
      // Fallback to mock data if backend unreachable
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Ad modal handlers
  const openAdModal = () => {
    setAdModalVisible(true);
    setAdCountdown(30);
    setAdCompleted(false);
    setAdLoading(true);
  };

  const handleAdLoadEnd = () => {
    setAdLoading(false);
    // Start countdown only after load
    const timer = setInterval(() => {
      setAdCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleAdComplete();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleAdComplete = () => {
    setAdCompleted(true);
    setAdModalVisible(false);
    // Here you would call an API to record ad watch
    Alert.alert("Ad Completed", "You can now pick your lucky number!");
    // Optionally mark eligibility
    setEntryStatus("submitted");
  };

  const closeAdModal = () => {
    setAdModalVisible(false);
  };

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Dashboard Header */}
        <View style={styles.header}>
          <Text style={styles.welcomeText}>
            Welcome back, <Text style={styles.nameHighlight}>{userName}</Text> 👋
          </Text>
          <Text style={styles.subtitle}>Your daily prediction awaits — today could be your lucky day!</Text>
          <View style={styles.statRow}>
            <LinearGradient colors={["#FFFBEB", "#FFF7ED"]} style={[styles.statCard, styles.prizeCard]}>
              <Text style={styles.statIcon}>🏅</Text>
              <Text style={styles.statLabel}>Prize Pool</Text>
              <Text style={styles.statValueGold}>₹15,000</Text>
            </LinearGradient>
            <LinearGradient colors={["#FFF7ED", "#FFF1F2"]} style={[styles.statCard, styles.streakCard]}>
              <Text style={styles.statIcon}>🔥</Text>
              <Text style={styles.statLabel}>Streak</Text>
              <Text style={styles.statValueStreak}>{streak} Days</Text>
            </LinearGradient>
            <View style={[styles.statCard, styles.walletCard]}>
              <Text style={styles.statIcon}>💰</Text>
              <Text style={styles.statLabel}>Balance</Text>
              <Text style={styles.statValuePurple}>₹{walletBalance.toFixed(2)}</Text>
            </View>
          </View>
        </View>

        {/* Info Row */}
        <View style={styles.infoRow}>
          <InfoCard label="Previous Winning Number" value={`#${previousWinning}`} sub="Sensex Close • Verified ✓" />
          <InfoCard label="Today's Selection" value={todayPick ? `#${todayPick}` : "—"} sub="Lucky number" />
          <InfoCard label="Entry Status">
            <View style={[styles.statusBadge, entryStatus === "submitted" ? styles.badgeSuccess : styles.badgePending]}>
              <Text style={styles.statusText}>
                {entryStatus === "submitted" ? "✅ Submitted" : "⏳ Pending"}
              </Text>
            </View>
          </InfoCard>
        </View>

        {/* CTA Buttons */}
        <View style={styles.ctaRow}>
          <TouchableOpacity activeOpacity={0.8} onPress={openAdModal}>
            <LinearGradient colors={["#FBBF24", "#F59E0B"]} style={styles.ctaButton}>
              <Text style={styles.ctaButtonText}>👀 Watch Ad & Play Now</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={0.8} onPress={() => router.push("/draw")}>
            <LinearGradient colors={["#6C63FF", "#8B5CF6"]} style={styles.ctaButton}>
              <Text style={styles.ctaButtonTextLight}>🎯 Pick Number</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>⚡ Quick Actions</Text>
        <View style={styles.quickActionsGrid}>
          <QuickAction icon="🎬" title="Watch Ads" desc="Unlock entry" onPress={openAdModal} />
          <QuickAction icon="🎯" title="Pick Number" desc="Choose 1–99" onPress={() => router.push("/draw")} />
          <QuickAction icon="💰" title="Wallet" desc={`₹${walletBalance.toFixed(0)}`} onPress={() => router.push("/wallet")} />
          <QuickAction icon="🏦" title="Withdraw" desc="Min ₹299" onPress={() => router.push("/wallet")} />
          <QuickAction icon="👥" title="Refer Friends" desc="Earn ₹5" onPress={() => router.push("/referral")} />
          <QuickAction icon="🏆" title="Winners" desc="Recent wins" onPress={() => router.push("/winners")} />
        </View>

        {/* Wallet & Streak & Referral Cards */}
        <View style={styles.cardsGrid}>
          <View style={styles.dashCard}>
            <Text style={styles.cardTitle}>💰 Wallet Overview</Text>
            <Text style={styles.balanceAmount}>₹{walletBalance.toFixed(2)}</Text>
            <Text style={styles.totalEarned}>Total Earned: ₹{totalEarnings}</Text>
            <ProgressBar label="Withdrawal Progress" current={walletBalance} max={299} color="#6C63FF" />
            <TouchableOpacity style={styles.cardButton} onPress={() => router.push("/wallet")}>
              <Text style={styles.cardButtonText}>Withdraw Now →</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.dashCard}>
            <Text style={styles.cardTitle}>🔥 Streak Progress</Text>
            <Text style={styles.streakIcon}>🔥</Text>
            <Text style={styles.streakText}>{streak}-Day Streak Active!</Text>
            <ProgressBar label="Next: 14 Days (3 Picks)" current={streak} max={14} color="#F97316" />
            <Text style={styles.streakHint}>2 days until extra pick unlock 🎁</Text>
          </View>
          <View style={styles.dashCard}>
            <Text style={styles.cardTitle}>👥 Referral Earnings</Text>
            <View style={styles.refCodeBox}>
              <Text style={styles.refCode}>{refCode}</Text>
              <TouchableOpacity onPress={() => {}} style={styles.copyBtn}>
                <Text style={styles.copyBtnText}>📋 Copy</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.refStats}>👥 {refCount} Referrals | 💵 ₹{refEarnings} Earned</Text>
            <TouchableOpacity style={styles.waButton} onPress={() => {}}>
              <Text style={styles.waButtonText}>💬 Share on WhatsApp</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Recent Winners & More */}
        <View style={styles.cardsGrid}>
          <View style={styles.dashCard}>
            <Text style={styles.cardTitle}>🏆 Recent Winners</Text>
            <WinnerRow initials="AK" name="Amit K." number={67} amount={2100} />
            <WinnerRow initials="PM" name="Priya M." number={42} amount={890} />
            <WinnerRow initials="SD" name="Sneha D." number={15} amount={1450} />
          </View>
          <View style={styles.dashCard}>
            <Text style={styles.cardTitle}>📋 Results History</Text>
            <View style={styles.resultChips}>
              {[
                { day: "Mon", num: 67, source: "Sensex" },
                { day: "Tue", num: 42, source: "Sensex" },
                { day: "Wed", num: 89, source: "Sensex" },
                { day: "Thu", num: 15, source: "Sensex" },
                { day: "Fri", num: 33, source: "Sensex" },
                { day: "Sat", num: 7, source: "IPL" },
                { day: "Sun", num: 91, source: "BTC" },
              ].map((item, idx) => (
                <View key={idx} style={styles.resultChip}>
                  <Text style={styles.chipText}>{item.day}</Text>
                  <Text style={styles.chipNum}>#{item.num}</Text>
                  <Text style={styles.chipSource}>{item.source}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Lucky Numbers & Daily Rewards */}
        <View style={styles.cardsGrid}>
          <View style={styles.dashCard}>
            <Text style={styles.cardTitle}>🍀 Lucky Number Suggestions</Text>
            <View style={styles.luckyNumbersRow}>
              {[7, 23, 42, 56, 88, 91].map((num) => (
                <TouchableOpacity key={num} style={styles.luckyChip} onPress={() => setTodayPick(num)}>
                  <Text style={styles.luckyChipText}>{num}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={styles.dashCard}>
            <Text style={styles.cardTitle}>🎁 Daily Rewards</Text>
            <View style={styles.rewardsRow}>
              <View style={styles.rewardItem}><Text style={styles.rewardEmoji}>🎟️</Text><Text>Bonus Pick</Text></View>
              <View style={styles.rewardItem}><Text style={styles.rewardEmoji}>🪙</Text><Text>₹2 Bonus</Text></View>
              <View style={styles.rewardItem}><Text style={styles.rewardEmoji}>⭐</Text><Text>Streak Shield</Text></View>
            </View>
            <TouchableOpacity style={styles.claimButton}>
              <Text style={styles.claimButtonText}>Claim Daily Reward</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Premium Banner */}
        <LinearGradient colors={["#EEF2FF", "#F5F3FF"]} style={styles.premiumBanner}>
          <View>
            <View style={styles.premiumBadge}>
              <Text style={styles.premiumBadgeText}>👑 PREMIUM</Text>
            </View>
            <Text style={styles.premiumTitle}>Unlock the Full AdDraw Experience</Text>
            <Text style={styles.premiumDesc}>3 picks/day • ₹99 min withdrawal • Ad-free browsing</Text>
          </View>
          <TouchableOpacity style={styles.upgradeButton}>
            <Text style={styles.upgradeButtonText}>Upgrade Now — ₹99/mo</Text>
          </TouchableOpacity>
        </LinearGradient>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Bottom Navigation (simplified) */}
      <View style={styles.bottomNav}>
        <TabItem icon="📊" label="Home" active />
        <TabItem icon="🎬" label="Ads" onPress={openAdModal} />
        <TouchableOpacity style={styles.centerTab} onPress={openAdModal}>
          <LinearGradient colors={["#FBBF24", "#F59E0B"]} style={styles.centerTabGradient}>
            <Text style={styles.centerTabIcon}>🎯</Text>
          </LinearGradient>
        </TouchableOpacity>
        <TabItem icon="💰" label="Wallet" onPress={() => router.push("/wallet")} />
        <TabItem icon="👤" label="Profile" />
      </View>

      {/* Ad Modal */}
      <Modal visible={adModalVisible} animationType="slide" onRequestClose={closeAdModal}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Watch Advertisement</Text>
            <TouchableOpacity onPress={closeAdModal}>
              <Text style={styles.modalCloseBtn}>✕</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.webviewContainer}>
            <WebView
              source={{ uri: ADSTERRA_URL }}
              onLoadEnd={handleAdLoadEnd}
              javaScriptEnabled
              domStorageEnabled
            />
            {adLoading && (
              <ActivityIndicator size="large" color={Colors.primary} style={styles.webviewLoader} />
            )}
          </View>
          <View style={styles.modalFooter}>
            <Text style={styles.countdownText}>⏳ {adCountdown}s remaining</Text>
            <TouchableOpacity style={styles.markDoneBtn} onPress={handleAdComplete}>
              <Text style={styles.markDoneBtnText}>✅ Mark Ad as Watched</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// Reusable Components

function InfoCard({ label, value, sub, children }: any) {
  return (
    <View style={styles.infoCard}>
      <Text style={styles.infoLabel}>{label}</Text>
      {children ? children : <Text style={styles.infoValue}>{value}</Text>}
      {sub && <Text style={styles.infoSub}>{sub}</Text>}
    </View>
  );
}

function QuickAction({ icon, title, desc, onPress }: any) {
  return (
    <TouchableOpacity style={styles.qaCard} onPress={onPress}>
      <Text style={styles.qaIcon}>{icon}</Text>
      <Text style={styles.qaTitle}>{title}</Text>
      <Text style={styles.qaDesc}>{desc}</Text>
    </TouchableOpacity>
  );
}

function ProgressBar({ label, current, max, color }: any) {
  const percent = Math.min((current / max) * 100, 100);
  return (
    <View style={styles.progressContainer}>
      <View style={styles.progressLabelRow}>
        <Text style={styles.progressLabel}>{label}</Text>
        <Text style={styles.progressLabel}>{current}/{max}</Text>
      </View>
      <View style={styles.progressBarBg}>
        <View style={[styles.progressFill, { width: `${percent}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

function WinnerRow({ initials, name, number, amount }: any) {
  return (
    <View style={styles.winnerRow}>
      <View style={styles.wAvatar}>
        <Text style={styles.wAvatarText}>{initials}</Text>
      </View>
      <View style={styles.wInfo}>
        <Text style={styles.wName}>{name}</Text>
        <Text style={styles.wNum}>Winning #{number}</Text>
      </View>
      <Text style={styles.wAmount}>+₹{amount}</Text>
    </View>
  );
}

function TabItem({ icon, label, active, onPress }: any) {
  return (
    <TouchableOpacity style={styles.tabItem} onPress={onPress}>
      <Text style={[styles.tabIcon, active && { color: Colors.primary }]}>{icon}</Text>
      <Text style={[styles.tabLabel, active && { color: Colors.primary }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    padding: 20,
    paddingTop: 50,
  },
  welcomeText: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1E293B",
  },
  nameHighlight: {
    color: Colors.primary,
  },
  subtitle: {
    color: "#64748B",
    marginTop: 4,
  },
  statRow: {
    flexDirection: "row",
    marginTop: 20,
    gap: 10,
  },
  statCard: {
    flex: 1,
    padding: 15,
    borderRadius: 16,
    alignItems: "center",
    borderWidth: 1,
  },
  prizeCard: {
    borderColor: "#FDE68A",
  },
  streakCard: {
    borderColor: "#FECACA",
  },
  walletCard: {
    backgroundColor: "#fff",
    borderColor: "#E2E8F0",
  },
  statIcon: {
    fontSize: 20,
  },
  statLabel: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "600",
    textTransform: "uppercase",
    marginTop: 4,
  },
  statValueGold: {
    fontSize: 18,
    fontWeight: "700",
    color: "#B45309",
  },
  statValueStreak: {
    fontSize: 18,
    fontWeight: "700",
    color: "#F97316",
  },
  statValuePurple: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.primary,
  },
  infoRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 10,
  },
  infoCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  infoLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  infoValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1E293B",
    marginTop: 4,
  },
  infoSub: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 4,
  },
  statusBadge: {
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    alignSelf: "flex-start",
  },
  badgeSuccess: {
    backgroundColor: "#DCFCE7",
  },
  badgePending: {
    backgroundColor: "#FEF3C7",
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#15803D",
  },
  ctaRow: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginTop: 20,
    gap: 10,
  },
  ctaButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  ctaButtonText: {
    fontWeight: "700",
    fontSize: 15,
    color: "#1E293B",
  },
  ctaButtonTextLight: {
    fontWeight: "700",
    fontSize: 15,
    color: "#fff",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginHorizontal: 20,
    marginTop: 25,
    marginBottom: 10,
  },
  quickActionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: 20,
    gap: 10,
  },
  qaCard: {
    width: "30%",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 15,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 10,
  },
  qaIcon: {
    fontSize: 24,
  },
  qaTitle: {
    fontWeight: "600",
    fontSize: 13,
    marginTop: 6,
  },
  qaDesc: {
    fontSize: 10,
    color: "#94A3B8",
    marginTop: 2,
  },
  cardsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: 20,
    gap: 12,
    marginTop: 10,
  },
  dashCard: {
    width: "47%",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 12,
  },
  cardTitle: {
    fontWeight: "700",
    fontSize: 15,
    marginBottom: 10,
  },
  balanceAmount: {
    fontSize: 28,
    fontWeight: "800",
    color: Colors.primary,
  },
  totalEarned: {
    fontSize: 12,
    color: "#94A3B8",
  },
  progressContainer: {
    marginVertical: 10,
  },
  progressLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  progressLabel: {
    fontSize: 11,
    color: "#64748B",
  },
  progressBarBg: {
    height: 6,
    backgroundColor: "#F1F5F9",
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
  },
  cardButton: {
    backgroundColor: "#F5F3FF",
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  cardButtonText: {
    fontWeight: "600",
    color: Colors.primary,
    fontSize: 13,
  },
  streakIcon: {
    fontSize: 40,
    textAlign: "center",
  },
  streakText: {
    fontWeight: "700",
    textAlign: "center",
    marginVertical: 5,
  },
  streakHint: {
    fontSize: 11,
    color: "#94A3B8",
    textAlign: "center",
    marginTop: 5,
  },
  refCodeBox: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#F8FAFC",
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#E2E8F0",
    marginBottom: 10,
  },
  refCode: {
    fontFamily: "monospace",
    fontWeight: "700",
    color: Colors.primary,
  },
  copyBtn: {
    backgroundColor: "#EDE9FE",
    paddingHorizontal: 10,
    borderRadius: 4,
  },
  copyBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.primary,
  },
  refStats: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 10,
  },
  waButton: {
    backgroundColor: "#DCFCE7",
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
  },
  waButtonText: {
    fontWeight: "600",
    color: "#15803D",
    fontSize: 13,
  },
  winnerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    gap: 10,
  },
  wAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  wAvatarText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 12,
  },
  wInfo: {
    flex: 1,
  },
  wName: {
    fontWeight: "600",
    fontSize: 13,
  },
  wNum: {
    fontSize: 11,
    color: "#94A3B8",
  },
  wAmount: {
    fontWeight: "700",
    color: "#22C55E",
    fontSize: 14,
  },
  resultChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  resultChip: {
    backgroundColor: "#F8FAFC",
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  chipText: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "500",
  },
  chipNum: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.primary,
  },
  chipSource: {
    fontSize: 10,
    color: "#94A3B8",
  },
  luckyNumbersRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  luckyChip: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FEF3C7",
    borderWidth: 2,
    borderColor: "#FDE68A",
    justifyContent: "center",
    alignItems: "center",
  },
  luckyChipText: {
    fontWeight: "700",
    color: "#92400E",
  },
  rewardsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: 15,
  },
  rewardItem: {
    alignItems: "center",
  },
  rewardEmoji: {
    fontSize: 24,
  },
  claimButton: {
    backgroundColor: "#F5F3FF",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  claimButtonText: {
    fontWeight: "600",
    color: Colors.primary,
  },
  premiumBanner: {
    margin: 20,
    borderRadius: 20,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 2,
    borderColor: "#DDD6FE",
  },
  premiumBadge: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    alignSelf: "flex-start",
    marginBottom: 8,
  },
  premiumBadgeText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 12,
  },
  premiumTitle: {
    fontWeight: "700",
    fontSize: 16,
    marginBottom: 4,
  },
  premiumDesc: {
    fontSize: 12,
    color: "#64748B",
  },
  upgradeButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
  },
  upgradeButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 14,
  },
  bottomNav: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.9)",
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    paddingBottom: 20,
    paddingTop: 10,
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  tabItem: {
    alignItems: "center",
  },
  tabIcon: {
    fontSize: 22,
    color: "#94A3B8",
  },
  tabLabel: {
    fontSize: 10,
    color: "#94A3B8",
    fontWeight: "500",
  },
  centerTab: {
    position: "relative",
    top: -15,
  },
  centerTabGradient: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#FBBF24",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  centerTabIcon: {
    fontSize: 24,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "#fff",
    paddingTop: 50,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderColor: "#E2E8F0",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  modalCloseBtn: {
    fontSize: 22,
    color: "#64748B",
  },
  webviewContainer: {
    flex: 1,
    position: "relative",
  },
  webviewLoader: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginLeft: -15,
    marginTop: -15,
  },
  modalFooter: {
    padding: 20,
    borderTopWidth: 1,
    borderColor: "#E2E8F0",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  countdownText: {
    fontSize: 16,
    fontWeight: "600",
    color: Colors.primary,
  },
  markDoneBtn: {
    backgroundColor: "#FBBF24",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 30,
  },
  markDoneBtnText: {
    fontWeight: "700",
    color: "#1E293B",
  },
});
