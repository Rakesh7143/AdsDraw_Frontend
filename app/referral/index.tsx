// app/referral/index.tsx — Argon-style "Invite & Earn"
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, Linking, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppBackground from '@/components/ui/AppBackground';
import { TAB_BAR_SPACE } from '@/components/UserTabBar';
import Avatar from '@/components/ui/Avatar';
import GlassCard from '@/components/ui/GlassCard';
import GradientButton from '@/components/ui/GradientButton';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { Brand, Card, IconShape, IconTone } from '@/constants/brand';
import { WEBSITE_URL } from '@/constants/config';
import ApiService from '../../utils/api';
import { resetToLogin } from '@/utils/navigation';

// Mirrors backend settings.REFERRAL_* values
const SIGNUP_BONUS = 10;
const ACTIVE_BONUS = 40;
const ACTIVE_DAYS = 10;
const WITHDRAW_BONUS = 500;

type ReferredUser = {
    id: number;
    name: string;
    username: string;
    earned: number;
    active_days?: number;
    required_days?: number;
    activity_reward_paid?: boolean;
    joined_date?: string;
};
type Leader = { rank: number; username: string; referral_count?: number; earnings: number };

export default function ReferralScreen() {
    const insets = useSafeAreaInsets();
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [users, setUsers] = useState<ReferredUser[]>([]);
    const [leaderboard, setLeaderboard] = useState<Leader[]>([]);
    const [refCode, setRefCode] = useState('');
    const [error, setError] = useState('');
    const mounted = useRef(true);
    const fade = useRef(new Animated.Value(0)).current;

    const safeJson = async (res: Response) => {
        try {
            return JSON.parse(await res.text());
        } catch {
            return null;
        }
    };

    const load = useCallback(async () => {
        setError('');
        try {
            const [usersRes, lbRes] = await Promise.all([
                ApiService.get('/api/referral/referred-users/'),
                ApiService.get('/api/leaderboard/'),
            ]);
            if (!mounted.current) return;
            const usersData = await safeJson(usersRes);
            const lbData = await safeJson(lbRes);

            if (usersData?.success) {
                setRefCode(usersData.referral_code || '');
                setUsers(usersData.referred_users || []);
            } else {
                setError(usersData?.error || 'Unable to load referral data');
                setUsers([]);
            }
            if (lbData?.success) setLeaderboard(lbData.leaderboard || []);
        } catch (err: any) {
            if (err?.message === 'SESSION_EXPIRED') {
                resetToLogin();
                return;
            }
            if (mounted.current) setError('Network error – please check your connection.');
        } finally {
            if (mounted.current) {
                setLoading(false);
                setRefreshing(false);
                Animated.timing(fade, { toValue: 1, duration: 450, useNativeDriver: true }).start();
            }
        }
    }, [fade]);

    useEffect(() => {
        mounted.current = true;
        load();
        return () => {
            mounted.current = false;
        };
    }, [load]);

    const totalEarned = users.reduce((sum, u) => sum + Number(u.earned || 0), 0);
    const activeFriends = users.filter((u) => u.activity_reward_paid).length;
    const message = `Join me on Roz Pick! Use my code ${refCode} when you sign up and start winning daily.\n\n${WEBSITE_URL}`;

    const copyCode = async () => {
        if (!refCode) return;
        await Clipboard.setStringAsync(refCode);
        Alert.alert('Copied', `Code ${refCode} copied to clipboard.`);
    };
    const shareAny = () => refCode && Share.share({ message }).catch(() => {});
    const shareWhatsApp = () =>
        refCode && Linking.openURL(`whatsapp://send?text=${encodeURIComponent(message)}`).catch(() => Alert.alert('WhatsApp', 'WhatsApp is not installed'));

    return (
        <AppBackground>
            <ScrollView
                contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_SPACE }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => {
                            setRefreshing(true);
                            load();
                        }}
                        tintColor="#FFFFFF"
                        colors={[Brand.indigo]}
                    />
                }
            >
                <ScreenHeader title="Invite & Earn" subtitle="Share your code, earn rewards" />

                <View style={styles.body}>
                    {/* ─── HERO: code + share ─── */}
                    <View style={styles.hero}>
                        <LinearGradient colors={['#F5365C', '#F56036']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                        <View style={[styles.heroCircle, { right: -60, top: -60, width: 180, height: 180 }]} />
                        <View style={[styles.heroCircle, { left: -30, bottom: -40, width: 110, height: 110 }]} />

                        <View style={styles.heroTop}>
                            <View style={styles.heroIcon}>
                                <MaterialCommunityIcons name="gift-outline" size={26} color="#FFFFFF" />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.heroTitle}>Earn up to ₹{SIGNUP_BONUS + ACTIVE_BONUS + WITHDRAW_BONUS}</Text>
                                <Text style={styles.heroSub}>for every friend you invite</Text>
                            </View>
                        </View>

                        <Pressable onPress={copyCode} style={({ pressed }) => [styles.codeBox, pressed && { opacity: 0.85 }]}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.codeLabel}>YOUR CODE</Text>
                                <Text style={styles.code} numberOfLines={1} adjustsFontSizeToFit>
                                    {loading ? '········' : refCode || '—'}
                                </Text>
                            </View>
                            <View style={styles.copyChip}>
                                <Feather name="copy" size={14} color="#F5365C" />
                                <Text style={styles.copyText}>Copy</Text>
                            </View>
                        </Pressable>

                        <View style={styles.heroActions}>
                            <GradientButton
                                title="WhatsApp"
                                variant="white"
                                compact
                                icon={<Ionicons name="logo-whatsapp" size={17} color="#25D366" />}
                                onPress={shareWhatsApp}
                                style={{ flex: 1 }}
                            />
                            <GradientButton
                                title="More"
                                variant="ghost"
                                compact
                                icon={<Feather name="share-2" size={15} color="#FFFFFF" />}
                                onPress={shareAny}
                                style={{ flex: 1 }}
                            />
                        </View>
                    </View>

                    <Animated.View style={{ opacity: fade }}>
                        {/* ─── STATS ─── */}
                        <View style={styles.statsRow}>
                            <StatCard tone="primary" icon="people" value={String(users.length)} label="Friends invited" />
                            <StatCard tone="success" icon="cash" value={`₹${totalEarned.toFixed(0)}`} label="Total earned" />
                            <StatCard tone="warning" icon="flash" value={String(activeFriends)} label="Active friends" />
                        </View>

                        {/* ─── HOW IT WORKS (timeline) ─── */}
                        <Text style={styles.sectionTitle}>How it works</Text>
                        <GlassCard>
                            <Step n={1} tone="primary" icon="share-social" title="Share your code" desc="Send it on WhatsApp or any app." />
                            <Step n={2} tone="success" icon="person-add" title={`₹${SIGNUP_BONUS} when they join`} desc="Credited instantly when your friend signs up with your code." />
                            <Step n={3} tone="warning" icon="calendar" title={`₹${ACTIVE_BONUS} after ${ACTIVE_DAYS} active days`} desc={`Your friend plays on ${ACTIVE_DAYS} different days.`} />
                            <Step n={4} tone="gold" icon="trophy" title={`₹${WITHDRAW_BONUS} on first withdrawal`} desc="Paid when your friend makes their first withdrawal." last />
                        </GlassCard>

                        {/* ─── MY REFERRALS ─── */}
                        <View style={styles.sectionHead}>
                            <Text style={[styles.sectionTitle, { marginTop: 0, marginBottom: 0 }]}>My referrals</Text>
                            <View style={styles.countPill}>
                                <Text style={styles.countText}>{users.length}</Text>
                            </View>
                        </View>
                        <GlassCard padded={false}>
                            {error !== '' && (
                                <View style={styles.errorBox}>
                                    <Feather name="alert-circle" size={16} color={Brand.danger} />
                                    <Text style={styles.errorText}>{error}</Text>
                                </View>
                            )}
                            {loading ? (
                                [0, 1].map((i) => (
                                    <View key={i} style={[styles.userRow, i === 0 && styles.divider]}>
                                        <View style={[styles.skeleton, { width: 44, height: 44, borderRadius: 22 }]} />
                                        <View style={{ flex: 1, gap: 8 }}>
                                            <View style={[styles.skeleton, { width: '55%', height: 12 }]} />
                                            <View style={[styles.skeleton, { width: '35%', height: 10 }]} />
                                        </View>
                                    </View>
                                ))
                            ) : users.length === 0 ? (
                                <View style={styles.empty}>
                                    <View style={[styles.emptyIcon, { backgroundColor: IconShape.primary.bg }]}>
                                        <MaterialCommunityIcons name="account-group-outline" size={30} color={IconShape.primary.fg} />
                                    </View>
                                    <Text style={styles.emptyTitle}>No referrals yet</Text>
                                    <Text style={styles.emptyText}>Share your code — friends who join will show up here.</Text>
                                    <GradientButton title="Share my code" compact onPress={shareAny} style={{ alignSelf: 'stretch', marginTop: 12 }} />
                                </View>
                            ) : (
                                users.map((u, idx) => {
                                    const days = Math.min(u.active_days ?? 0, u.required_days ?? ACTIVE_DAYS);
                                    const need = u.required_days ?? ACTIVE_DAYS;
                                    return (
                                        <View key={u.id ?? idx} style={[styles.userRow, idx < users.length - 1 && styles.divider]}>
                                            <Avatar name={u.name || u.username} size={44} ring={false} />
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.userName} numberOfLines={1}>{u.name || u.username}</Text>
                                                <Text style={styles.userMeta} numberOfLines={1}>
                                                    @{u.username}{u.joined_date ? ` · joined ${u.joined_date}` : ''}
                                                </Text>
                                                {u.activity_reward_paid ? (
                                                    <View style={styles.doneTag}>
                                                        <Ionicons name="checkmark-circle" size={12} color="#1A8F63" />
                                                        <Text style={styles.doneText}>Active bonus earned</Text>
                                                    </View>
                                                ) : (
                                                    <View style={styles.dayRow}>
                                                        <View style={styles.dayTrack}>
                                                            <LinearGradient
                                                                colors={['#FB6340', '#FBB140']}
                                                                start={{ x: 0, y: 0 }}
                                                                end={{ x: 1, y: 0 }}
                                                                style={[styles.dayFill, { width: `${Math.max(4, (days / need) * 100)}%` }]}
                                                            />
                                                        </View>
                                                        <Text style={styles.dayText}>{days}/{need} days</Text>
                                                    </View>
                                                )}
                                            </View>
                                            <Text style={styles.earned}>+₹{Number(u.earned || 0).toFixed(0)}</Text>
                                        </View>
                                    );
                                })
                            )}
                        </GlassCard>

                        {/* ─── LEADERBOARD ─── */}
                        {leaderboard.length > 0 && (
                            <>
                                <Text style={styles.sectionTitle}>Top referrers</Text>
                                <GlassCard padded={false}>
                                    {leaderboard.slice(0, 5).map((l, idx) => (
                                        <View key={idx} style={[styles.lbRow, idx < Math.min(leaderboard.length, 5) - 1 && styles.divider]}>
                                            <RankBadge rank={l.rank ?? idx + 1} />
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.userName} numberOfLines={1}>{l.username}</Text>
                                                {l.referral_count !== undefined && <Text style={styles.userMeta}>{l.referral_count} friends</Text>}
                                            </View>
                                            <Text style={styles.lbAmount}>₹{Number(l.earnings || 0).toLocaleString('en-IN')}</Text>
                                        </View>
                                    ))}
                                </GlassCard>
                            </>
                        )}
                    </Animated.View>
                </View>
            </ScrollView>
        </AppBackground>
    );
}

