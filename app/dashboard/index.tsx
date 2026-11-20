// screens/DashboardScreen.tsx
// UI REDESIGN + AdMob Rewarded Ad integration. Adsterra/WebView ad flow fully removed.

import { LinearGradient } from "expo-linear-gradient";
import { Href, router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    Linking,
    Modal,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    Pressable,
    View,
} from "react-native";
import ApiService from '../../utils/api';
import {
    AdEventType,
    RewardedAd,
    RewardedAdEventType,
    TestIds,
} from 'react-native-google-mobile-ads';
import SpinWheelModal from '../../components/SpinWheelModal';
import { markAdShown, useAutoAdBlock } from '@/utils/autoInterstitial';
import AuthService from "../../utils/auth";

import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// The dashboard uses its built-in ApiService calls (the tested path). The old dynamic
// AdHelper import pointed at a wrong path and always fell back, so it was removed.
const AdHelper: any = null;

import { ADMOB_REWARDED_ID, BASE_URL, WEBSITE_URL } from '@/constants/config';
import AppBackground from '@/components/ui/AppBackground';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppLogo, { LogoImage } from '@/components/ui/AppLogo';
import Avatar from '@/components/ui/Avatar';
import { AdminConsoleChip } from '@/components/ui/ConsoleSwitch';
import { switchToAdmin } from '@/utils/consoleMode';
import { getAppConfig, pickCloseTime } from '@/utils/appConfig';
import EventCarousel, { DashEvent } from '@/components/dashboard/EventBanner';
import NotificationBell from '@/components/NotificationBell';
import { useTimeFormat } from '@/utils/timeFormat';
import TimeFormatToggle from '@/components/ui/TimeFormatToggle';
import HeroCard from '@/components/dashboard/HeroCard';
import JourneyCard from '@/components/dashboard/JourneyCard';
import Reveal from '@/components/dashboard/Reveal';
import { AppIconTile, ProgressRing, SectionLabel, Widget, WIDGET_GAP, WIDGET_PAD, WidgetCaption, WidgetHeader, WidgetRow, WidgetValue } from '@/components/ui/Widget';
import * as Clipboard from 'expo-clipboard';
import { friendlyError, statusMessage } from '@/utils/friendlyError';
import { resetToLogin } from '@/utils/navigation';
import { shareLocationIfAllowed } from '@/utils/location';
import TokenStorage from '@/utils/token';

import { translate as tr, useT } from '@/i18n';
// dev only — switch to your real unit before production (use __DEV__ check)
const adUnitId = __DEV__ ? TestIds.REWARDED : ADMOB_REWARDED_ID;

// ─── DESIGN TOKENS ────────────────────────────────────────────────────────────
const T = {
    bg: "#172B4D",
    bgCard: "#1E2F5C",
    glass: "rgba(255,255,255,0.04)",
    glassBorder: "rgba(255,255,255,0.09)",
    green: "#2DCE89",
    greenGlow: "#5BE3A8",
    greenDim: "rgba(45,206,137,0.15)",
    purple: "#8B5CF6",
    purpleDim: "rgba(139,92,246,0.15)",
    blue: "#3B82F6",
    blueDim: "rgba(59,130,246,0.15)",
    gold: "#F5C451",
    goldDim: "rgba(245,196,81,0.15)",
    red: "#F5365C",
    white: "#FFFFFF",
    textSec: "#D2D8F7",
    textMuted: "#9AA6D6",
    divider: "rgba(255,255,255,0.07)",
};

