// app/referral/index.tsx
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AuthService from '../../utils/auth';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as Clipboard from "expo-clipboard";
import ApiService from '../../utils/api';
import React, { useCallback, useEffect, useRef, useState } from 'react';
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

import { BASE_URL } from '@/constants/config';
const REGISTRATION_BONUS = 10;

// ─── DESIGN TOKENS ─────────────────────────────────────────
const T = {
    bg: '#09090B',
    bgCard: '#111114',
    glass: 'rgba(255,255,255,0.04)',
    glassBorder: 'rgba(255,255,255,0.08)',
    green: '#9BE22D',
    greenGlow: '#B8FF3D',
    greenDim: 'rgba(155,226,45,0.15)',
    purple: '#8B5CF6',
    purpleDim: 'rgba(139,92,246,0.15)',
    blue: '#3B82F6',
    gold: '#F5C451',
    red: '#FF5C5C',
    white: '#FFFFFF',
    textSec: '#B5B5B5',
    textMuted: '#707070',
    divider: 'rgba(255,255,255,0.08)',
};

export default function ReferralScreen() {
    // ─── STATE (unchanged) ─────────────────────────────────
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [stats, setStats] = useState({ total_referrals: 0, total_earnings: 0 });
    const [referredUsers, setReferredUsers] = useState<any[]>([]);
    const [leaderboard, setLeaderboard] = useState<any[]>([]);
    const [refCode, setRefCode] = useState('');
    const [error, setError] = useState('');
    const isMountedRef = useRef(true);

    // Animation
    const fadeAnim = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
    }, []);

    // ─── HELPERS (unchanged) ──────────────────────────────
    const getAuthHeaders = async () => {
        const token = await AuthService.getValidAccessToken();

        if (!token) {
            await AuthService.logout();
            router.replace('/auth/login');
            return null;
        }

        return {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
        };
    };

    const safeJson = async (res: Response) => {
        const text = await res.text();
        try {
            return JSON.parse(text);
        } catch (e) {
            console.error('Failed to parse JSON. Response starts with:', text.substring(0, 100));
            return null;
        }
    };

    const fetchReferralData = useCallback(async () => {
        setLoading(true);
        setError('');

        try {
            const [usersRes, lbRes] = await Promise.all([
                ApiService.get('/api/referral/referred-users/'),
                ApiService.get('/api/leaderboard/'),
            ]);

            if (!isMountedRef.current) return;

            const usersData = await safeJson(usersRes);
            const lbData = await safeJson(lbRes);

            console.log('Users data:', usersData);
            console.log('Leaderboard data:', lbData);

            if (usersData && usersData.success) {
                setRefCode(usersData.referral_code || '');
                const users = usersData.referred_users || [];
                setReferredUsers(users);

                const totalEarned = users.reduce(
                    (sum: number, user: any) => sum + Number(user.earned || 0),
                    0
                );
                setStats({
                    total_referrals: users.length,
                    total_earnings: totalEarned,
                });
            } else {
                setError(usersData?.error || 'Unable to load referral data');
                setReferredUsers([]);
            }

            if (lbData && lbData.success) {
                setLeaderboard(lbData.leaderboard || []);
            }
        } catch (err: any) {
            if (err?.message === 'SESSION_EXPIRED') {
                router.replace('/auth/login');
                return;
            }
            console.error('Referral Error:', err);
            if (isMountedRef.current) {
                setError('Network error – please make sure your server is running.');
            }
        } finally {
            if (isMountedRef.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, []);

    useEffect(() => {
        isMountedRef.current = true;
        fetchReferralData();
        return () => { isMountedRef.current = false; };
    }, [fetchReferralData]);

    const onRefresh = () => {
        setRefreshing(true);
        fetchReferralData();
    };

    const copyReferralCode = async () => {
        if (refCode) {
            await Clipboard.setStringAsync(refCode);
            Alert.alert('Copied', `Code ${refCode} copied!`);
        }
    };

    const shareWhatsApp = () => {
        const message = `Join me on Rozona! Use code: ${refCode} to get bonus ₹${REGISTRATION_BONUS}!`;
        const url = `whatsapp://send?text=${encodeURIComponent(message)}`;
        Linking.openURL(url).catch(() => Alert.alert('WhatsApp not installed'));
    };

    // ─── LOADING ────────────────────────────────────────
    if (loading && !refreshing) {
        return (
            <View style={[styles.centered, { backgroundColor: T.bg }]}>
                <ActivityIndicator size="large" color={T.green} />
                <Text style={styles.loadingText}>Loading referrals…</Text>
            </View>
        );
    }

    return (
        <ScrollView
            style={styles.container}
            contentContainerStyle={styles.content}
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={T.green} />
            }
        >
            <Animated.View style={{ opacity: fadeAnim }}>
                {/* ── HEADER ── */}
                <LinearGradient colors={[T.bgCard, T.bg]} style={styles.header}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                        <Feather name="arrow-left" size={22} color={T.white} />
                    </TouchableOpacity>
                    <View style={{ marginLeft: 12 }}>
                        <Text style={styles.headerTitle}>Invite & Earn</Text>
                        <Text style={styles.headerSub}>Share your code, earn rewards</Text>
                    </View>
                </LinearGradient>

                {/* ── REFERRAL CODE CARD ── */}
                <View style={styles.glassCard}>
                    <View style={styles.codeHeader}>
                        <MaterialCommunityIcons name="ticket-percent-outline" size={20} color={T.green} />
                        <Text style={styles.codeLabel}>Your Referral Code</Text>
                    </View>
                    <View style={styles.codeRow}>
                        <Text style={styles.codeText}>{refCode || 'LOADING'}</Text>
                        <TouchableOpacity style={styles.copyBtn} onPress={copyReferralCode}>
                            <Feather name="copy" size={16} color={T.green} />
                            <Text style={styles.copyBtnText}>Copy</Text>
                        </TouchableOpacity>
                    </View>
                    <TouchableOpacity style={styles.shareBtn} onPress={shareWhatsApp}>
                        <Ionicons name="logo-whatsapp" size={18} color="#25D366" />
                        <Text style={styles.shareBtnText}>Share on WhatsApp</Text>
                    </TouchableOpacity>
                </View>

                {/* ── STATS ── */}
                <View style={styles.statsGrid}>
                    <View style={[styles.glassCard, styles.statCard]}>
                        <Feather name="users" size={20} color={T.green} />
                        <Text style={styles.statValue}>{stats.total_referrals}</Text>
                        <Text style={styles.statLabel}>Total Referrals</Text>
                    </View>
                    <View style={[styles.glassCard, styles.statCard]}>
                        <MaterialCommunityIcons name="cash-multiple" size={20} color={T.gold} />
                        <Text style={[styles.statValue, { color: T.gold }]}>₹{stats.total_earnings.toFixed(0)}</Text>
                        <Text style={styles.statLabel}>Total Earned</Text>
                    </View>
                </View>

                {/* ── HOW IT WORKS ── */}
                <View style={styles.glassCard}>
                    <View style={styles.sectionHeader}>
                        <Feather name="info" size={18} color={T.textSec} />
                        <Text style={styles.sectionTitle}>How It Works</Text>
                    </View>
                    <View style={styles.flowRow}>
                        <FlowStep icon={<Feather name="share-2" size={22} color={T.purple} />} title="Share Code" desc="Friend registers" />
                        <FlowStep icon={<MaterialCommunityIcons name="gift-outline" size={22} color={T.green} />} title="Get ₹10" desc="Instant reward" />
                        <FlowStep icon={<Feather name="dollar-sign" size={22} color={T.gold} />} title="Earn ₹500" desc="When friend withdraws" />
                    </View>
                </View>

                {/* ── MY REFERRALS ── */}
                <View style={styles.glassCard}>
                    <View style={styles.sectionHeader}>
                        <Feather name="list" size={18} color={T.textSec} />
                        <Text style={styles.sectionTitle}>My Referrals ({referredUsers.length})</Text>
                    </View>
                    {error !== '' && (
                        <View style={styles.errorCard}>
                            <Feather name="alert-circle" size={18} color={T.red} />
                            <Text style={styles.errorText}>{error}</Text>
                        </View>
                    )}
                    {referredUsers.length === 0 ? (
                        <View style={styles.emptyState}>
                            <MaterialCommunityIcons name="account-group-outline" size={40} color={T.textMuted} />
                            <Text style={styles.emptyText}>No referrals yet. Share your code!</Text>
                        </View>
                    ) : (
                        referredUsers.map((user, idx) => (
                            <View key={user.id || idx} style={styles.userRow}>
                                <View style={styles.userAvatar}>
                                    <Text style={styles.userAvatarText}>
                                        {user.name ? user.name.charAt(0).toUpperCase() : '?'}
                                    </Text>
                                </View>
                                <View style={styles.userInfo}>
                                    <Text style={styles.userName}>{user.name}</Text>
                                    <Text style={styles.userUsername}>@{user.username}</Text>
                                    {user.joined_date && (
                                        <Text style={styles.joinedDate}>Joined {user.joined_date}</Text>
                                    )}
                                </View>
                                <View style={styles.earnedBadge}>
                                    <Text style={styles.earned}>₹{Number(user.earned).toFixed(0)}</Text>
                                </View>
                            </View>
                        ))
                    )}
                </View>

                {/* ── LEADERBOARD ── */}
                {leaderboard.length > 0 && (
                    <View style={styles.glassCard}>
                        <View style={styles.sectionHeader}>
                            <MaterialCommunityIcons name="trophy-outline" size={18} color={T.gold} />
                            <Text style={styles.sectionTitle}>Top Referrers</Text>
                        </View>
                        {leaderboard.slice(0, 5).map((item, idx) => (
                            <View key={idx} style={styles.lbRow}>
                                <View style={[styles.rankBadge, idx === 0 && { backgroundColor: T.gold }, idx === 1 && { backgroundColor: T.textSec }, idx === 2 && { backgroundColor: '#CD7F32' }]}>
                                    <Text style={styles.rankText}>{item.rank}</Text>
                                </View>
                                <Text style={styles.lbName}>{item.username}</Text>
                                <Text style={styles.lbEarnings}>₹{Number(item.earnings).toFixed(0)}</Text>
                            </View>
                        ))}
                    </View>
                )}
            </Animated.View>
        </ScrollView>
    );
}

// ─── SUB-COMPONENTS ─────────────────────────────────
function FlowStep({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
    return (
        <View style={styles.flowStep}>
            <View style={styles.flowIconWrap}>{icon}</View>
            <Text style={styles.flowTitle}>{title}</Text>
            <Text style={styles.flowDesc}>{desc}</Text>
        </View>
    );
}

// ─── STYLES ──────────────────────────────────────────
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: T.bg },
    content: { paddingBottom: 60 },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    loadingText: { marginTop: 12, color: T.textMuted, fontSize: 14 },

    // Header
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 20,
        paddingTop: 60,
        paddingBottom: 24,
        borderBottomWidth: 1,
        borderBottomColor: T.divider,
    },
    backBtn: {
        width: 38, height: 38,
        borderRadius: 12,
        backgroundColor: T.glass,
        borderWidth: 1, borderColor: T.glassBorder,
        justifyContent: 'center', alignItems: 'center',
    },
    headerTitle: { fontSize: 22, fontWeight: '800', color: T.white },
    headerSub: { fontSize: 13, color: T.textSec, marginTop: 2 },

    // Glass card
    glassCard: {
        backgroundColor: T.glass,
        borderWidth: 1, borderColor: T.glassBorder,
        borderRadius: 24, marginHorizontal: 20, marginBottom: 16,
        padding: 18,
    },

    // Code card
    codeHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
    codeLabel: { fontSize: 14, fontWeight: '600', color: T.textSec },
    codeRow: {
        flexDirection: 'row', alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: T.bgCard,
        borderRadius: 14,
        paddingHorizontal: 16, paddingVertical: 14,
        borderWidth: 1, borderColor: T.glassBorder,
        marginBottom: 14,
    },
    codeText: {
        fontSize: 20, fontWeight: '800', color: T.green,
        fontFamily: 'monospace', letterSpacing: 2,
    },
    copyBtn: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: T.greenDim,
        borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8,
    },
    copyBtnText: { fontWeight: '700', color: T.green, fontSize: 13 },
    shareBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        backgroundColor: 'rgba(37,211,102,0.1)',
        borderWidth: 1, borderColor: 'rgba(37,211,102,0.25)',
        borderRadius: 14, paddingVertical: 14,
    },
    shareBtnText: { fontWeight: '700', color: '#25D366', fontSize: 14 },

    // Stats
    statsGrid: { flexDirection: 'row', marginHorizontal: 20, gap: 10, marginBottom: 16 },
    statCard: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 18,
        paddingHorizontal: 10,
    },
    statValue: { fontSize: 22, fontWeight: '800', color: T.white, marginTop: 8 },
    statLabel: { fontSize: 11, color: T.textMuted, marginTop: 4, fontWeight: '600' },

    // Section
    sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
    sectionTitle: { fontSize: 16, fontWeight: '700', color: T.white },

    // How it works
    flowRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        marginTop: 8,
    },
    flowStep: {
        alignItems: 'center',
        width: '30%',
    },
    flowIconWrap: {
        width: 48, height: 48, borderRadius: 24,
        backgroundColor: T.bgCard,
        borderWidth: 1, borderColor: T.glassBorder,
        justifyContent: 'center', alignItems: 'center',
        marginBottom: 8,
    },
    flowTitle: { fontWeight: '700', fontSize: 13, color: T.white, textAlign: 'center' },
    flowDesc: { fontSize: 11, color: T.textMuted, marginTop: 4, textAlign: 'center' },

    // User list
    userRow: {
        flexDirection: 'row', alignItems: 'center',
        paddingVertical: 14,
        borderBottomWidth: 1, borderBottomColor: T.divider,
    },
    userAvatar: {
        width: 40, height: 40, borderRadius: 20,
        backgroundColor: T.greenDim,
        justifyContent: 'center', alignItems: 'center',
        marginRight: 12,
    },
    userAvatarText: { fontSize: 16, fontWeight: '700', color: T.green },
    userInfo: { flex: 1 },
    userName: { fontWeight: '600', fontSize: 14, color: T.white },
    userUsername: { fontSize: 12, color: T.textSec, marginTop: 2 },
    joinedDate: { fontSize: 11, color: T.textMuted, marginTop: 4 },
    earnedBadge: {
        backgroundColor: T.greenDim,
        borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6,
    },
    earned: { fontWeight: '700', color: T.green, fontSize: 13 },

    // Error & empty
    errorCard: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        backgroundColor: 'rgba(255,92,92,0.1)', borderRadius: 12,
        padding: 12, marginBottom: 12,
        borderWidth: 1, borderColor: T.red + '30',
    },
    errorText: { color: T.red, fontSize: 13, fontWeight: '500' },
    emptyState: { alignItems: 'center', paddingVertical: 30 },
    emptyText: { color: T.textMuted, marginTop: 8, fontSize: 13 },

    // Leaderboard
    lbRow: {
        flexDirection: 'row', alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1, borderBottomColor: T.divider,
    },
    rankBadge: {
        width: 30, height: 30, borderRadius: 8,
        backgroundColor: T.glassBorder,
        justifyContent: 'center', alignItems: 'center',
        marginRight: 12,
    },
    rankText: { fontWeight: '800', fontSize: 13, color: T.white },
    lbName: { flex: 1, fontWeight: '600', color: T.white },
    lbEarnings: { fontWeight: '700', color: T.green, fontSize: 14 },
});