// ─── SUB-COMPONENTS ─────────────────────────────────
function StatCard({ tone, icon, value, label }: { tone: IconTone; icon: string; value: string; label: string }) {
    return (
        <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: IconShape[tone].bg }]}>
                <Ionicons name={icon as any} size={18} color={IconShape[tone].fg} />
            </View>
            <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
            <Text style={styles.statLabel} numberOfLines={2}>{label}</Text>
        </View>
    );
}

function Step({ n, tone, icon, title, desc, last }: { n: number; tone: IconTone; icon: string; title: string; desc: string; last?: boolean }) {
    return (
        <View style={styles.step}>
            <View style={styles.stepRail}>
                <View style={[styles.stepIcon, { backgroundColor: IconShape[tone].bg }]}>
                    <Ionicons name={icon as any} size={18} color={IconShape[tone].fg} />
                </View>
                {!last && <View style={styles.stepLine} />}
            </View>
            <View style={[styles.stepBody, last && { paddingBottom: 0 }]}>
                <Text style={styles.stepNum}>STEP {n}</Text>
                <Text style={styles.stepTitle}>{title}</Text>
                <Text style={styles.stepDesc}>{desc}</Text>
            </View>
        </View>
    );
}

function RankBadge({ rank }: { rank: number }) {
    const medal = rank === 1 ? ['#FFD600', '#FBB140'] : rank === 2 ? ['#CED4DA', '#ADB5BD'] : rank === 3 ? ['#E0A26E', '#B87333'] : null;
    if (!medal) {
        return (
            <View style={[styles.rank, { backgroundColor: Card.bgSoft }]}>
                <Text style={[styles.rankText, { color: Card.text }]}>{rank}</Text>
            </View>
        );
    }
    return (
        <LinearGradient colors={medal as [string, string]} style={styles.rank}>
            <Text style={styles.rankText}>{rank}</Text>
        </LinearGradient>
    );
}