export default function DashboardScreen() {
  const { t } = useT();
    const insets = useSafeAreaInsets();
    // ─── ADMOB REWARDED AD ─────────────────────────────────────────────────────
    const rewardedAdRef = useRef<RewardedAd | null>(null);
    const [adReady, setAdReady] = useState(false);
    const [loadingAd, setLoadingAd] = useState(false);
    const [pendingShow, setPendingShow] = useState(false);

    // ─── STATE (ORIGINAL BUSINESS STATE) ───────────────────────────────────────
    const [comingSoonVisible, setComingSoonVisible] = useState(false);
    const [spinModalVisible, setSpinModalVisible] = useState(false);
    const [prizePool, setPrizePool] = useState();
    const [userName, setUserName] = useState("");
    const [userEmail, setUserEmail] = useState("");
    const [profilePic, setProfilePic] = useState<string | null>(null);
    const [isAdmin, setIsAdmin] = useState(false);
    const [broadcast, setBroadcast] = useState('');
    const [resultTime, setResultTime] = useState('17:05'); // HH:MM result time from the server
    const [closeAt, setCloseAt] = useState({ h: 17, m: 0, hhmm: '17:00' }); // result time (picking closes), admin setting
    const tf = useTimeFormat();
    const [now, setNow] = useState(new Date());
    useEffect(() => {
        const t = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(t);
    }, []);
    // City / state for account security: asks once (with an explanation), then refreshes quietly.
    useEffect(() => {
        const t = setTimeout(() => { shareLocationIfAllowed(); }, 4000);
        return () => clearTimeout(t);
    }, []);
    useEffect(() => {
        getAppConfig(true).then((c) => {
            setBroadcast(c?.broadcast || '');
            if (c?.rules?.result_time) setResultTime(c.rules.result_time);
            if (c) setCloseAt(pickCloseTime(c));
        });
    }, []);
    const [walletBalance, setWalletBalance] = useState<number>(0);
    const [totalEarnings, setTotalEarnings] = useState<number>(0);
    const [streak, setStreak] = useState<number>(0);
    const [longestStreak, setLongestStreak] = useState<number>(0);
    const [totalPlays, setTotalPlays] = useState<number>(0);
    const [totalWins, setTotalWins] = useState<number>(0);
    const [todayPick, setTodayPick] = useState<number | null>();
    const [previousWinning, setPreviousWinning] = useState();
    const [entryStatus, setEntryStatus] = useState<"submitted" | "pending" | "not_played">("not_played");
    const [refCode, setRefCode] = useState("");
    const [refEarnings, setRefEarnings] = useState<number>(0);
    const [refCount, setRefCount] = useState();
    const [userId, setUserId] = useState<number | null>(null);
    const [winnerPopupVisible, setWinnerPopupVisible] = useState(false);
    const [winnerAnnouncement, setWinnerAnnouncement] = useState<{ message?: string; announcement_id?: number } | null>(null);
    const [showLeaderboard, setShowLeaderboard] = useState(false);

    const [adCompleted, setAdCompleted] = useState(false);

    const [adsWatchedToday, setAdsWatchedToday] = useState(0);
    const [canWatchAd, setCanWatchAd] = useState(true);
    const [adLimitModalVisible, setAdLimitModalVisible] = useState(false);
    const [checkingAdLimit, setCheckingAdLimit] = useState(false);
    // user is starting a rewarded ad: don't let the timed interstitial jump in front of it
    useAutoAdBlock('rewarded-ad', checkingAdLimit || loadingAd || pendingShow);
    const [dailyLimit, setDailyLimit] = useState(2);
    const [extraPicksRemaining, setExtraPicksRemaining] = useState(0);
    const [extraAdsRequired, setExtraAdsRequired] = useState(0);
    const [extraAdsWatched, setExtraAdsWatched] = useState(0);
    // each extra pick unlocks after its own ads: how many are usable now, and ads to the next one
    const [extraReady, setExtraReady] = useState(0);
    const [extraAdsToNext, setExtraAdsToNext] = useState(0);

    const [dashboardLoading, setDashboardLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [recentWinners, setRecentWinners] = useState<Array<{
        initials: string;
        name: string;
        number: number;
        amount: number;
    }>>([]);

    const [supportModalVisible, setSupportModalVisible] = useState(false);
    const [supportEmail, setSupportEmail] = useState("");
    const [supportMessage, setSupportMessage] = useState("");
    const [supportLoading, setSupportLoading] = useState(false);

    const [closingTimer, setClosingTimer] = useState({ hours: 0, minutes: 0, seconds: 0 });
    const closingInterval = useRef<ReturnType<typeof setInterval> | null>(null);

    // ─── SIDEBAR STATE ────────────────────────────────────────────────────────
    const [sidebarVisible, setSidebarVisible] = useState(false);
    // ─── MORE MENU STATE ────────────────────────────────────────────────
    const [moreMenuVisible, setMoreMenuVisible] = useState(false);

    // ─── ANIMATIONS ───────────────────────────────────────────────────────────
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(30)).current;
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const sidebarAnim = useRef(new Animated.Value(-SCREEN_WIDTH * 0.78)).current;
    const overlayAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
            Animated.timing(slideAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
        ]).start();

        // Pulse for CTA button
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, { toValue: 1.03, duration: 900, useNativeDriver: true }),
                Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
            ])
        ).start();
    }, []);

    // ─── SIDEBAR OPEN / CLOSE ─────────────────────────────────────────────────
    const openSidebar = () => {
        setSidebarVisible(true);
        Animated.parallel([
            Animated.timing(sidebarAnim, { toValue: 0, duration: 280, useNativeDriver: true }),
            Animated.timing(overlayAnim, { toValue: 1, duration: 280, useNativeDriver: true }),
        ]).start();
    };
    const closeSidebar = () => {
        Animated.parallel([
            Animated.timing(sidebarAnim, { toValue: -SCREEN_WIDTH * 0.78, duration: 240, useNativeDriver: true }),
            Animated.timing(overlayAnim, { toValue: 0, duration: 240, useNativeDriver: true }),
        ]).start(() => setSidebarVisible(false));
    };

    // ─── CLOSING TIMER (NOW IN INDIAN STANDARD TIME) ──────────────────────────
    useEffect(() => {

        const updateClosingTimer = () => {
            const now = new Date();

            const target = new Date();
            target.setHours(closeAt.h, closeAt.m, 0, 0);

            if (now >= target) {
                target.setDate(target.getDate() + 1);
            }

            const diff = target.getTime() - now.getTime();

            const hours = Math.floor(diff / (1000 * 60 * 60));
            const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((diff % (1000 * 60)) / 1000);

            setClosingTimer({
                hours,
                minutes,
                seconds,
            });
        };

        updateClosingTimer();
        closingInterval.current = setInterval(updateClosingTimer, 1000);
        return () => { if (closingInterval.current) clearInterval(closingInterval.current); };
    }, [closeAt.h, closeAt.m]);

    // ─── ALL ORIGINAL FETCH / BUSINESS LOGIC (UNCHANGED) ─────────────────────
    const fetchDashboardData = useCallback(async () => {
        // Signed out (e.g. this screen is still closing after a logout): don't call the server.
        if (!(await TokenStorage.hasRefreshToken())) return;
        try {
            try {
                const prizeResponse = await ApiService.get(`/api/prize-pool/`);
                if (prizeResponse.ok) {
                    const prizeData = await prizeResponse.json();
                    setPrizePool(prizeData.prize_pool || 0);
                }
            } catch (error) { console.log("Prize pool fetch error:", error); }

            let statsData = null;
            if (AdHelper && AdHelper.getDashboardStats) {
                try { statsData = await AdHelper.getDashboardStats(); } catch (error) { console.log("AdHelper failed"); }
            }
            if (!statsData) {
                const response = await ApiService.get(`/api/dashboard/stats/`);
                if (!response.ok) throw new Error(statusMessage(response.status));
                statsData = await response.json();
            }
            if (statsData) {
                setUserId(statsData.user_id);
                setUserName(statsData.first_name || statsData.username || "");
                setUserEmail(statsData.email || "");
                setProfilePic(statsData.profile_pic || null);
                setIsAdmin(!!statsData.is_admin);
                setWalletBalance(parseFloat(statsData.wallet_balance) || 0);
                setTotalEarnings(parseFloat(statsData.total_earnings) || 0);
                setStreak(statsData.current_streak || 0);
                setLongestStreak(statsData.longest_streak || 0);
                setTotalPlays(statsData.total_plays || 0);
                setTotalWins(statsData.total_wins || 0);
                setTodayPick(statsData.today_pick || null);
                setPreviousWinning(statsData.previous_winning_number || null);
                setEntryStatus(statsData.today_pick_status === "submitted" ? "submitted" : "not_played");
                setRefCode(statsData.referral_id || "");
                setRefCount(statsData.referral_count || 0);
                setRefEarnings(parseFloat(statsData.referral_bonus) || 0);
                setAdsWatchedToday(statsData.ads_watched_today || 0);
                setCanWatchAd(statsData.can_watch_ad !== false);
            }

            try {
                let winnersData = null;
                if (AdHelper && AdHelper.getRecentWinners) {
                    try { winnersData = await AdHelper.getRecentWinners(); } catch (e) { console.log("AdHelper getRecentWinners failed"); }
                }
                if (!winnersData) {
                    const response = await ApiService.get(`/api/winners/recent/`);
                    if (response.ok) winnersData = await response.json();
                }
                if (Array.isArray(winnersData)) {
                    setRecentWinners(winnersData.slice(0, 3).map((w: any) => ({
                        initials: w.user_initials || "?",
                        name: w.user_name || "Anonymous",
                        number: w.winning_number,
                        amount: w.prize_amount,
                    })));
                }
            } catch (error) {
                console.log("Winners fetch error (non-critical):", error);
                setRecentWinners([]); // never show made-up winners
            }
        } catch (error: any) {
            if (error?.message === "SESSION_EXPIRED") {
                resetToLogin();
                return;
            }
            console.log("Fetch error", error);
            Alert.alert(tr('common.error'), tr('dash.loadFail'));
        } finally {
            setDashboardLoading(false);
        }
    }, []);

    const checkLeaderboardStatus = async () => {
        try {
            const token = await AuthService.getValidAccessToken();
            if (!token) {
                await AuthService.logout();
                resetToLogin();
                return;
            }
            const response = await fetch(`${BASE_URL}/api/leaderboard-status/`, {
                headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = JSON.parse(await response.text());
            setShowLeaderboard(data.show_leaderboard);
        } catch (error) { console.log("Leaderboard status error:", error); }
    };

    useEffect(() => {
        fetchDashboardData();
        checkWinnerPopup();
        checkLeaderboardStatus();
        const interval = setInterval(fetchDashboardData, 30000);
        return () => clearInterval(interval);
    }, [fetchDashboardData]);

    const checkWinnerPopup = async () => {
        const token = await AuthService.getValidAccessToken();
        if (!token) {
            await AuthService.logout();
            resetToLogin();
            return;
        }
        const response = await fetch(`${BASE_URL}/api/winner-popup/`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await response.json();
        if (data.show_popup) { setWinnerAnnouncement(data); setWinnerPopupVisible(true); }
    };

    // ─── EVENTS (admin-made banners, live between start and end time) ────────
    const [events, setEvents] = useState<DashEvent[]>([]);
    const fetchEvents = useCallback(async () => {
        try {
            const r = await ApiService.get('/api/events/');
            if (r.ok) setEvents((await r.json()).events || []);
        } catch {
            /* banner is optional */
        }
    }, []);
    useEffect(() => {
        fetchEvents();
        const t = setInterval(fetchEvents, 5 * 60_000); // pick up newly started events
        return () => clearInterval(t);
    }, [fetchEvents]);
    const openEvent = useCallback((e: DashEvent) => {
        const routes: Record<string, string> = { draw: '/draw', games: '/games', wallet: '/wallet', referral: '/referral', winners: '/winners' };
        if (e.cta_target === 'spin') setSpinModalVisible(true);
        else if (e.cta_target && routes[e.cta_target]) router.push(routes[e.cta_target] as any);
    }, []);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await Promise.all([fetchDashboardData(), fetchEvents()]);
        setRefreshing(false);
    }, [fetchDashboardData, fetchEvents]);

    // ─── ADMOB: handle reward earned → record on backend ──────────────────────
    const handleAdComplete = useCallback(async () => {
        setAdCompleted(true);
        try {
            const token = await AuthService.getValidAccessToken();
            if (!token) {
                await AuthService.logout();
                resetToLogin();
                return;
            }
            if (!token) { Alert.alert(tr('common.error'), tr('dash.authMissing')); return; }
            // The server may wait for Google's own confirmation that the ad was watched
            // (AdMob server-side verification). That usually arrives within seconds: retry quietly.
            const post = (retry: boolean) => fetch(`${BASE_URL}/api/ads/record-watch/`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ ad_duration: 60, is_completed: true, retry }),
            });
            let response = await post(false);
            let result = await response.json();
            for (let i = 0; response.status === 202 && result.pending_verification && i < 10; i++) {
                await new Promise((r) => setTimeout(r, 2000));
                response = await post(true);
                result = await response.json();
            }
            if (response.status === 202 && result.pending_verification) {
                Alert.alert(
                    tr('dash.almost'),
                    tr('dash.almostMsg')
                );
                return;
            }
            if (response.ok && result.success) {
                setAdsWatchedToday(result.ads_watched_today);
                setExtraPicksRemaining(result.extra_picks_remaining || 0);
                setExtraAdsRequired(result.extra_ads_required || 0);
                setExtraAdsWatched(result.extra_ads_watched || 0);
                setExtraReady(result.extra_ready_picks || 0);
                setExtraAdsToNext(result.extra_ads_to_next || 0);
                setStreak(result.streak_days);
                Alert.alert(tr('dash.success'), `${result.message}\n\n${tr('dash.adCounted', { done: result.ads_watched_today, limit: dailyLimit, streak: result.streak_days })}`, [
                    { text: tr('dash.pickNumber'), onPress: () => router.push("/draw") },
                    { text: tr('common.ok') }
                ]);
            } else {
                Alert.alert(tr('dash.adFailTitle'), friendlyError(result, tr('dash.adFailMsg')));
            }
        } catch (error: any) {
            Alert.alert(tr('dash.adFailTitle'), friendlyError(error, tr('dash.adFailMsg')));
        }
    }, [dailyLimit]);

    // ─── ADMOB: load a rewarded ad and wire up listeners ──────────────────────
    const loadRewardedAd = useCallback(() => {
        if (!userId) return () => {}; // wait for the user id: Google's confirmation must say who watched
        const rewarded = RewardedAd.createForAdRequest(adUnitId, {
            requestNonPersonalizedAdsOnly: false,
            serverSideVerificationOptions: { userId: String(userId) },
        });

        const unsubLoaded = rewarded.addAdEventListener(
            RewardedAdEventType.LOADED,
            () => {
                console.log("Rewarded Ad Loaded");

                setAdReady(true);
                setLoadingAd(false);

                if (pendingShow && rewardedAdRef.current) {
                    setPendingShow(false);
                    rewardedAdRef.current.show();
                }
            }
        );

        const unsubEarned = rewarded.addAdEventListener(
            RewardedAdEventType.EARNED_REWARD,
            () => {
                handleAdComplete();
            }
        );

        // a rewarded ad counts as "an ad shown": the timed interstitial waits a full interval after it
        const unsubOpened = rewarded.addAdEventListener(
            AdEventType.OPENED,
            () => markAdShown()
        );

        const unsubClosed = rewarded.addAdEventListener(
            AdEventType.CLOSED,
            () => {
                console.log("Ad Closed");

                setAdReady(false);

                setTimeout(() => {
                    loadRewardedAd();
                }, 1000);
            }
        );

        const unsubError = rewarded.addAdEventListener(
            AdEventType.ERROR,
            (error) => {
                console.log("AdMob Error:", error);

                setAdReady(false);
                setLoadingAd(false);
                setPendingShow(false);

                Alert.alert(
                    "Ads Unavailable",
                    "No ads are available at the moment. Please try again in a few seconds."
                );
            }
        );

        rewarded.load();
        rewardedAdRef.current = rewarded;

        return () => {
            unsubLoaded();
            unsubEarned();
            unsubOpened();
            unsubClosed();
            unsubError();
        };
    }, [handleAdComplete, userId]);

    useEffect(() => {
        const cleanup = loadRewardedAd();
        return cleanup;
    }, [loadRewardedAd]);

    const checkAdLimit = useCallback(async () => {
        setCheckingAdLimit(true);
        try {
            const token = await AuthService.getValidAccessToken();
            if (!token) {
                await AuthService.logout();
                resetToLogin();
                return;
            }

            let data = null;
            if (AdHelper && AdHelper.canWatchAd) {
                try { data = await AdHelper.canWatchAd(); } catch (e) { console.log("AdHelper canWatchAd failed"); }
            }
            if (!data) {
                const response = await fetch(`${BASE_URL}/api/ads/check-limit/`, {
                    method: "GET",
                    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                });
                if (!response.ok) throw new Error(statusMessage(response.status));
                data = await response.json();
            }

            setAdsWatchedToday(data.ads_watched_today || 0);
            setDailyLimit(data.daily_limit || 2);
            setExtraPicksRemaining(data.extra_picks_remaining || 0);
            setExtraAdsRequired(data.extra_ads_required || 0);
            setExtraAdsWatched(data.extra_ads_watched || 0);
            setExtraReady(data.extra_ready_picks || 0);
            setExtraAdsToNext(data.extra_ads_to_next || 0);
            setCanWatchAd(data.can_watch_ad);

            if (data.can_watch_ad) {

                if (adReady && rewardedAdRef.current) {

                    rewardedAdRef.current.show();

                } else {

                    setLoadingAd(true);
                    setPendingShow(true);

                    loadRewardedAd();
                }

            } else {
                setAdLimitModalVisible(true);
                setAdsWatchedToday(data.ads_watched_today || 0);
                setCanWatchAd(false);
            }
        } catch (error) {
            console.log("Ad limit check error", error);
            Alert.alert(tr('common.error'), tr('dash.adLimitFail'));
        } finally {
            setCheckingAdLimit(false);
        }
    }, [adReady, loadRewardedAd]);

    // t('tabs.watchAds') tab on any page navigates here with ?watch=<timestamp>
    const { watch } = useLocalSearchParams<{ watch?: string }>();
    const handledWatch = useRef<string | undefined>(undefined);
    useEffect(() => {
        if (watch && watch !== handledWatch.current && !dashboardLoading) {
            handledWatch.current = watch;
            checkAdLimit();
        }
    }, [watch, dashboardLoading, checkAdLimit]);

    // ─── LOADING SCREEN ───────────────────────────────────────────────────────
    if (dashboardLoading) {
        return (
            <AppBackground variant="hero">
                <View style={[s.flex1, s.center]}>
                    <AppLogo size={96} pulse wordmark="below" />
                    <Text style={[s.loadingLabel, { marginTop: 28 }]}>{t('dash.loading')}</Text>
                </View>
            </AppBackground>
        );
    }

    // ─── MAIN RENDER ──────────────────────────────────────────────────────────
    const windowProgress = Math.min(1, Math.max(0, 1 - (closingTimer.hours * 3600 + closingTimer.minutes * 60 + closingTimer.seconds) / Math.max(1, closeAt.h * 3600 + closeAt.m * 60)));
    return (
        <AppBackground>
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 140 }}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={T.green} />
                }
            >
                {/* ── HEADER ── */}
                <LinearGradient
                    colors={["rgba(23,43,77,0.55)", "rgba(23,43,77,0)"]}
                    style={s.header}
                >
                    <TouchableOpacity style={s.headerIconBtn} onPress={openSidebar}>
                        <Feather name="menu" size={22} color={T.textSec} />
                    </TouchableOpacity>

                    <View style={s.headerCenter}>
                        <LogoImage size={28} />
                        <Text style={s.headerLogo}> Roz <Text style={{ color: T.green }}>Pick</Text></Text>
                    </View>

                    <View style={s.headerRight}>
                        {isAdmin ? <View style={{ marginRight: 8 }}><AdminConsoleChip /></View> : null}
                        <NotificationBell color={T.textSec} style={[s.headerIconBtn, { marginRight: 8 }]} />
                        <TouchableOpacity style={s.headerIconBtn} onPress={() => router.push("/settings" as Href)} accessibilityLabel={t('profile.settings')}>
                            <Feather name="settings" size={19} color={T.textSec} />
                        </TouchableOpacity>
                    </View>
                </LinearGradient>

                <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>

                    {/* ── TODAY · Apple-widget layout ── */}
                    <View style={s.widgetArea}>
                        <Reveal delay={0}>
                            <HeroCard
                                name={userName}
                                photo={profilePic}
                                dateLabel={todayLabel()}
                                entered={entryStatus === "submitted"}
                                balance={Number(walletBalance) || 0}
                                earned={Number(totalEarnings) || 0}
                                streak={Number(streak) || 0}
                                wins={Number(totalWins) || 0}
                                friends={Number(refCount) || 0}
                                onProfile={() => router.push("/profile")}
                                onWithdraw={() => router.push("/wallet")}
                                onPick={() => router.push("/draw")}
                                onInvite={() => router.push("/referral")}
                            />
                        </Reveal>

                        {events.length ? (
                            <Reveal delay={60}>
                                <EventCarousel events={events} onOpen={openEvent} />
                            </Reveal>
                        ) : null}

                        {broadcast ? (
                            <Reveal delay={80}>
                                <View style={s.broadcast}>
                                    <Ionicons name="megaphone" size={16} color="#FB6340" />
                                    <Text style={s.broadcastText}>{broadcast}</Text>
                                </View>
                            </Reveal>
                        ) : null}

                        <Reveal delay={140}>
                            <JourneyCard
                                adsWatched={Number(adsWatchedToday) || 0}
                                adsNeeded={Number(dailyLimit) || 0}
                                pick={todayPick}
                                resultTime={tf.clock(resultTime)}
                                picking={new Date().getHours() * 60 + new Date().getMinutes() < closeAt.h * 60 + closeAt.m}
                                closeLabel={tf.clock(closeAt.hhmm)}
                                onAds={checkAdLimit}
                                onPick={() => router.push("/draw")}
                                onResult={() => router.push("/winners")}
                            />
                        </Reveal>

                        {/* Countdown — medium widget */}
                        <Widget size="medium" fill="emerald" style={{ marginBottom: WIDGET_GAP + 6 }}>
                            <WidgetHeader
                                icon={<Feather name="clock" size={13} color="rgba(255,255,255,0.92)" />}
                                label={t('dash.closesIn')}
                                color="rgba(255,255,255,0.92)"
                                right={<TimeFormatToggle tone="dark" />}
                            />
                            <View style={s.timerRow}>
                                <View style={{ flex: 1 }}>
                                    <Text style={s.timerBig}>
                                        {String(closingTimer.hours).padStart(2, "0")}:{String(closingTimer.minutes).padStart(2, "0")}
                                        <Text style={s.timerSec}>:{String(closingTimer.seconds).padStart(2, "0")}</Text>
                                    </Text>
                                    <Text style={s.timerHint}>{t('dash.nowIst', { time: tf.clock(now, true) })}</Text>
                                    <Text style={s.timerHint}>{t('dash.pickingWindow', { from: tf.hour(0), to: tf.clock(closeAt.hhmm) })}</Text>
                                </View>
                                <ProgressRing
                                    progress={windowProgress}
                                    size={78}
                                    stroke={9}
                                    colors={["#FFFFFF", "#C8FFE9"]}
                                    track="rgba(255,255,255,0.22)"
                                >
                                    <Text style={s.ringPct}>{Math.round(windowProgress * 100)}%</Text>
                                    <Text style={s.ringSub}>{t('dash.day')}</Text>
                                </ProgressRing>
                            </View>
                        </Widget>

                        {/* Streak + Prize pool — small widgets */}
                        <WidgetRow>
                            <Widget fill="sunset">
                                <WidgetHeader icon={<Ionicons name="flame" size={13} color="#fff" />} label={t('dash.streak')} color="rgba(255,255,255,0.92)" />
                                <View style={s.smallBody}>
                                    <View>
                                        <WidgetValue size={40}>{streak}</WidgetValue>
                                        <WidgetCaption color="rgba(255,255,255,0.85)">{t('dash.daysInRow')}</WidgetCaption>
                                    </View>
                                    <ProgressRing progress={streak / 14} size={46} stroke={6} colors={["#FFFFFF", "#FFE2C2"]} track="rgba(255,255,255,0.25)" />
                                </View>
                                <WidgetCaption color="rgba(255,255,255,0.8)">{Math.max(0, 14 - streak)}d to bonus pick 🎁</WidgetCaption>
                            </Widget>
                            <Widget fill="gold">
                                <WidgetHeader icon={<MaterialCommunityIcons name="trophy" size={13} color="#3B2600" />} label={t('dash.prizePool')} color="#3B2600" />
                                <View style={{ flex: 1, justifyContent: "flex-end" }}>
                                    <WidgetValue size={30} color="#2A1B00">₹{Number(prizePool || 0).toLocaleString("en-IN")}</WidgetValue>
                                    <WidgetCaption color="rgba(42,27,0,0.75)">{t('dash.resultAt', { time: tf.clock(resultTime) })}</WidgetCaption>
                                </View>
                            </Widget>
                        </WidgetRow>

                        {/* Main action */}
                        <Animated.View style={{ transform: [{ scale: pulseAnim }], marginBottom: WIDGET_GAP }}>
                            <Pressable
                                onPress={checkAdLimit}
                                disabled={checkingAdLimit || loadingAd || !canWatchAd}
                                style={({ pressed }) => [s.ctaShadow, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}
                            >
                                <LinearGradient
                                    colors={canWatchAd ? ["#5BE3A8", "#2DCE89", "#1AAE6F"] : ["#3a3a3a", "#2a2a2a"]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={s.ctaTile}
                                >
                                    {canWatchAd ? <Shimmer /> : null}
                                    <View style={s.ctaIcon}>
                                        <MaterialCommunityIcons name="dice-5" size={30} color="#FFFFFF" />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={s.ctaTitle}>
                                            {loadingAd ? t('dash.loadingAd') : checkingAdLimit ? t('dash.checking') : t('dash.selectNumber')}
                                        </Text>
                                        <Text style={s.ctaSub}>{t('dash.ctaSub', { done: adsWatchedToday, limit: dailyLimit })}</Text>
                                    </View>
                                    {checkingAdLimit ? (
                                        <ActivityIndicator color="#FFFFFF" />
                                    ) : (
                                        <Feather name="arrow-right" size={22} color="#FFFFFF" />
                                    )}
                                </LinearGradient>
                            </Pressable>
                        </Animated.View>

                        {/* Your pick + Last result — glass widgets */}
                        <WidgetRow>
                            <Widget onPress={() => router.push("/draw")} accessibilityLabel={t('dash.yourPick')}>
                                <WidgetHeader icon={<MaterialCommunityIcons name="target" size={13} color={T.green} />} label={t('dash.yourPick')} color={T.green} />
                                <View style={{ flex: 1, justifyContent: "flex-end" }}>
                                    <WidgetValue size={42}>{todayPick ? `#${todayPick}` : "—"}</WidgetValue>
                                    <WidgetCaption>{todayPick ? t('dash.lockedIn') : t('dash.tapToPick')}</WidgetCaption>
                                </View>
                            </Widget>
                            <Widget>
                                <WidgetHeader icon={<Feather name="award" size={13} color="#F5A524" />} label={t('dash.lastResult')} color="#F5A524" />
                                <View style={{ flex: 1, justifyContent: "flex-end" }}>
                                    <WidgetValue size={42}>{previousWinning ? `#${previousWinning}` : "—"}</WidgetValue>
                                    <WidgetCaption>{t('dash.todayNumberAt', { time: tf.clock(resultTime) })}</WidgetCaption>
                                </View>
                            </Widget>
                        </WidgetRow>

                        {extraPicksRemaining > 0 && (
                            <Widget size="medium" fill="night" style={{ minHeight: 0, marginBottom: WIDGET_GAP }}
                                onPress={() => (extraReady > 0 ? router.push("/draw") : setSpinModalVisible(true))}>
                                <View style={s.inlineRow}>
                                    <MaterialCommunityIcons name="gift" size={26} color="#fff" />
                                    <View style={{ flex: 1 }}>
                                        <Text style={s.bannerTitle}>
                                            {extraReady > 0
                                                ? (extraReady === 1 ? t('dash.extraReady1') : t('dash.extraReadyN', { n: extraReady }))
                                                : (extraPicksRemaining === 1 ? t('dash.extraLocked1') : t('dash.extraLockedN', { n: extraPicksRemaining }))}
                                        </Text>
                                        <Text style={s.bannerSub}>
                                            {extraAdsToNext > 0
                                                ? t('dash.watchMore', { n: extraAdsToNext, done: extraAdsWatched, total: extraAdsRequired })
                                                : t('dash.tapPickNumbers')}
                                        </Text>
                                    </View>
                                    <Feather name="chevron-right" size={20} color="#fff" />
                                </View>
                            </Widget>
                        )}

                        {/* Home-screen style app icons */}
                        {/* mini games entry */}
                        <Pressable onPress={() => router.push("/games" as Href)} accessibilityLabel={t('dash.playGames')}
                            style={({ pressed }) => [{ marginBottom: 18, borderRadius: 20, overflow: "hidden" }, pressed && { opacity: 0.9 }]}>
                            <LinearGradient colors={["#7C3AED", "#F47A1C"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                                style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 16 }}>
                                <View style={{ width: 52, height: 52, borderRadius: 17, backgroundColor: "rgba(255,255,255,0.22)", alignItems: "center", justifyContent: "center" }}>
                                    <MaterialCommunityIcons name="gamepad-variant" size={30} color="#fff" />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={{ color: "#fff", fontSize: 17, fontWeight: "900" }}>{t('dash.playGames')}</Text>
                                    <Text style={{ color: "rgba(255,255,255,0.9)", fontSize: 12.5, marginTop: 2 }}>{t('dash.gamesSub')}</Text>
                                </View>
                                <Feather name="chevron-right" size={22} color="#fff" />
                            </LinearGradient>
                        </Pressable>

                        <SectionLabel title={t('dash.quickActions')} />
                        <View style={s.iconGrid}>
                            <AppIconTile fill="gold" label={t('tabs.watchAds')} onPress={checkAdLimit}
                                badge={dailyLimit - adsWatchedToday > 0 ? String(dailyLimit - adsWatchedToday) : undefined}
                                icon={<MaterialCommunityIcons name="play" size={30} color="#fff" />} />
                            <AppIconTile fill="emerald" label={t('tabs.pick')} onPress={() => router.push("/draw")}
                                icon={<MaterialCommunityIcons name="target" size={28} color="#fff" />} />
                            <AppIconTile fill="ocean" label={t('profile.wallet')} onPress={() => router.push("/wallet")}
                                icon={<MaterialCommunityIcons name="wallet" size={26} color="#fff" />} />
                            <AppIconTile fill="violet" label={t('dash.withdraw')} onPress={() => router.push("/wallet")}
                                icon={<MaterialCommunityIcons name="bank-transfer-out" size={28} color="#fff" />} />
                            <AppIconTile fill="rose" label={t('dash.refer')} onPress={() => router.push("/referral")}
                                icon={<Ionicons name="people" size={26} color="#fff" />} />
                            <AppIconTile fill="sunset" label={t('dash.spin')} onPress={() => setSpinModalVisible(true)}
                                icon={<MaterialCommunityIcons name="ferris-wheel" size={28} color="#fff" />} />
                            <AppIconTile fill="gold" label={t('tabs.winners')} onPress={() => router.push("/winners")}
                                icon={<MaterialCommunityIcons name="trophy" size={26} color="#fff" />} />
                            <AppIconTile fill="night" label={t('about.support')}
                                onPress={() => { setSupportEmail(userEmail || ""); setSupportMessage(""); setSupportModalVisible(true); }}
                                icon={<Feather name="headphones" size={24} color={T.green} />} />
                        </View>

                        {/* Wallet — medium widget */}
                        <Widget size="medium" fill="ocean" style={{ marginBottom: WIDGET_GAP }} onPress={() => router.push("/wallet")} accessibilityLabel={t('profile.wallet')}>
                            <WidgetHeader icon={<MaterialCommunityIcons name="wallet" size={13} color="#fff" />} label={t('profile.wallet')} color="rgba(255,255,255,0.92)" />
                            <View style={s.timerRow}>
                                <View style={{ flex: 1 }}>
                                    <WidgetValue size={36}>₹{walletBalance.toFixed(2)}</WidgetValue>
                                    <WidgetCaption color="rgba(255,255,255,0.85)">{t('dash.totalEarned', { amount: totalEarnings.toLocaleString("en-IN") })}</WidgetCaption>
                                    <View style={s.whitePill}>
                                        <Text style={s.whitePillText}>{t('dash.withdraw')}</Text>
                                        <Feather name="arrow-up-right" size={14} color="#1E6BF0" />
                                    </View>
                                </View>
                                <ProgressRing progress={walletBalance / 299} size={78} stroke={9} colors={["#FFFFFF", "#CFE3FF"]} track="rgba(255,255,255,0.25)">
                                    <Text style={s.ringPct}>{Math.min(100, Math.round((walletBalance / 299) * 100))}%</Text>
                                    <Text style={s.ringSub}>of ₹299</Text>
                                </ProgressRing>
                            </View>
                        </Widget>

                        {/* Recent winners — list widget */}
                        <SectionLabel title={t('dash.recentWinners')} action={t('dash.seeAll')} onAction={() => router.push("/winners")} />
                        <Widget size="medium" style={{ minHeight: 0, marginBottom: WIDGET_GAP }}>
                            {showLeaderboard ? (
                                recentWinners.length > 0 ? (
                                    recentWinners.map((w, i) => (
                                        <WinnerRow key={i} rank={i + 1} initials={w.initials} name={w.name} number={w.number} amount={w.amount} />
                                    ))
                                ) : (
                                    <View style={s.emptyState}>
                                        <MaterialCommunityIcons name="trophy-outline" size={32} color="#CAD1D7" />
                                        <Text style={s.emptyStateText}>{t('dash.noWinnersToday')}</Text>
                                    </View>
                                )
                            ) : (
                                <View style={s.emptyState}>
                                    <Feather name="clock" size={32} color="#CAD1D7" />
                                    <Text style={s.emptyStateText}>{t('dash.winnersAfter', { time: tf.clock(resultTime) })}</Text>
                                </View>
                            )}
                        </Widget>

                        {/* Referral — medium widget */}
                        <SectionLabel title={t('dash.inviteFriends')} action={t('common.details')} onAction={() => router.push("/referral")} />
                        <Widget size="medium" fill="rose" style={{ marginBottom: WIDGET_GAP }}>
                            <WidgetHeader icon={<Ionicons name="gift" size={13} color="#fff" />} label={t('dash.yourRefCode')} color="rgba(255,255,255,0.92)" />
                            <Text style={s.refCodeBig}>{refCode || "—"}</Text>
                            <View style={s.refStatsInline}>
                                <Text style={s.refStatInline}><Text style={s.refStatNum}>{refCount ?? 0}</Text> {t('dash.friendsWord')}</Text>
                                <Text style={s.refStatInline}><Text style={s.refStatNum}>₹{refEarnings.toFixed(0)}</Text> {t('dash.earnedWord')}</Text>
                            </View>
                            <View style={s.inlineRow}>
                                <Pressable
                                    style={s.glassBtn}
                                    onPress={async () => {
                                        if (!refCode) return;
                                        await Clipboard.setStringAsync(refCode);
                                        Alert.alert(t('common.copied'), t('dash.codeCopied', { code: refCode }));
                                    }}
                                >
                                    <Feather name="copy" size={15} color="#fff" />
                                    <Text style={s.glassBtnText}>{t('profile.copy')}</Text>
                                </Pressable>
                                <Pressable
                                    style={[s.glassBtn, { backgroundColor: "#25D366" }]}
                                    onPress={() => {
                                        const message = `Join me on Roz Pick! Use code: ${refCode} to get bonus ₹10!\n\n${WEBSITE_URL}`;
                                        Linking.openURL(`whatsapp://send?text=${encodeURIComponent(message)}`).catch(() => Alert.alert("WhatsApp", t('dash.noWhatsapp')));
                                    }}
                                >
                                    <MaterialCommunityIcons name="whatsapp" size={16} color="#fff" />
                                    <Text style={s.glassBtnText}>WhatsApp</Text>
                                </Pressable>
                            </View>
                        </Widget>

                        {/* Stats — medium widget */}
                        <SectionLabel title={t('dash.yourStats')} />
                        <Widget size="medium" style={{ minHeight: 0 }}>
                            <View style={s.statCols}>
                                <StatCol value={totalPlays} label={t('dash.plays')} icon={<MaterialCommunityIcons name="target" size={16} color={T.green} />} />
                                <View style={s.statDivider} />
                                <StatCol value={totalWins} label={t('profile.wins')} icon={<MaterialCommunityIcons name="trophy" size={16} color={T.gold} />} />
                                <View style={s.statDivider} />
                                <StatCol value={longestStreak} label={t('dash.bestStreak')} icon={<Ionicons name="flame" size={16} color="#FF9F43" />} />
                            </View>
                        </Widget>
                    </View>

                    {/* ── PREMIUM BANNER ── */}
                    {/* <GlassCard style={s.premiumBanner}>
                        <LinearGradient
                            colors={["rgba(139,92,246,0.15)", "rgba(59,130,246,0.10)"]}
                            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                            style={s.premiumGrad}
                        >
                            <View style={s.premiumLeft}>
                                <View style={s.premiumBadge}>
                                    <Text style={s.premiumBadgeText}>{t('dash.premium')}</Text>
                                </View>
                                <Text style={s.premiumTitle}>{t('dash.unlock')}</Text>
                                <Text style={s.premiumSub}>{t('dash.premiumSub')}</Text>
                            </View>
                            <TouchableOpacity
                                style={s.premiumBtn}
                                onPress={() => setComingSoonVisible(true)}
                            >
                                <Text style={s.premiumBtnText}>{t('dash.upgrade')}</Text>
                                <Text style={s.premiumBtnPrice}>{t('dash.perMonth')}</Text>
                            </TouchableOpacity>
                        </LinearGradient>
                    </GlassCard> */}

                </Animated.View>
            </ScrollView>


            {/* More Options Modal */}
            <Modal
                visible={moreMenuVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setMoreMenuVisible(false)}
            >
                <TouchableOpacity
                    style={s.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setMoreMenuVisible(false)}
                >
                    <View style={s.moreMenuContainer}>
                        <TouchableOpacity
                            style={s.moreMenuItem}
                            onPress={() => {
                                setMoreMenuVisible(false);
                                router.push("/draw"); // "/our-numbers" screen does not exist
                            }}
                        >
                            <MaterialCommunityIcons name="numeric" size={22} color={T.white} />
                            <Text style={s.moreMenuText}>{t('dash.ourNumbers')}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={s.moreMenuItem}
                            onPress={async () => {
                                setMoreMenuVisible(false);
                                await AuthService.logout();
                                resetToLogin();
                            }}
                        >
                            <Feather name="log-out" size={20} color={T.red} />
                            <Text style={[s.moreMenuText, { color: T.red }]}>{t('dash.signOut')}</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* ── WINNER POPUP MODAL ── */}
            <Modal visible={winnerPopupVisible} transparent animationType="fade">
                <View style={s.modalOverlay}>
                    <View style={s.darkModal}>
                        <View style={s.darkModalIcon}>
                            <MaterialCommunityIcons name="trophy" size={36} color={T.gold} />
                        </View>
                        <Text style={s.darkModalTitle}>{t('dash.winnersAnnounced')}</Text>
                        <Text style={s.darkModalBody}>{winnerAnnouncement?.message}</Text>
                        <View style={s.darkModalBtns}>
                            <TouchableOpacity style={s.darkBtnGhost} onPress={() => setWinnerPopupVisible(false)}>
                                <Text style={s.darkBtnGhostText}>{t('common.close')}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={s.darkBtnPrimary}
                                onPress={async () => {
                                    const token = await AuthService.getValidAccessToken();
                                    if (!token) {
                                        await AuthService.logout();
                                        resetToLogin();
                                        return;
                                    }
                                    await fetch(`${BASE_URL}/api/winner-popup/seen/`, {
                                        method: 'POST',
                                        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ announcement_id: winnerAnnouncement?.announcement_id })
                                    });
                                    setWinnerPopupVisible(false);
                                    router.push('/winners');
                                }}
                            >
                                <Text style={s.darkBtnPrimaryText}>{t('dash.seeWinners')}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* ── AD LIMIT MODAL ── */}
            <Modal visible={adLimitModalVisible} transparent animationType="fade" onRequestClose={() => setAdLimitModalVisible(false)}>
                <View style={s.modalOverlay}>
                    <View style={s.darkModal}>
                        <View style={[s.darkModalIcon, { backgroundColor: T.goldDim }]}>
                            <MaterialCommunityIcons name="timer-sand-complete" size={36} color={T.gold} />
                        </View>
                        <Text style={s.darkModalTitle}>{t('dash.dailyLimit')}</Text>
                        <Text style={s.darkModalBody}>
                            {t('dash.dailyLimitMsg', { done: adsWatchedToday, limit: dailyLimit })}
                        </Text>
                        <View style={[s.darkModalBtns, { gap: 10 }]}>
                            <TouchableOpacity style={s.darkBtnGhost} onPress={() => setAdLimitModalVisible(false)}>
                                <Text style={s.darkBtnGhostText}>{t('dash.gotIt')}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[s.darkBtnPrimary, { backgroundColor: T.purple }]}
                                onPress={() => { setAdLimitModalVisible(false); setSpinModalVisible(true); }}
                            >
                                <MaterialCommunityIcons name="ferris-wheel" size={16} color="#fff" />
                                <Text style={[s.darkBtnPrimaryText, { marginLeft: 6 }]}>{t('dash.spinWheel')}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* ── SPIN WHEEL MODAL ── */}
            <SpinWheelModal
                visible={spinModalVisible}
                onClose={() => setSpinModalVisible(false)}
            />

            {/* ── SUPPORT MODAL ── */}
            <Modal visible={supportModalVisible} transparent animationType="slide" onRequestClose={() => setSupportModalVisible(false)}>
                <View style={s.modalOverlay}>
                    <View style={s.darkModal}>
                        <View style={[s.darkModalIcon, { backgroundColor: T.blueDim }]}>
                            <Feather name="headphones" size={28} color={T.blue} />
                        </View>
                        <Text style={s.darkModalTitle}>{t('dash.supportTitle')}</Text>
                        <Text style={s.darkModalBody}>{t('dash.supportBody')}</Text>

                        <Text style={s.inputLabel}>{t('dash.yourEmail')}</Text>
                        <TextInput
                            style={s.darkInput}
                            placeholder="your@email.com"
                            placeholderTextColor={T.textMuted}
                            value={supportEmail}
                            onChangeText={setSupportEmail}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            editable={!supportLoading}
                        />
                        <Text style={s.inputLabel}>{t('dash.message')}</Text>
                        <TextInput
                            style={[s.darkInput, { height: 90, textAlignVertical: 'top' }]}
                            placeholder={t('dash.describe')}
                            placeholderTextColor={T.textMuted}
                            value={supportMessage}
                            onChangeText={setSupportMessage}
                            multiline
                            numberOfLines={4}
                            editable={!supportLoading}
                        />
                        <View style={s.darkModalBtns}>
                            <TouchableOpacity style={s.darkBtnGhost} onPress={() => setSupportModalVisible(false)} disabled={supportLoading}>
                                <Text style={s.darkBtnGhostText}>{t('common.cancel')}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={s.darkBtnPrimary}
                                disabled={supportLoading}
                                onPress={async () => {
                                    if (!supportMessage.trim()) { Alert.alert(t('common.error'), t('dash.enterMsg')); return; }
                                    setSupportLoading(true);
                                    try {
                                        const token = await AuthService.getValidAccessToken();
                                        if (!token) {
                                            await AuthService.logout();
                                            resetToLogin();
                                            return;
                                        }
                                        const res = await fetch(`${BASE_URL}/api/support/`, {
                                            method: "POST",
                                            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                                            body: JSON.stringify({ email: supportEmail.trim(), message: supportMessage.trim() }),
                                        });
                                        const data = await res.json();
                                        if (res.ok) { Alert.alert(t('dash.sent'), data.message || t('dash.sentMsg')); setSupportModalVisible(false); }
                                        else { Alert.alert(t('common.error'), data.error || t('dash.sendFail')); }
                                    } catch (err) { Alert.alert(t('common.error'), t('common.networkError')); }
                                    finally { setSupportLoading(false); }
                                }}
                            >
                                {supportLoading ? <ActivityIndicator color="#fff" /> : <Text style={s.darkBtnPrimaryText}>{t('dash.send')}</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* ── COMING SOON ── */}
            <Modal visible={comingSoonVisible} transparent animationType="fade" onRequestClose={() => setComingSoonVisible(false)}>
                <View style={s.modalOverlay}>
                    <View style={s.darkModal}>
                        <View style={[s.darkModalIcon, { backgroundColor: T.purpleDim }]}>
                            <MaterialCommunityIcons name="rocket-launch-outline" size={32} color={T.purple} />
                        </View>
                        <Text style={s.darkModalTitle}>{t('dash.comingSoon')}</Text>
                        <Text style={s.darkModalBody}>{t('dash.premiumSoon')}</Text>
                        <TouchableOpacity style={[s.darkBtnPrimary, { width: '100%', justifyContent: 'center' }]} onPress={() => setComingSoonVisible(false)}>
                            <Text style={s.darkBtnPrimaryText}>{t('dash.gotIt')}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* ── SIDEBAR DRAWER ──
                In a full-screen Modal so it sits above the floating tab bar (which used to cover
                Sign Out) and the system bars; the menu scrolls on short phones. */}
            <Modal visible={sidebarVisible} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={closeSidebar}>
                    <Animated.View
                        style={[s.sidebarOverlay, { opacity: overlayAnim }]}
                        pointerEvents="auto"
                    >
                        <TouchableOpacity style={s.flex1} activeOpacity={1} onPress={closeSidebar} />
                    </Animated.View>

                    <Animated.View style={[s.sidebar, { transform: [{ translateX: sidebarAnim }] }]}>
                        <LinearGradient colors={[T.greenDim, "transparent"]} style={[s.sidebarHeader, { paddingTop: insets.top + 18 }]}>
                            <View style={s.sidebarUserRow}>
                                <Avatar uri={profilePic} name={userName} size={50} />
                                <View style={{ flex: 1 }}>
                                    <Text style={s.sidebarName}>{userName}</Text>
                                    <Text style={s.sidebarEmail} numberOfLines={1}>{userEmail}</Text>
                                </View>
                                <TouchableOpacity onPress={closeSidebar} style={s.sidebarCloseBtn}>
                                    <Feather name="x" size={18} color={T.textMuted} />
                                </TouchableOpacity>
                            </View>
                            <View style={s.sidebarWalletPill}>
                                <MaterialCommunityIcons name="wallet-outline" size={15} color={T.green} />
                                <Text style={s.sidebarWalletText}>₹{walletBalance.toFixed(2)}</Text>
                                <View style={s.sidebarWalletDivider} />
                                <Ionicons name="flame" size={14} color={T.green} />
                                <Text style={s.sidebarWalletText}>{t('dash.dayStreak', { n: streak })}</Text>
                            </View>
                        </LinearGradient>

                        <ScrollView style={s.flex1} contentContainerStyle={s.sidebarNav} showsVerticalScrollIndicator={false}>
                            <Text style={s.sidebarNavTitle}>{t('dash.navigation')}</Text>
                            {[
                                { icon: "view-dashboard-outline", label: t('dash.dashboard'), route: null, lib: "mci" },
                                { icon: "target", label: t('dash.pickNumber'), route: "/draw", lib: "mci" },
                                { icon: "wallet-outline", label: t('profile.wallet'), route: "/wallet", lib: "mci" },
                                { icon: "trophy-outline", label: t('tabs.winners'), route: "/winners", lib: "mci" },
                                { icon: "account-group-outline", label: t('profile.referrals'), route: "/referral", lib: "mci" },
                                { icon: "account-outline", label: t('tabs.profile'), route: "/profile", lib: "mci" },
                                { icon: "cog-outline", label: t('profile.settings'), route: "/settings", lib: "mci" },
                                ...(isAdmin ? [{ icon: "shield-check-outline", label: t('dash.adminConsole'), route: "/admin", lib: "mci" }] : []),
                            ].map((item, i) => (
                                <TouchableOpacity
                                    key={i}
                                    style={[s.sidebarNavItem, item.route === null && { backgroundColor: T.greenDim, borderColor: T.green + "25" }]}
                                    onPress={() => {
                                        closeSidebar();
                                        if (item.route === "/admin") switchToAdmin();
                                        else if (item.route) router.push(item.route as Href);
                                    }}
                                    activeOpacity={0.75}
                                >
                                    <MaterialCommunityIcons
                                        name={item.icon as any}
                                        size={20}
                                        color={item.route === null ? T.green : T.textSec}
                                    />
                                    <Text style={[s.sidebarNavLabel, item.route === null && { color: T.green }]}>
                                        {item.label}
                                    </Text>
                                    {item.route !== null && <Feather name="chevron-right" size={14} color={T.textMuted} />}
                                </TouchableOpacity>
                            ))}
                        </ScrollView>

                        <TouchableOpacity
                            style={[s.sidebarLogout, { marginBottom: insets.bottom + 16 }]}
                            onPress={async () => {
                                closeSidebar();
                                await AuthService.logout();
                                resetToLogin();
                            }}
                        >
                            <Feather name="log-out" size={18} color={T.red} />
                            <Text style={s.sidebarLogoutText}>{t('dash.signOut')}</Text>
                        </TouchableOpacity>
                    </Animated.View>
            </Modal>
        </AppBackground>
    );
}

