// app/winners/index.tsx
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import AuthService from '../../utils/auth';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import ApiService from '../../utils/api';

import { BASE_URL } from '@/constants/config';
import AppBackground from '@/components/ui/AppBackground';
import { TAB_BAR_SPACE } from '@/components/UserTabBar';
import { resetToLogin, goBack } from '@/utils/navigation';

import { localeOf, translate as tr, useT } from '@/i18n';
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
  gold: '#F5A524',
  goldDim: 'rgba(245,196,81,0.15)',
  red: '#F5365C',
  white: '#172B4D',
  textSec: '#525F7F',
  textMuted: '#8898AA',
  divider: '#EEF1F6',
};

export default function WinnersScreen() {
  const { t, lang } = useT();
  // ─── STATE (exactly as original) ────────────────────────
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [date, setDate] = useState(new Date());
  const [data, setData] = useState<any>(null);

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const numberScale = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(numberScale, {
        toValue: 1,
        friction: 6,
        tension: 80,
        useNativeDriver: true,
      }),
    ]).start();
  }, [data]);

  // ─── HELPERS (unchanged) ──────────────────────────────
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

  const formatDate = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  // ─── FETCH WINNERS (unchanged) ────────────────────────
  const fetchWinners = useCallback(async () => {
    setLoading(true);
    try {
      const dateStr = formatDate(date);
      const res = await ApiService.get(`/api/winners/day/?date=${dateStr}`);
      const json = await res.json();
      if (json.success) {
        setData(json);
      } else {
        Alert.alert(tr('common.error'), tr('win.loadFail'));
      }
    } catch (err: any) {
      if (err?.message === 'SESSION_EXPIRED') {
        resetToLogin();
        return;
      }
      console.error(err);
      Alert.alert(tr('common.error'), tr('common.networkError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [date]);

  useEffect(() => {
    fetchWinners();
  }, [fetchWinners]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchWinners();
  };

  // ─── DATE NAVIGATION (unchanged) ──────────────────────
  const changeDate = (days: number) => {
    const newDate = new Date(date);
    newDate.setDate(newDate.getDate() + days);
    setDate(newDate);
  };

  const displayDate = date.toLocaleDateString(localeOf(lang), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  // ─── LOADING STATE ────────────────────────────────────
  if (loading && !refreshing) {
    return (
      <View style={[styles.centered, { backgroundColor: T.bg }]}>
        <ActivityIndicator size="large" color={T.green} />
        <Text style={styles.loadingText}>{t('win.loading')}</Text>
      </View>
    );
  }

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
        {/* ── HEADER ───────────────────────────────────── */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => goBack('/dashboard')}>
            <Feather name="arrow-left" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerTextWrap}>
            <Text style={styles.headerTitle}>{t('win.title')}</Text>
            <Text style={styles.headerSub}>
              {t('win.subtitle')}
            </Text>
          </View>
        </View>

        {/* ── DATE NAVIGATION CARD ──────────────────────── */}
        <View style={styles.glassCard}>
          <View style={styles.dateNav}>
            <TouchableOpacity onPress={() => changeDate(-1)} style={styles.dateNavBtn}>
              <Feather name="chevron-left" size={22} color={T.white} />
            </TouchableOpacity>

            <View style={styles.dateChip}>
              <Feather name="calendar" size={15} color={T.green} style={{ marginRight: 6 }} />
              <Text style={styles.dateText}>{displayDate}</Text>
            </View>

            <TouchableOpacity onPress={() => changeDate(1)} style={styles.dateNavBtn}>
              <Feather name="chevron-right" size={22} color={T.white} />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── CONTENT ──────────────────────────────────── */}
        {data && data.winning_number ? (
          <>
            {/* Winning Number Hero Card */}
            <View style={styles.heroCard}>
              <LinearGradient
                colors={[T.goldDim, 'transparent']}
                style={styles.heroGlow}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
              >
                <Text style={styles.heroLabel}>{t('win.winningNumber')}</Text>
                <Animated.Text
                  style={[styles.heroNumber, { transform: [{ scale: numberScale }] }]}
                >
                  #{data.winning_number}
                </Animated.Text>
                <View style={styles.prizeRow}>
                  <View style={styles.prizeItem}>
                    <MaterialCommunityIcons name="trophy-outline" size={18} color={T.gold} />
                    <Text style={styles.prizeValue}>
                      ₹{Number(data.prize_pool || 0).toFixed(2)}
                    </Text>
                    <Text style={styles.prizeLabel}>{t('win.prizePool')}</Text>
                  </View>
                  <View style={styles.prizeDivider} />
                  <View style={styles.prizeItem}>
                    <Feather name="users" size={18} color={T.green} />
                    <Text style={styles.prizeValue}>{data.totals?.real_winners ?? 0}</Text>
                    <Text style={styles.prizeLabel}>{t('win.realWinners')}</Text>
                  </View>
                  <View style={styles.prizeDivider} />
                  <View style={styles.prizeItem}>
                    <Feather name="check-circle" size={18} color={T.green} />
                    <Text style={styles.prizeValue}>
                      ₹{Number(data.totals?.paid_to_players || 0).toFixed(2)}
                    </Text>
                    <Text style={styles.prizeLabel}>{t('win.paid')}</Text>
                  </View>
                </View>
              </LinearGradient>
            </View>

            {/* Winners List */}
            <Text style={styles.sectionTitle}>{t('tabs.winners')}</Text>
            {!data.totals?.real_winners ? (
              <View style={styles.noWinnerCard}>
                <View style={styles.noWinnerIcon}>
                  <MaterialCommunityIcons name="account-search-outline" size={28} color="#5E72E4" />
                </View>
                <Text style={styles.noWinnerTitle}>{t('win.noneTitle')}</Text>
                <Text style={styles.noWinnerText}>
                  {t('win.noneText', { n: data.winning_number })}
                </Text>
              </View>
            ) : null}
            {/* {data.totals?.generated_entries ? (
              <View style={styles.genNote}>
                <Feather name="info" size={14} color={T.textSec} />
                <Text style={styles.genNoteText}>
                  Entries marked “Dummy” are not real players and receive no money. Only real players are paid.
                </Text>
              </View>
            ) : null} */}
            {data.winners?.map((winner: any) => {
              const generated = winner.kind === 'generated';
              return (
              <Animated.View
                key={winner.key}
                style={[
                  styles.winnerCard,
                  generated && styles.winnerCardGenerated,
                  {
                    opacity: fadeAnim,
                    transform: [
                      {
                        translateY: fadeAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [20, 0],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View style={styles.winnerAvatar}>
                  <LinearGradient
                    colors={generated ? ['#ADB5BD', '#8898AA'] : [T.purple, T.blue]}
                    style={styles.avatarGradient}
                  >
                    <Text style={styles.avatarText}>
                      {winner.initials}
                    </Text>
                  </LinearGradient>
                  {!generated && winner.credited && (
                    <View style={styles.creditedDot} />
                  )}
                  {!generated && winner.rank ? (
                    <View style={[styles.rankBadge, winner.rank <= 3 && { backgroundColor: ['#F5A524', '#9AA6B8', '#C97A3D'][winner.rank - 1] }]}
                      accessibilityLabel={t('win.rankA11y', { n: winner.rank })}>
                      <Text style={styles.rankBadgeText}>{winner.rank}</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.winnerInfo}>
                  <Text style={[styles.winnerName, generated && { color: T.textSec }]} numberOfLines={1}>
                    {winner.name}
                  </Text>
                  <Text style={styles.winnerDetail} numberOfLines={1}>
                    {generated
                      ? `#${data.winning_number} • ₹${Number(winner.prize_amount).toFixed(2)} `
                      : `#${data.winning_number} • ₹${Number(winner.prize_amount).toFixed(2)}${winner.credited ? t('win.credited') : ''}`}
                  </Text>
                </View>

                <View style={[
                  styles.statusBadge,
                  generated ? styles.statusGenerated : winner.is_you ? styles.statusYou : styles.statusCredited,
                ]}>
                  <Text style={[
                    styles.statusText,
                    { color: generated ? T.textSec : winner.is_you ? T.purple : T.green },
                  ]}>
                    {generated ? 'Dummy' : winner.is_you ? t('win.you') : t('win.realPlayer')}
                  </Text>
                </View>
              </Animated.View>
              );
            })}
          </>
        ) : (
          /* ── EMPTY STATE ── */
          <View style={styles.emptyState}>
            <View style={styles.emptyIconWrap}>
              <MaterialCommunityIcons name="trophy-outline" size={48} color={T.textMuted} />
            </View>
            <Text style={styles.emptyTitle}>{t('win.notAnnounced')}</Text>
            <Text style={styles.emptySubtitle}>
              {t('win.notAnnouncedText')}
            </Text>
          </View>
        )}
      </Animated.View>
    </ScrollView>
    </AppBackground>
  );
}

// ─── STYLES ────────────────────────────────────────────────
const styles = StyleSheet.create({
  rankBadge: {
    position: 'absolute', top: -4, left: -4, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5,
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#5E72E4', borderWidth: 2, borderColor: '#FFFFFF',
  },
  rankBadgeText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' },
  container: { flex: 1, backgroundColor: "transparent" },
  content: { paddingBottom: TAB_BAR_SPACE },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: 'rgba(255,255,255,0.8)', fontSize: 14 },

  /* Header */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.12)',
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
    marginRight: 14,
  },
  headerTextWrap: { flex: 1 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#FFFFFF' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 4 },

  /* Glass Card */
  glassCard: {
    backgroundColor: T.glass,
    shadowColor: '#32325D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
    borderWidth: 1,
    borderColor: T.glassBorder,
    borderRadius: 24,
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 18,
  },

  /* Date Navigation */
  dateNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateNavBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: T.bgCard,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: T.glassBorder,
  },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: T.bgCard,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: T.green + '30',
  },
  dateText: { fontSize: 15, fontWeight: '700', color: T.white },

  /* Hero Card */
  heroCard: {
    marginHorizontal: 20,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: T.gold + '30',
    backgroundColor: T.glass,
    shadowColor: '#32325D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
    marginBottom: 28,
  },
  heroGlow: { padding: 24, alignItems: 'center' },
  heroLabel: {
    fontSize: 13,
    color: T.textSec,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 12,
  },
  heroNumber: {
    fontSize: 64,
    fontWeight: '900',
    color: T.gold,
    letterSpacing: -1,
    textShadowColor: T.gold,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 12,
  },
  prizeRow: {
    flexDirection: 'row',
    marginTop: 24,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: T.divider,
  },
  prizeItem: { alignItems: 'center', flex: 1 },
  prizeValue: { fontSize: 18, fontWeight: '800', color: T.white, marginTop: 6 },
  prizeLabel: { fontSize: 11, color: T.textMuted, marginTop: 4, fontWeight: '600' },
  prizeDivider: { width: 1, height: 30, backgroundColor: T.divider, marginHorizontal: 8 },

  /* Section Title */
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginLeft: 20,
    marginBottom: 16,
  },

  /* Winner Card */
  winnerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: T.glass,
    shadowColor: '#32325D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
    borderWidth: 1,
    borderColor: T.glassBorder,
    borderRadius: 20,
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 16,
  },
  winnerAvatar: {
    position: 'relative',
    marginRight: 14,
  },
  avatarGradient: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  creditedDot: {
    position: 'absolute',
    bottom: 0,
    right: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: T.green,
    borderWidth: 2,
    borderColor: T.bgCard,
  },
  winnerInfo: { flex: 1 },
  winnerName: { fontWeight: '700', fontSize: 15, color: T.white, marginBottom: 3 },
  winnerDetail: { fontSize: 13, color: T.textSec },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  statusCredited: {
    backgroundColor: T.greenDim,
    borderColor: T.green + '40',
  },
  statusPending: {
    backgroundColor: T.goldDim,
    borderColor: T.gold + '40',
  },
  statusGenerated: { backgroundColor: '#F1F3F5', borderColor: '#DEE2E6' },
  statusYou: { backgroundColor: 'rgba(94,114,228,0.12)', borderColor: T.purple + '40' },
  winnerCardGenerated: { backgroundColor: '#F7F8FA' },
  statusText: { fontWeight: '700', fontSize: 12 },
  methodText: { marginTop: 12, fontSize: 12, color: T.textMuted, fontWeight: '600' },
  genNote: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginHorizontal: 20, marginBottom: 12, padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.92)' },
  genNoteText: { flex: 1, fontSize: 12.5, color: T.textSec, lineHeight: 17 },

  /* Empty State */
  emptyState: { alignItems: 'center', marginTop: 40, paddingHorizontal: 40 },
  emptyIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: T.glass,
    shadowColor: '#32325D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8,
    borderWidth: 1,
    borderColor: T.glassBorder,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  noWinnerCard: { marginHorizontal: 20, marginBottom: 16, padding: 20, borderRadius: 18, alignItems: "center", backgroundColor: "#FFFFFF", shadowColor: "#32325D", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8 },
  noWinnerIcon: { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(94,114,228,0.12)" },
  noWinnerTitle: { color: "#172B4D", fontSize: 17, fontWeight: "900", marginTop: 12 },
  noWinnerText: { color: "#525F7F", fontSize: 13.5, textAlign: "center", lineHeight: 19, marginTop: 6 },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: T.white,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: T.textSec,
    textAlign: 'center',
    lineHeight: 20,
  },
});