// ─── STYLES ──────────────────────────────────────────
const styles = StyleSheet.create({
    body: { paddingHorizontal: 18, width: '100%', maxWidth: 560, alignSelf: 'center' },
    skeleton: { backgroundColor: '#E9ECEF', borderRadius: 6 },

    // hero
    hero: { borderRadius: Card.radius, padding: 18, overflow: 'hidden', backgroundColor: '#F5365C', marginTop: 6, ...Card.shadow },
    heroCircle: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)' },
    heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    heroIcon: { width: 50, height: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.2)' },
    heroTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '900', letterSpacing: -0.3 },
    heroSub: { color: 'rgba(255,255,255,0.88)', fontSize: 13.5, marginTop: 1 },
    codeBox: {
        flexDirection: 'row', alignItems: 'center', marginTop: 16, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14,
        backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.55)',
    },
    codeLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
    code: { color: '#FFFFFF', fontSize: 26, fontWeight: '900', letterSpacing: 4, marginTop: 2 },
    copyChip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
    copyText: { color: '#F5365C', fontWeight: '800', fontSize: 13 },
    heroActions: { flexDirection: 'row', gap: 10, marginTop: 14 },

    // stats
    statsRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
    statCard: { flex: 1, backgroundColor: Card.bg, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center', ...Card.shadow },
    statIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
    statValue: { color: Card.title, fontSize: 20, fontWeight: '800' },
    statLabel: { color: Card.muted, fontSize: 11.5, fontWeight: '600', textAlign: 'center', marginTop: 2 },

    // sections
    sectionTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', marginTop: 24, marginBottom: 10, paddingHorizontal: 4 },
    sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 24, marginBottom: 10, paddingHorizontal: 4 },
    countPill: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 9, paddingVertical: 2, borderRadius: 10 },
    countText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },

    // steps
    step: { flexDirection: 'row', gap: 14 },
    stepRail: { alignItems: 'center' },
    stepIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
    stepLine: { flex: 1, width: 2, backgroundColor: Card.divider, marginVertical: 4 },
    stepBody: { flex: 1, paddingBottom: 18 },
    stepNum: { color: Card.muted, fontSize: 10.5, fontWeight: '800', letterSpacing: 1 },
    stepTitle: { color: Card.title, fontSize: 15, fontWeight: '800', marginTop: 1 },
    stepDesc: { color: Card.text, fontSize: 13, marginTop: 2, lineHeight: 18 },

    // referrals
    userRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
    divider: { borderBottomWidth: 1, borderBottomColor: Card.divider },
    userName: { color: Card.title, fontSize: 15, fontWeight: '700' },
    userMeta: { color: Card.muted, fontSize: 12, marginTop: 1 },
    dayRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 7 },
    dayTrack: { flex: 1, height: 5, borderRadius: 3, backgroundColor: '#EEF1F6', overflow: 'hidden' },
    dayFill: { height: '100%', borderRadius: 3 },
    dayText: { color: Card.text, fontSize: 11.5, fontWeight: '700' },
    doneTag: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: 6, backgroundColor: IconShape.success.bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
    doneText: { color: '#1A8F63', fontSize: 11.5, fontWeight: '700' },
    earned: { color: '#1A8F63', fontSize: 16, fontWeight: '900' },
    errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, margin: 14, marginBottom: 0, padding: 12, borderRadius: 12, backgroundColor: IconShape.danger.bg },
    errorText: { color: Brand.danger, fontSize: 13, flex: 1, fontWeight: '600' },
    empty: { alignItems: 'center', padding: 22 },
    emptyIcon: { width: 60, height: 60, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
    emptyTitle: { color: Card.title, fontSize: 16, fontWeight: '800', marginTop: 12 },
    emptyText: { color: Card.muted, fontSize: 13, textAlign: 'center', marginTop: 4 },

    // leaderboard
    lbRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 16 },
    rank: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    rankText: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 },
    lbAmount: { color: Card.title, fontSize: 15, fontWeight: '800' },
});