// ─── REUSABLE UI COMPONENTS ──

function GlassCard({ style, children }: { style?: any; children: React.ReactNode }) {
    return (
        <View style={[s.glassCard, style]}>
            {children}
        </View>
    );
}

function SectionHeader({ title, icon }: { title: string; icon: string }) {
    return (
        <View style={s.sectionHeader}>
            <Text style={s.sectionHeaderText}>{icon} {title}</Text>
        </View>
    );
}

function StatTrioCard({ icon, value, label, accent, dim }: { icon: React.ReactNode; value: string; label: string; accent: string; dim: string }) {
    return (
        <View style={[s.trioCard, { borderColor: accent + "30", backgroundColor: dim }]}>
            {icon}
            <Text style={[s.trioValue, { color: accent }]}>{value}</Text>
            <Text style={s.trioLabel}>{label}</Text>
        </View>
    );
}

function CountCell({ value, unit }: { value: string; unit: string }) {
    return (
        <View style={s.countCell}>
            <Text style={s.countCellValue}>{value}</Text>
            <Text style={s.countCellUnit}>{unit}</Text>
        </View>
    );
}

function FeatureCard({ gradient, icon, title, sub, onPress }: {
    gradient: readonly [string, string, ...string[]]; icon: React.ReactNode; title: string; sub: string; onPress: () => void;
}) {
    return (
        <TouchableOpacity style={s.featureCard} onPress={onPress} activeOpacity={0.8}>
            <LinearGradient colors={gradient} style={s.featureGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                {icon}
                <Text style={s.featureTitle}>{title}</Text>
                <Text style={s.featureSub}>{sub}</Text>
            </LinearGradient>
        </TouchableOpacity>
    );
}

function QAItem({ icon, label, sub, onPress }: { icon: React.ReactNode; label: string; sub: string; onPress: () => void }) {
    return (
        <TouchableOpacity style={s.qaItem} onPress={onPress} activeOpacity={0.75}>
            <View style={s.qaIconWrap}>{icon}</View>
            <Text style={s.qaLabel}>{label}</Text>
            <Text style={s.qaSub}>{sub}</Text>
        </TouchableOpacity>
    );
}

function MiniProgress({ label, current, max, color }: { label: string; current: number; max: number; color: string }) {
    const pct = Math.min((current / max) * 100, 100);
    return (
        <View style={s.miniProg}>
            <View style={s.miniProgLabels}>
                <Text style={s.miniProgLabel}>{label}</Text>
                <Text style={s.miniProgLabel}>{current.toFixed(0)}/{max}</Text>
            </View>
            <View style={s.miniProgBar}>
                <View style={[s.miniProgFill, { width: `${pct}%`, backgroundColor: color }]} />
            </View>
        </View>
    );
}

function WinnerRow({ rank, initials, name, number, amount }: { rank: number; initials: string; name: string; number: number; amount: number }) {
    const rankColors = ["#F5C451", "#D2D8F7", "#CD7F32"];
    return (
        <View style={s.winnerRow}>
            <View style={[s.winnerRank, { backgroundColor: (rankColors[rank - 1] || T.textMuted) + "20" }]}>
                <Text style={[s.winnerRankText, { color: rankColors[rank - 1] || T.textMuted }]}>#{rank}</Text>
            </View>
            <View style={[s.winnerAvatar, { backgroundColor: T.purple + "30" }]}>
                <Text style={s.winnerAvatarText}>{initials}</Text>
            </View>
            <View style={s.winnerInfo}>
                <Text style={s.winnerName}>{name}</Text>
                <Text style={s.winnerNum}>Winning #{number}</Text>
            </View>
            <Text style={s.winnerAmount}>+₹{amount.toLocaleString('en-IN')}</Text>
        </View>
    );
}

function PerfCard({ icon, value, label, accent }: { icon: string; value: number; label: string; accent?: string }) {
    return (
        <GlassCard style={s.perfCard}>
            <Text style={s.perfIcon}>{icon}</Text>
            <Text style={[s.perfValue, { color: accent || T.white }]}>{value}</Text>
            <Text style={s.perfLabel}>{label}</Text>
        </GlassCard>
    );
}

function NavTab({ icon, label, onPress }: { icon: React.ReactNode; label: string; onPress?: () => void }) {
    return (
        <TouchableOpacity style={s.navTab} onPress={onPress} activeOpacity={0.7}>
            {icon}
            <Text style={s.navTabLabel}>{label}</Text>
        </TouchableOpacity>
    );
}

// ─── STYLESHEET ─────
/** Light sweep across the main action button. */
function Shimmer() {
    const x = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        const loop = Animated.loop(Animated.sequence([
            Animated.timing(x, { toValue: 1, duration: 1400, useNativeDriver: true }),
            Animated.delay(1600),
        ]));
        loop.start();
        return () => { loop.stop(); x.setValue(0); };
    }, [x]);
    return (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-220, 420] }) }, { skewX: "-20deg" }] }]}>
            <LinearGradient colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.35)", "rgba(255,255,255,0)"]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ width: 90, height: "100%" }} />
        </Animated.View>
    );
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function todayLabel() {
    const d = new Date();
    return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`.toUpperCase();
}

function StatCol({ value, label, icon }: { value: number; label: string; icon: React.ReactNode }) {
    return (
        <View style={s.statCol}>
            {icon}
            <Text style={s.statColValue}>{value ?? 0}</Text>
            <Text style={s.statColLabel}>{label}</Text>
        </View>
    );
}

const s = StyleSheet.create({
    broadcast: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, backgroundColor: "#FFFFFF", marginBottom: 14 },
    broadcastText: { flex: 1, color: "#172B4D", fontWeight: "700", fontSize: 13.5 },
    // ── Apple-widget layout ──
    widgetArea: { paddingHorizontal: WIDGET_PAD, width: "100%", maxWidth: 520, alignSelf: "center" },
    todayHead: { flexDirection: "row", alignItems: "flex-end", marginTop: 6, marginBottom: 16 },
    todayDate: { color: T.textSec, fontSize: 12, fontWeight: "700", letterSpacing: 1 },
    todayTitle: { color: T.white, fontSize: 30, fontWeight: "800", letterSpacing: -0.6, marginTop: 2 },
    fmtToggle: { flexDirection: "row", borderRadius: 10, padding: 2, backgroundColor: "rgba(0,0,0,0.18)" },
    fmtOpt: { color: "rgba(255,255,255,0.75)", fontSize: 11, fontWeight: "800", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: "hidden" },
    fmtOptOn: { backgroundColor: "#FFFFFF", color: "#1A8F63" },
    wPill: { color: "#fff", fontSize: 10, fontWeight: "800", backgroundColor: "rgba(0,0,0,0.18)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: "hidden" },
    timerRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4 },
    timerBig: { color: "#fff", fontSize: 50, fontWeight: "800", letterSpacing: -2, fontVariant: ["tabular-nums"] },
    timerSec: { fontSize: 28, color: "rgba(255,255,255,0.75)", letterSpacing: -1 },
    timerHint: { color: "rgba(255,255,255,0.85)", fontSize: 12.5, fontWeight: "600" },
    ringPct: { color: "#fff", fontSize: 15, fontWeight: "800" },
    ringSub: { color: "rgba(255,255,255,0.8)", fontSize: 9.5, fontWeight: "700", marginTop: -1 },
    smallBody: { flex: 1, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
    ctaShadow: { borderRadius: 26, shadowColor: T.green, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.45, shadowRadius: 18, elevation: 12 },
    ctaTile: { borderRadius: 26, padding: 18, flexDirection: "row", alignItems: "center", gap: 14, overflow: "hidden" },
    ctaIcon: { width: 54, height: 54, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.35)", alignItems: "center", justifyContent: "center" },
    inlineRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    bannerTitle: { color: "#fff", fontSize: 16, fontWeight: "800" },
    bannerSub: { color: "rgba(255,255,255,0.85)", fontSize: 12.5, marginTop: 2 },
    iconGrid: { flexDirection: "row", flexWrap: "wrap", marginBottom: 4 },
    whitePill: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", backgroundColor: "#fff", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, marginTop: 10 },
    whitePillText: { color: "#1E6BF0", fontWeight: "800", fontSize: 13 },
    refCodeBig: { color: "#fff", fontSize: 32, fontWeight: "900", letterSpacing: 4, marginTop: 2 },
    refStatsInline: { flexDirection: "row", gap: 18, marginTop: 4, marginBottom: 14 },
    refStatInline: { color: "rgba(255,255,255,0.85)", fontSize: 13, fontWeight: "600" },
    refStatNum: { color: "#fff", fontWeight: "800" },
    glassBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 12, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.2)" },
    glassBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
    statCols: { flexDirection: "row", alignItems: "center" },
    statCol: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 4 },
    statColValue: { color: "#172B4D", fontSize: 28, fontWeight: "800", letterSpacing: -0.8 },
    statColLabel: { color: "#8898AA", fontSize: 12, fontWeight: "600" },
    statDivider: { width: 1, height: 44, backgroundColor: "#E9ECEF" },
    flex1: { flex: 1 },
    center: { justifyContent: 'center', alignItems: 'center' },

    loadingLogoWrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    loadingLogoText: { fontSize: 28, fontWeight: '800', color: T.white, letterSpacing: 1 },
    loadingLabel: { marginTop: 12, color: T.textMuted, fontSize: 14 },

    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 54,
        paddingBottom: 16,
    },
    headerIconBtn: {
        width: 38, height: 38,
        borderRadius: 12,
        backgroundColor: T.glass,
        borderWidth: 1, borderColor: T.glassBorder,
        justifyContent: 'center', alignItems: 'center',
    },
    headerCenter: { flexDirection: 'row', alignItems: 'center' },
    headerLogo: { fontSize: 20, fontWeight: '800', color: T.white, letterSpacing: 0.5 },
    headerRight: { flexDirection: 'row', alignItems: 'center' },
    walletBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: T.greenDim,
        borderWidth: 1, borderColor: T.green + "30",
        borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, gap: 5,
    },
    walletAmount: { fontSize: 14, fontWeight: '700', color: T.green },

    greetRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginHorizontal: 20, marginBottom: 18,
    },
    greetHi: { fontSize: 20, fontWeight: '700', color: T.white },
    greetSub: { fontSize: 12, color: T.textMuted, marginTop: 2 },
    entryBadge: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1,
    },
    entryBadgeGreen: { backgroundColor: T.greenDim, borderColor: T.green + "30" },
    entryBadgeGold: { backgroundColor: T.goldDim, borderColor: T.gold + "30" },
    entryBadgeText: { fontSize: 12, fontWeight: '600' },

    statsRow: { flexDirection: 'row', marginHorizontal: 20, gap: 10, marginBottom: 14 },
    trioCard: {
        flex: 1, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 6,
        borderRadius: 18, borderWidth: 1, gap: 4,
    },
    trioValue: { fontSize: 16, fontWeight: '800' },
    trioLabel: { fontSize: 10, color: T.textMuted, fontWeight: '600', textTransform: 'uppercase', textAlign: 'center' },

    glassCard: {
        backgroundColor: T.glass,
        borderWidth: 1, borderColor: T.glassBorder,
        borderRadius: 22, marginHorizontal: 20, marginBottom: 14,
        padding: 18,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 6,
    },

    countdownCard: { alignItems: 'center' },
    countdownLabel: { fontSize: 12, color: T.textMuted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 14 },
    countdownRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    countCell: { alignItems: 'center', minWidth: 64, backgroundColor: T.bgCard, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: T.glassBorder },
    countCellValue: { fontSize: 32, fontWeight: '800', color: T.green, letterSpacing: 2 },
    countCellUnit: { fontSize: 9, color: T.textMuted, fontWeight: '700', letterSpacing: 1, marginTop: 2 },
    countdownColon: { fontSize: 28, fontWeight: '800', color: T.green, marginTop: -8 },
    countdownHint: { marginTop: 12, fontSize: 11, color: T.textMuted, textAlign: 'center' },

    ctaWrapper: { marginHorizontal: 20, marginBottom: 10 },
    ctaMain: {
        borderRadius: 24, paddingVertical: 22, paddingHorizontal: 24,
        shadowColor: T.green, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 16, elevation: 10,
    },
    ctaInner: { flexDirection: 'row', alignItems: 'center' },
    ctaTitle: { fontSize: 19, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.2 },
    ctaSub: { fontSize: 12.5, color: 'rgba(3,20,13,0.75)', marginTop: 3, fontWeight: '600' },

    pickSecondaryBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        gap: 8, marginHorizontal: 20, marginBottom: 20,
        paddingVertical: 12, borderRadius: 30,
        backgroundColor: T.purpleDim,
        borderWidth: 1, borderColor: T.purple + "30",
    },
    pickSecondaryText: { fontSize: 14, fontWeight: '600', color: T.purple },

    infoRow: { flexDirection: 'row', marginHorizontal: 20, gap: 10, marginBottom: 14 },
    infoCard: {
        flex: 1, padding: 14, borderRadius: 18, borderWidth: 1,
        backgroundColor: T.glass, gap: 3,
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 3,
    },
    infoCardLabel: { fontSize: 9, color: T.textMuted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 4 },
    infoCardValue: { fontSize: 20, fontWeight: '800' },
    infoCardSub: { fontSize: 9, color: T.textMuted },

    extraPicksBanner: {
        borderColor: T.gold + "30",
    },
    extraPicksLeft: { flexDirection: 'row', alignItems: 'center' },
    extraPicksTitle: { fontSize: 14, fontWeight: '700' },
    extraPicksSub: { fontSize: 12, color: T.textMuted, marginTop: 2 },

    featureRow: { flexDirection: 'row', marginHorizontal: 20, gap: 10, marginBottom: 8 },
    featureCard: { flex: 1, borderRadius: 18, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6 },
    featureGrad: { padding: 16, gap: 6, minHeight: 110, justifyContent: 'flex-end' },
    featureTitle: { fontSize: 13, fontWeight: '800', color: '#fff' },
    featureSub: { fontSize: 10, color: 'rgba(255,255,255,0.7)' },

    sectionHeader: { marginHorizontal: 20, marginTop: 8, marginBottom: 12 },
    sectionHeaderText: { fontSize: 16, fontWeight: '700', color: T.white },

    qaGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: 20, gap: 10, marginBottom: 14 },
    qaItem: {
        width: (SCREEN_WIDTH - 40 - 30) / 4,
        backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
        borderRadius: 16, padding: 12, alignItems: 'center', gap: 4,
    },
    qaIconWrap: {
        width: 40, height: 40, borderRadius: 20,
        backgroundColor: T.bgCard, justifyContent: 'center', alignItems: 'center',
        marginBottom: 2,
    },
    qaLabel: { fontSize: 11, fontWeight: '700', color: T.white, textAlign: 'center' },
    qaSub: { fontSize: 9, color: T.textMuted, textAlign: 'center' },

    dualCardRow: { flexDirection: 'row', marginHorizontal: 20, gap: 12, marginBottom: 8 },
    dualCard: {
        flex: 1, marginHorizontal: 0,
    },
    dualCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
    dualCardTitle: { fontSize: 12, fontWeight: '700', color: T.textSec, textTransform: 'uppercase', letterSpacing: 0.5 },
    walletBig: { fontSize: 26, fontWeight: '900', color: T.green },
    walletEarned: { fontSize: 10, color: T.textMuted, marginTop: 2 },
    dualCardBtn: {
        borderWidth: 1, borderRadius: 12, paddingVertical: 8, alignItems: 'center', marginTop: 8,
    },
    dualCardBtnText: { fontSize: 12, fontWeight: '700' },
    streakBig: { fontSize: 36, textAlign: 'center' },
    streakDays: { fontSize: 18, fontWeight: '800', color: T.white, textAlign: 'center', marginBottom: 4 },
    streakHint: { fontSize: 10, color: T.textMuted, textAlign: 'center', marginTop: 4 },

    miniProg: { marginTop: 10 },
    miniProgLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
    miniProgLabel: { fontSize: 10, color: T.textMuted },
    miniProgBar: { height: 4, backgroundColor: T.bgCard, borderRadius: 2, overflow: 'hidden' },
    miniProgFill: { height: '100%', borderRadius: 2 },

    winnersCard: {},
    winnerRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#EEF1F6", gap: 10 },
    winnerRank: { width: 28, height: 28, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
    winnerRankText: { fontSize: 11, fontWeight: '800' },
    winnerAvatar: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
    winnerAvatarText: { fontSize: 12, fontWeight: '700', color: "#5E72E4" },
    winnerInfo: { flex: 1 },
    winnerName: { fontSize: 13, fontWeight: '600', color: "#172B4D" },
    winnerNum: { fontSize: 11, color: "#8898AA" },
    winnerAmount: { fontSize: 14, fontWeight: '800', color: '#2DCE89' },
    viewAllBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 14, paddingTop: 10 },
    viewAllText: { fontSize: 13, fontWeight: '600', color: T.green },
    emptyState: { alignItems: 'center', paddingVertical: 24, gap: 8 },
    emptyStateText: { color: "#8898AA", fontSize: 13 },

    referralCard: {},
    refCodeRow: { marginBottom: 14 },
    refCodeLabel: { fontSize: 10, color: T.textMuted, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 },
    refCodeBox: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        backgroundColor: T.bgCard, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
        borderWidth: 1, borderStyle: 'dashed', borderColor: T.green + "40",
    },
    refCode: { fontSize: 16, fontWeight: '800', color: T.green, letterSpacing: 2 },
    copyBtn: {
        width: 32, height: 32, borderRadius: 8,
        backgroundColor: T.greenDim, justifyContent: 'center', alignItems: 'center',
    },
    refStatsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 14, gap: 20 },
    refStat: { alignItems: 'center' },
    refStatValue: { fontSize: 22, fontWeight: '800', color: T.white },
    refStatLabel: { fontSize: 11, color: T.textMuted, marginTop: 2 },
    refStatDivider: { width: 1, height: 30, backgroundColor: T.divider },
    waBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        paddingVertical: 12, borderRadius: 12,
        backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
        marginBottom: 8,
    },
    waBtnText: { fontSize: 13, fontWeight: '600', color: T.textSec },

    perfRow: { flexDirection: 'row', marginHorizontal: 20, gap: 10, marginBottom: 14 },
    perfCard: { flex: 1, marginHorizontal: 0, alignItems: 'center', paddingVertical: 18 },
    perfIcon: { fontSize: 28, marginBottom: 6 },
    perfValue: { fontSize: 24, fontWeight: '900' },
    perfLabel: { fontSize: 10, color: T.textMuted, marginTop: 3, fontWeight: '600', textTransform: 'uppercase' },

    premiumBanner: { padding: 0, overflow: 'hidden' },
    premiumGrad: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        padding: 20, borderRadius: 22,
    },
    premiumLeft: { flex: 1 },
    premiumBadge: {
        backgroundColor: T.purple, borderRadius: 20,
        paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start', marginBottom: 8,
    },
    premiumBadgeText: { fontSize: 10, fontWeight: '800', color: '#fff', letterSpacing: 1 },
    premiumTitle: { fontSize: 16, fontWeight: '800', color: T.white, marginBottom: 4 },
    premiumSub: { fontSize: 11, color: T.textMuted },
    premiumBtn: {
        backgroundColor: T.purple, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center',
        shadowColor: T.purple, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 8, elevation: 6,
    },
    premiumBtnText: { fontSize: 13, fontWeight: '800', color: '#fff' },
    premiumBtnPrice: { fontSize: 10, color: 'rgba(255,255,255,0.7)', marginTop: 2 },

    bottomNav: {
        position: 'absolute', bottom: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around',
        backgroundColor: "#1E2F5C",
        borderTopWidth: 1, borderTopColor: T.divider,
        paddingBottom: 24, paddingTop: 12,
        shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 20,
    },
    navTab: {
        alignItems: 'center', justifyContent: 'center',
        paddingVertical: 4,
        flex: 1,
    },
    navTabLabel: {
        fontSize: 10,
        color: T.textMuted,
        fontWeight: '500',
        marginTop: 4,
    },

    moreMenuContainer: {
        backgroundColor: "#18181C",
        borderWidth: 1, borderColor: T.glassBorder,
        borderRadius: 20,
        paddingVertical: 10,
        paddingHorizontal: 5,
        width: 200,
    },
    moreMenuItem: {
        flexDirection: 'row', alignItems: 'center', gap: 12,
        paddingVertical: 14, paddingHorizontal: 16,
        borderRadius: 12,
        marginVertical: 2,
    },
    moreMenuText: {
        fontSize: 15,
        fontWeight: '600',
        color: T.white,
    },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    darkModal: {
        backgroundColor: "#18181C",
        borderWidth: 1, borderColor: T.glassBorder,
        borderRadius: 28, padding: 28, width: '100%', alignItems: 'center',
    },
    darkModalIcon: {
        width: 68, height: 68, borderRadius: 34,
        backgroundColor: T.goldDim, justifyContent: 'center', alignItems: 'center', marginBottom: 16,
    },
    darkModalTitle: { fontSize: 20, fontWeight: '800', color: T.white, textAlign: 'center', marginBottom: 8 },
    darkModalBody: { fontSize: 14, color: T.textSec, textAlign: 'center', lineHeight: 22, marginBottom: 24 },
    darkModalBtns: { flexDirection: 'row', width: '100%', gap: 10 },
    darkBtnGhost: {
        flex: 1, paddingVertical: 14, borderRadius: 30,
        borderWidth: 1, borderColor: T.glassBorder, alignItems: 'center',
    },
    darkBtnGhostText: { fontSize: 14, fontWeight: '700', color: T.textSec },
    darkBtnPrimary: {
        flex: 1, paddingVertical: 14, borderRadius: 30,
        backgroundColor: T.green, alignItems: 'center', flexDirection: 'row', justifyContent: 'center',
    },
    darkBtnPrimaryText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },

    inputLabel: { fontSize: 12, fontWeight: '600', color: T.textSec, marginBottom: 6, alignSelf: 'flex-start', width: '100%' },
    darkInput: {
        width: '100%',
        backgroundColor: T.bgCard, borderWidth: 1, borderColor: T.glassBorder,
        borderRadius: 14, padding: 14, fontSize: 14, color: T.white, marginBottom: 12,
    },

    sidebarOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.65)',
        zIndex: 100,
    },
    sidebar: {
        position: 'absolute', top: 0, left: 0, bottom: 0,
        width: SCREEN_WIDTH * 0.78,
        backgroundColor: "#1E2F5C",
        borderRightWidth: 1, borderRightColor: T.glassBorder,
        zIndex: 101,
        shadowColor: '#000', shadowOffset: { width: 6, height: 0 }, shadowOpacity: 0.5, shadowRadius: 20, elevation: 30,
    },
    sidebarHeader: {
        paddingTop: 54, paddingHorizontal: 20, paddingBottom: 18,
        borderBottomWidth: 1, borderBottomColor: T.divider,
    },
    sidebarUserRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
    sidebarAvatar: {
        width: 46, height: 46, borderRadius: 23,
        backgroundColor: T.greenDim, borderWidth: 2, borderColor: T.green + "50",
        justifyContent: 'center', alignItems: 'center',
    },
    sidebarAvatarText: { fontSize: 20, fontWeight: '800', color: T.green },
    sidebarName: { fontSize: 16, fontWeight: '800', color: T.white },
    sidebarEmail: { fontSize: 11, color: T.textMuted, marginTop: 2 },
    sidebarCloseBtn: {
        width: 32, height: 32, borderRadius: 16,
        backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
        justifyContent: 'center', alignItems: 'center',
    },
    sidebarWalletPill: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: T.bgCard, borderRadius: 12, borderWidth: 1, borderColor: T.green + "20",
        paddingHorizontal: 12, paddingVertical: 8,
    },
    sidebarWalletText: { fontSize: 12, fontWeight: '700', color: T.white },
    sidebarWalletDivider: { width: 1, height: 14, backgroundColor: T.divider, marginHorizontal: 4 },
    sidebarNav: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 },
    sidebarNavTitle: {
        fontSize: 10, fontWeight: '800', color: T.textMuted,
        textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: 8,
    },
    sidebarNavItem: {
        flexDirection: 'row', alignItems: 'center', gap: 12,
        paddingVertical: 11, paddingHorizontal: 12, borderRadius: 14,
        marginBottom: 4, borderWidth: 1, borderColor: 'transparent',
    },
    sidebarNavLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: T.textSec },
    sidebarLogout: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        marginHorizontal: 16, marginTop: 8,
        paddingVertical: 14, paddingHorizontal: 16,
        backgroundColor: "rgba(255,92,92,0.08)",
        borderRadius: 14, borderWidth: 1, borderColor: T.red + "25",
    },
    sidebarLogoutText: { fontSize: 14, fontWeight: '700', color: T.red },
});
