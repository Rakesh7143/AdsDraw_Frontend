// app/wallet/index.tsx — the user's money: balance card, withdraw, payout tracker, earnings,
// stats, recent picks, payout history and invite card. Limits come from the server (app config).
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { Href, router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import AppBackground from '@/components/ui/AppBackground';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { TAB_BAR_SPACE } from '@/components/UserTabBar';
import { WEBSITE_URL } from '@/constants/config';
import ApiService from '@/utils/api';
import { AppConfig, getAppConfig } from '@/utils/appConfig';
import { resetToLogin } from '@/utils/navigation';

const FALLBACK_MIN_WITHDRAWAL = 300; // only until the server's setting loads

// ─── DESIGN TOKENS ─────────────────────────────────────────
const T = {
  card: '#FFFFFF',
  soft: '#F7FAFC',
  border: '#E9ECEF',
  divider: '#EEF1F6',
  title: '#172B4D',
  text: '#525F7F',
  muted: '#8898AA',
  green: '#2DCE89',
  greenDark: '#1A8F63',
  indigo: '#5E72E4',
  purple: '#825EE4',
  gold: '#F5A524',
  orange: '#FB6340',
  red: '#F5365C',
  blue: '#11CDEF',
};

const inr = (n: number, digits = 2) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

type Wallet = {
  available_balance: number;
  total_earnings: number;
  total_withdrawn: number;
  referral_earnings: number;
  pending_withdrawal: number;
  updated_at: string;
};
type Stats = { total_wins: number; total_losses: number; win_rate: number; current_streak: number; best_streak: number; total_picks: number };
type Withdrawal = { id: number; amount: number; status: string; date: string; paid_at?: string | null; proof_url?: string | null };
type Pick = { date: string; picked_number: number; winning_number: number | string; is_winner: boolean; prize_amount: number };

export default function WalletScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [wallet, setWallet] = useState<Wallet>({ available_balance: 0, total_earnings: 0, total_withdrawn: 0, referral_earnings: 0, pending_withdrawal: 0, updated_at: '' });
  const [stats, setStats] = useState<Stats>({ total_wins: 0, total_losses: 0, win_rate: 0, current_streak: 0, best_streak: 0, total_picks: 0 });
  const [picks, setPicks] = useState<Pick[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [referral, setReferral] = useState({ referral_code: '', referral_count: 0, referral_earnings: 0, earnings_per_referral: 10 });
  const [upi, setUpi] = useState<string | null>(null);
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  const [showAllPayouts, setShowAllPayouts] = useState(false);

  const fade = useRef(new Animated.Value(0)).current;
  const balanceAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const [shownBalance, setShownBalance] = useState(0);

  // ─── FETCH (all at once) ─────────────────────────────
  const fetchData = useCallback(async () => {
    const json = async (path: string) => {
      const r = await ApiService.get(path);
      return r.ok ? r.json() : null;
    };
    try {
      const [w, h, wd, ref, prof, conf] = await Promise.all([
        json('/api/wallet/'),
        json('/api/pick-history/'),
        json('/api/withdrawal-history/'),
        json('/api/referral-stats/'),
        json('/api/auth/profile/'),
        getAppConfig(),
      ]);
      if (w?.wallet) setWallet(w.wallet);
      if (w?.stats) setStats(w.stats);
      if (h) setPicks(h.pick_history || h || []);
      if (wd) setWithdrawals(wd.withdrawals || wd || []);
      if (ref?.referral) setReferral(ref.referral);
      if (prof?.user) setUpi(prof.user.upi_id || null);
      if (conf) setCfg(conf);
    } catch (err: any) {
      if (err?.message === 'SESSION_EXPIRED') {
        resetToLogin();
        return;
      }
      Alert.alert('Couldn’t load wallet', 'Check your connection and pull down to try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);
  const onRefresh = () => { setRefreshing(true); fetchData(); };

  const minW = Number(cfg?.rules?.min_withdrawal ?? FALLBACK_MIN_WITHDRAWAL) || FALLBACK_MIN_WITHDRAWAL;
  const balance = wallet.available_balance || 0;
  const pending = wallet.pending_withdrawal || 0;
  const eligible = balance >= minW;
  const progress = Math.min(1, balance / minW);
  const openPayout = withdrawals.find((w) => w.status === 'Pending' || w.status === 'Approved');

  // count-up balance + progress bar animation once data is in
  useEffect(() => {
    if (loading) return;
    Animated.timing(fade, { toValue: 1, duration: 450, useNativeDriver: true }).start();
    const id = balanceAnim.addListener(({ value }) => setShownBalance(value));
    Animated.timing(balanceAnim, { toValue: balance, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    Animated.timing(progressAnim, { toValue: progress, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => balanceAnim.removeListener(id);
  }, [loading, balance, progress, fade, balanceAnim, progressAnim]);

  // ─── WITHDRAW ────────────────────────────────────────
  const handleWithdraw = () => {
    if (openPayout) {
      Alert.alert('Withdrawal in progress', `Your ${inr(openPayout.amount)} withdrawal is still being processed. You can request another once it’s paid.`);
      return;
    }
    if (!eligible) {
      Alert.alert('Not yet', `You need ${inr(minW - balance)} more to reach the ${inr(minW, 0)} minimum.`);
      return;
    }
    if (!upi) {
      Alert.alert('Add your UPI ID', 'We send withdrawals to your UPI ID. Add it in your profile first.', [
        { text: 'Later', style: 'cancel' },
        { text: 'Add UPI ID', onPress: () => router.push('/profile' as Href) },
      ]);
      return;
    }
    Alert.alert('Confirm withdrawal', `Withdraw ${inr(balance)} to ${upi}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Withdraw',
        onPress: async () => {
          setWithdrawing(true);
          try {
            const res = await ApiService.post('/api/withdrawal/', { amount: balance, payment_method: 'upi' });
            const data = await res.json();
            if (res.ok) {
              Alert.alert('Request sent ✅', `${data.message || 'Withdrawal request submitted!'}\n\nWe’ll email you when it’s approved and paid.`);
              await fetchData();
            } else {
              Alert.alert('Couldn’t withdraw', data.error || 'Please try again.');
            }
          } catch (err: any) {
            if (err?.message === 'SESSION_EXPIRED') return resetToLogin();
            Alert.alert('Network error', 'Check your connection and try again.');
          } finally {
            setWithdrawing(false);
          }
        },
      },
    ]);
  };

  const copyCode = async () => {
    await Clipboard.setStringAsync(referral.referral_code);
    Alert.alert('Copied', `Code ${referral.referral_code} copied!`);
  };
  const bonus = Number(cfg?.rules?.referral?.signup_bonus ?? referral.earnings_per_referral) || 0;
  const inviteText = `Join me on Roz Pick! Use my code ${referral.referral_code} and get a bonus ₹${bonus.toFixed(0)}. ${WEBSITE_URL}`;

  // ─── LOADING ─────────────────────────────────────────
  if (loading) {
    return (
      <AppBackground>
        <ScreenHeader title="Wallet" subtitle="Your money & payouts" />
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#FFFFFF" />
          <Text style={styles.loadingText}>Loading your wallet…</Text>
        </View>
      </AppBackground>
    );
  }

  const prizeShare = wallet.total_earnings + wallet.referral_earnings > 0
    ? wallet.total_earnings / (wallet.total_earnings + wallet.referral_earnings) : 0;
  const payoutsShown = showAllPayouts ? withdrawals : withdrawals.slice(0, 4);

  return (
    <AppBackground>
      <ScrollView
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + 10 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FFFFFF" colors={[T.green]} />}
      >
        <ScreenHeader title="Wallet" subtitle="Your money & payouts" />
        <Animated.View style={[styles.body, { opacity: fade }]}>

          {/* ── BALANCE CARD ── */}
          <LinearGradient colors={['#0B6E4F', '#139A6B', '#2DCE89']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.balanceCard}>
            <View style={[styles.circle, { width: 230, height: 230, right: -80, top: -100 }]} />
            <View style={[styles.circle, { width: 140, height: 140, left: -50, bottom: -70 }]} />
            <View style={styles.cardTop}>
              <View style={styles.brandRow}>
                <View style={styles.chip}><MaterialCommunityIcons name="integrated-circuit-chip" size={20} color="#7A5A00" /></View>
                <Text style={styles.cardBrand}>Roz Pick Wallet</Text>
              </View>
              <View style={[styles.statusPill, { backgroundColor: openPayout ? 'rgba(255,214,102,0.25)' : eligible ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.15)' }]}>
                <Ionicons name={openPayout ? 'time' : eligible ? 'checkmark-circle' : 'lock-closed'} size={12} color="#FFFFFF" />
                <Text style={styles.statusPillText}>{openPayout ? 'Payout in progress' : eligible ? 'Ready to withdraw' : `${inr(minW - balance, 0)} to go`}</Text>
              </View>
            </View>

            <Text style={styles.balanceLabel}>AVAILABLE BALANCE</Text>
            <Text style={styles.balanceValue} numberOfLines={1} adjustsFontSizeToFit>{inr(shownBalance)}</Text>
            {pending > 0 ? <Text style={styles.balanceSub}>+ {inr(pending)} on its way to your UPI</Text> : null}

            {/* progress to minimum */}
            <View style={styles.cardProgress}>
              <View style={styles.cardTrack}>
                <Animated.View style={[styles.cardFill, { width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
              </View>
              <Text style={styles.cardProgressText}>{Math.round(progress * 100)}% of {inr(minW, 0)}</Text>
            </View>

            <View style={styles.cardBottom}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardSmallLabel}>PAID TO</Text>
                <Text style={styles.cardUpi} numberOfLines={1}>{upi || 'No UPI ID yet'}</Text>
              </View>
              <Pressable onPress={() => router.push('/profile' as Href)} style={({ pressed }) => [styles.upiBtn, pressed && { opacity: 0.8 }]}>
                <Feather name={upi ? 'edit-2' : 'plus'} size={13} color="#FFFFFF" />
                <Text style={styles.upiBtnText}>{upi ? 'Change' : 'Add UPI'}</Text>
              </Pressable>
            </View>
          </LinearGradient>

          {/* ── QUICK ACTIONS ── */}
          <View style={styles.actions}>
            <Action icon="bank-transfer-out" label="Withdraw" colors={eligible && !openPayout ? ['#2DCE89', '#1A8F63'] : ['#ADB5BD', '#8898AA']} onPress={handleWithdraw} />
            <Action icon="cash-check" label="Payouts" colors={['#5E72E4', '#825EE4']} onPress={() => router.push('/settings/payouts' as Href)} />
            <Action icon="gamepad-variant" label="Earn coins" colors={['#FB6340', '#F5A524']} onPress={() => router.push('/games' as Href)} />
            <Action icon="account-multiple-plus" label="Invite" colors={['#F5365C', '#F56036']} onPress={() => router.push('/referral' as Href)} />
          </View>

          {/* ── WITHDRAW / PAYOUT TRACKER ── */}
          {openPayout ? (
            <View style={styles.card}>
              <CardTitle icon="progress-clock" color={T.gold} title="Payout tracker" right={<Text style={styles.cardRight}>#{openPayout.id}</Text>} />
              <Text style={styles.trackerAmount}>{inr(openPayout.amount)}</Text>
              <Text style={styles.muted}>Requested {openPayout.date} · to {upi || 'your UPI'}</Text>
              <View style={styles.steps}>
                {['Requested', 'Approved', 'Paid'].map((step, i) => {
                  const reached = i === 0 || (i === 1 && openPayout.status === 'Approved');
                  const current = (i === 1 && openPayout.status === 'Pending') || (i === 2 && openPayout.status === 'Approved');
                  return (
                    <React.Fragment key={step}>
                      {i > 0 ? <View style={[styles.stepLine, reached && { backgroundColor: T.green }]} /> : null}
                      <View style={styles.step}>
                        <View style={[styles.stepDot, reached && styles.stepDotDone, current && styles.stepDotNow]}>
                          {reached ? <Feather name="check" size={12} color="#FFFFFF" /> : current ? <View style={styles.stepPulse} /> : null}
                        </View>
                        <Text style={[styles.stepText, (reached || current) && { color: T.title }]}>{step}</Text>
                      </View>
                    </React.Fragment>
                  );
                })}
              </View>
              <View style={styles.infoNote}>
                <Ionicons name="mail-outline" size={15} color={T.indigo} />
                <Text style={styles.infoNoteText}>Paid within {cfg?.support?.payout_sla_hours ?? 24} hours. We’ll email you at each step.</Text>
              </View>
            </View>
          ) : (
            <View style={styles.card}>
              <CardTitle icon="bank-transfer" color={T.green} title="Withdraw to UPI"
                right={<View style={[styles.badge, { backgroundColor: eligible ? 'rgba(45,206,137,0.14)' : 'rgba(245,165,36,0.14)' }]}>
                  <Text style={[styles.badgeText, { color: eligible ? T.greenDark : '#B7791F' }]}>{eligible ? 'Eligible' : 'Keep going'}</Text>
                </View>} />
              <View style={styles.withdrawRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.muted}>You can withdraw</Text>
                  <Text style={[styles.withdrawValue, { color: eligible ? T.greenDark : T.title }]}>{inr(eligible ? balance : 0)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.muted}>Minimum</Text>
                  <Text style={styles.withdrawMin}>{inr(minW, 0)}</Text>
                </View>
              </View>
              <View style={styles.track}>
                <Animated.View style={[styles.fill, { width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
              </View>
              <Text style={styles.hint}>
                {eligible ? '🎉 You’ve reached the minimum. Withdraw your full balance now.' : `Win draws, play games or invite friends to earn ${inr(minW - balance)} more.`}
              </Text>
              <Pressable onPress={handleWithdraw} disabled={withdrawing} style={({ pressed }) => [styles.bigBtn, pressed && { transform: [{ scale: 0.98 }] }]}>
                <LinearGradient colors={eligible ? ['#2DCE89', '#1A8F63'] : ['#E9ECEF', '#DEE2E6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.bigBtnInner}>
                  {withdrawing ? <ActivityIndicator color="#FFFFFF" /> : (
                    <>
                      <MaterialCommunityIcons name={eligible ? 'bank-transfer-out' : 'lock-outline'} size={20} color={eligible ? '#FFFFFF' : T.muted} />
                      <Text style={[styles.bigBtnText, !eligible && { color: T.muted }]}>{eligible ? `Withdraw ${inr(balance)}` : `Unlocks at ${inr(minW, 0)}`}</Text>
                    </>
                  )}
                </LinearGradient>
              </Pressable>
            </View>
          )}

          {/* ── EARNINGS BREAKDOWN ── */}
          <View style={styles.card}>
            <CardTitle icon="chart-donut" color={T.indigo} title="Your earnings" />
            <View style={styles.earnTotals}>
              <Metric label="Total earned" value={inr(wallet.total_earnings + wallet.referral_earnings, 0)} color={T.title} />
              <Metric label="Withdrawn" value={inr(wallet.total_withdrawn, 0)} color={T.indigo} />
              <Metric label="In wallet" value={inr(balance, 0)} color={T.greenDark} />
            </View>
            <View style={styles.splitBar}>
              <View style={{ flex: Math.max(prizeShare, 0.0001), backgroundColor: T.gold }} />
              <View style={{ flex: Math.max(1 - prizeShare, 0.0001), backgroundColor: T.purple }} />
            </View>
            <View style={styles.legend}>
              <Legend color={T.gold} label="Prizes & games" value={inr(wallet.total_earnings, 0)} />
              <Legend color={T.purple} label="Referrals" value={inr(wallet.referral_earnings, 0)} />
            </View>
          </View>

          {/* ── STATS ── */}
          <Text style={styles.sectionTitle}>Your game stats</Text>
          <View style={styles.statsGrid}>
            <Stat icon="trophy" color={T.gold} value={stats.total_wins} label="Wins" />
            <Stat icon="target" color={T.indigo} value={stats.total_picks} label="Picks" />
            <Stat icon="percent" color={T.green} value={`${stats.win_rate}%`} label="Win rate" />
            <Stat icon="fire" color={T.orange} value={stats.current_streak} label="Streak" />
            <Stat icon="star-four-points" color={T.purple} value={stats.best_streak} label="Best streak" />
            <Stat icon="close-circle-outline" color={T.red} value={stats.total_losses} label="Losses" />
          </View>

          {/* ── RECENT PICKS ── */}
          <View style={styles.card}>
            <CardTitle icon="history" color={T.indigo} title="Recent picks" right={<Text style={styles.cardRight}>Last {Math.min(5, picks.length)}</Text>} />
            {picks.length === 0 ? (
              <Empty icon="dice-multiple-outline" title="No picks yet" text="Pick a lucky number today — your results show up here." />
            ) : (
              picks.slice(0, 5).map((p, i, arr) => (
                <View key={`${p.date}-${p.picked_number}-${i}`} style={[styles.listRow, i < arr.length - 1 && styles.divider]}>
                  <LinearGradient colors={p.is_winner ? ['#F5A524', '#FB6340'] : ['#5E72E4', '#825EE4']} style={styles.ball}>
                    <Text style={styles.ballText}>{p.picked_number}</Text>
                  </LinearGradient>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{p.is_winner ? 'You won! 🏆' : p.winning_number === 'N/A' ? 'Waiting for result' : 'Not this time'}</Text>
                    <Text style={styles.muted}>{p.date} · lucky number {p.winning_number === 'N/A' ? '—' : `#${p.winning_number}`}</Text>
                  </View>
                  <Text style={[styles.rowAmount, { color: p.is_winner ? T.greenDark : T.muted }]}>{p.is_winner ? `+${inr(p.prize_amount, 0)}` : '—'}</Text>
                </View>
              ))
            )}
          </View>

          {/* ── PAYOUT HISTORY ── */}
          <View style={styles.card}>
            <CardTitle icon="bank-transfer-out" color={T.purple} title="Payout history" right={withdrawals.length ? <Text style={styles.cardRight}>{withdrawals.length} total</Text> : null} />
            {withdrawals.length === 0 ? (
              <Empty icon="bank-outline" title="No withdrawals yet" text={`Reach ${inr(minW, 0)} and withdraw straight to your UPI ID.`} />
            ) : (
              <>
                {payoutsShown.map((w, i) => {
                  const look = PAYOUT_LOOK[w.status] || PAYOUT_LOOK.Pending;
                  return (
                    <Pressable key={w.id} disabled={!w.proof_url} onPress={() => w.proof_url && Linking.openURL(w.proof_url)}
                      style={({ pressed }) => [styles.listRow, i < payoutsShown.length - 1 && styles.divider, pressed && { opacity: 0.7 }]}>
                      <View style={[styles.payIcon, { backgroundColor: look.bg }]}>
                        <Ionicons name={look.icon as any} size={18} color={look.fg} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>{inr(w.amount)}</Text>
                        <Text style={styles.muted}>{w.date}{w.proof_url ? ' · tap to see proof' : ''}</Text>
                      </View>
                      <View style={[styles.badge, { backgroundColor: look.bg }]}>
                        <Text style={[styles.badgeText, { color: look.fg }]}>{w.status}</Text>
                      </View>
                    </Pressable>
                  );
                })}
                {withdrawals.length > 4 ? (
                  <Pressable onPress={() => setShowAllPayouts((v) => !v)} style={styles.more}>
                    <Text style={styles.moreText}>{showAllPayouts ? 'Show less' : `Show all ${withdrawals.length}`}</Text>
                    <Feather name={showAllPayouts ? 'chevron-up' : 'chevron-down'} size={15} color={T.indigo} />
                  </Pressable>
                ) : null}
              </>
            )}
          </View>

          {/* ── INVITE CARD ── */}
          <LinearGradient colors={['#5E72E4', '#825EE4']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.inviteCard}>
            <View style={[styles.circle, { width: 170, height: 170, right: -60, top: -70 }]} />
            <View style={styles.inviteTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inviteKicker}>INVITE & EARN</Text>
                <Text style={styles.inviteTitle}>Get {inr(bonus, 0)} for every friend</Text>
                <Text style={styles.inviteSub}>{referral.referral_count} friend{referral.referral_count === 1 ? '' : 's'} joined · {inr(referral.referral_earnings, 0)} earned</Text>
              </View>
              <View style={styles.giftBubble}><Text style={{ fontSize: 26 }}>🎁</Text></View>
            </View>
            <Pressable onPress={copyCode} style={({ pressed }) => [styles.codeBox, pressed && { opacity: 0.85 }]}>
              <View>
                <Text style={styles.codeLabel}>YOUR CODE</Text>
                <Text style={styles.code}>{referral.referral_code || '—'}</Text>
              </View>
              <View style={styles.copyChip}>
                <Feather name="copy" size={14} color={T.indigo} />
                <Text style={styles.copyText}>Copy</Text>
              </View>
            </Pressable>
            <View style={styles.shareRow}>
              <Pressable onPress={() => Linking.openURL(`whatsapp://send?text=${encodeURIComponent(inviteText)}`).catch(() => Alert.alert('WhatsApp is not installed'))}
                style={({ pressed }) => [styles.shareBtn, { backgroundColor: '#25D366' }, pressed && { opacity: 0.85 }]}>
                <Ionicons name="logo-whatsapp" size={17} color="#FFFFFF" />
                <Text style={styles.shareText}>WhatsApp</Text>
              </Pressable>
              <Pressable onPress={() => Share.share({ message: inviteText })} style={({ pressed }) => [styles.shareBtn, { backgroundColor: 'rgba(255,255,255,0.2)' }, pressed && { opacity: 0.85 }]}>
                <Feather name="share-2" size={16} color="#FFFFFF" />
                <Text style={styles.shareText}>More apps</Text>
              </Pressable>
            </View>
          </LinearGradient>
        </Animated.View>
      </ScrollView>
    </AppBackground>
  );
}

const PAYOUT_LOOK: Record<string, { icon: string; fg: string; bg: string }> = {
  Paid: { icon: 'checkmark-done-circle', fg: '#1A8F63', bg: 'rgba(45,206,137,0.14)' },
  Approved: { icon: 'thumbs-up', fg: '#5E72E4', bg: 'rgba(94,114,228,0.12)' },
  Pending: { icon: 'time', fg: '#B7791F', bg: 'rgba(245,165,36,0.15)' },
  Rejected: { icon: 'close-circle', fg: '#C81E45', bg: 'rgba(245,54,92,0.12)' },
};

// ─── SMALL PIECES ─────────────────────────────────────
function Action({ icon, label, colors, onPress }: { icon: string; label: string; colors: [string, string]; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.action, pressed && { transform: [{ scale: 0.95 }] }]}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.actionIcon}>
        <MaterialCommunityIcons name={icon as any} size={24} color="#FFFFFF" />
      </LinearGradient>
      <Text style={styles.actionText} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

function CardTitle({ icon, color, title, right }: { icon: string; color: string; title: string; right?: React.ReactNode }) {
  return (
    <View style={styles.cardTitleRow}>
      <View style={[styles.cardTitleIcon, { backgroundColor: color + '1F' }]}>
        <MaterialCommunityIcons name={icon as any} size={18} color={color} />
      </View>
      <Text style={styles.cardTitle}>{title}</Text>
      {right}
    </View>
  );
}

function Metric({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={[styles.metricValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function Legend({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
      <Text style={styles.legendValue}>{value}</Text>
    </View>
  );
}

function Stat({ icon, color, value, label }: { icon: string; color: string; value: string | number; label: string }) {
  return (
    <View style={styles.stat}>
      <View style={[styles.statIcon, { backgroundColor: color + '1A' }]}>
        <MaterialCommunityIcons name={icon as any} size={20} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Empty({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}><MaterialCommunityIcons name={icon as any} size={28} color={T.indigo} /></View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

// ─── STYLES ──────────────────────────────────────────
const SHADOW = { shadowColor: '#32325D', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.14, shadowRadius: 18, elevation: 6 };

const styles = StyleSheet.create({
  body: { paddingHorizontal: 18, paddingTop: 6 },
  loadingBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingBottom: TAB_BAR_SPACE },
  loadingText: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '600' },
  circle: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' },

  /* balance card */
  balanceCard: { borderRadius: 26, padding: 20, overflow: 'hidden', ...SHADOW, shadowColor: '#0B6E4F', shadowOpacity: 0.35 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chip: { width: 34, height: 26, borderRadius: 6, backgroundColor: '#F5D77A', alignItems: 'center', justifyContent: 'center' },
  cardBrand: { color: 'rgba(255,255,255,0.95)', fontSize: 13, fontWeight: '800', letterSpacing: 0.4 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14 },
  statusPillText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  balanceLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '900', letterSpacing: 1.2, marginTop: 22 },
  balanceValue: { color: '#FFFFFF', fontSize: 42, fontWeight: '900', letterSpacing: -0.5, marginTop: 2 },
  balanceSub: { color: '#FFF3C4', fontSize: 12.5, fontWeight: '700', marginTop: 2 },
  cardProgress: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  cardTrack: { flex: 1, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  cardFill: { height: 7, borderRadius: 4, backgroundColor: '#FFFFFF' },
  cardProgressText: { color: 'rgba(255,255,255,0.9)', fontSize: 11.5, fontWeight: '800' },
  cardBottom: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.22)' },
  cardSmallLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  cardUpi: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', marginTop: 2, letterSpacing: 0.3 },
  upiBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  upiBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },

  /* quick actions */
  actions: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: T.card, borderRadius: 22, paddingVertical: 14, paddingHorizontal: 8, marginTop: 14, ...SHADOW },
  action: { flex: 1, alignItems: 'center', gap: 7 },
  actionIcon: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: T.title, fontSize: 12, fontWeight: '800' },

  /* cards */
  card: { backgroundColor: T.card, borderRadius: 22, padding: 18, marginTop: 14, ...SHADOW },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  cardTitleIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { flex: 1, color: T.title, fontSize: 16, fontWeight: '900' },
  cardRight: { color: T.muted, fontSize: 12, fontWeight: '700' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeText: { fontSize: 11.5, fontWeight: '900' },
  muted: { color: T.muted, fontSize: 12, marginTop: 1 },
  hint: { color: T.text, fontSize: 12.5, marginTop: 10, lineHeight: 18 },

  /* withdraw */
  withdrawRow: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 12 },
  withdrawValue: { fontSize: 26, fontWeight: '900', marginTop: 2 },
  withdrawMin: { color: T.title, fontSize: 16, fontWeight: '800', marginTop: 2 },
  track: { height: 9, borderRadius: 5, backgroundColor: '#EEF1F6', overflow: 'hidden' },
  fill: { height: 9, borderRadius: 5, backgroundColor: T.green },
  bigBtn: { marginTop: 16, borderRadius: 16, overflow: 'hidden' },
  bigBtnInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 15 },
  bigBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },

  /* tracker */
  trackerAmount: { color: T.title, fontSize: 28, fontWeight: '900' },
  steps: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 18, marginBottom: 6 },
  step: { alignItems: 'center', width: 74 },
  stepLine: { flex: 1, height: 3, borderRadius: 2, backgroundColor: '#E9ECEF', marginTop: 11 },
  stepDot: { width: 25, height: 25, borderRadius: 13, borderWidth: 2, borderColor: '#DEE2E6', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  stepDotDone: { backgroundColor: T.green, borderColor: T.green },
  stepDotNow: { borderColor: T.gold },
  stepPulse: { width: 9, height: 9, borderRadius: 5, backgroundColor: T.gold },
  stepText: { color: T.muted, fontSize: 11.5, fontWeight: '800', marginTop: 6 },
  infoNote: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, padding: 11, borderRadius: 12, backgroundColor: 'rgba(94,114,228,0.08)' },
  infoNoteText: { flex: 1, color: T.text, fontSize: 12, fontWeight: '600' },

  /* earnings */
  earnTotals: { flexDirection: 'row', gap: 10 },
  metricValue: { fontSize: 19, fontWeight: '900' },
  metricLabel: { color: T.muted, fontSize: 10.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 2 },
  splitBar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', marginTop: 16, gap: 3 },
  legend: { marginTop: 12, gap: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { flex: 1, color: T.text, fontSize: 13, fontWeight: '600' },
  legendValue: { color: T.title, fontSize: 13.5, fontWeight: '900' },

  /* stats */
  sectionTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', marginTop: 24, marginBottom: 12, marginLeft: 2 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  stat: { width: '31%', backgroundColor: T.card, borderRadius: 18, paddingVertical: 14, alignItems: 'center', ...SHADOW },
  statIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  statValue: { color: T.title, fontSize: 19, fontWeight: '900' },
  statLabel: { color: T.muted, fontSize: 10.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.3, marginTop: 2 },

  /* lists */
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: T.divider },
  ball: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  ballText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  rowTitle: { color: T.title, fontSize: 14.5, fontWeight: '800' },
  rowAmount: { fontSize: 15, fontWeight: '900' },
  payIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingTop: 12, marginTop: 4, borderTopWidth: 1, borderTopColor: T.divider },
  moreText: { color: T.indigo, fontSize: 13, fontWeight: '800' },
  empty: { alignItems: 'center', paddingVertical: 14, gap: 4 },
  emptyIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: 'rgba(94,114,228,0.1)', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  emptyTitle: { color: T.title, fontSize: 14.5, fontWeight: '800' },
  emptyText: { color: T.muted, fontSize: 12.5, textAlign: 'center', paddingHorizontal: 14 },

  /* invite */
  inviteCard: { borderRadius: 24, padding: 18, marginTop: 14, overflow: 'hidden', ...SHADOW, shadowColor: '#5E72E4', shadowOpacity: 0.35 },
  inviteTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  inviteKicker: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  inviteTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '900', marginTop: 4 },
  inviteSub: { color: 'rgba(255,255,255,0.88)', fontSize: 12.5, fontWeight: '600', marginTop: 3 },
  giftBubble: { width: 54, height: 54, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  codeBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, padding: 14, borderRadius: 16, backgroundColor: '#FFFFFF' },
  codeLabel: { color: T.muted, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  code: { color: T.title, fontSize: 21, fontWeight: '900', letterSpacing: 2.5, marginTop: 2 },
  copyChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 12, backgroundColor: 'rgba(94,114,228,0.1)' },
  copyText: { color: T.indigo, fontSize: 12.5, fontWeight: '900' },
  shareRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  shareBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 13, borderRadius: 14 },
  shareText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
});
