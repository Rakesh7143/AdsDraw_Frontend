// app/profile/index.tsx — Profile: hero with avatar, live stats, profile checklist, payout card,
// invite card, quick links. Everything here is the user's own data from the API.
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Href, router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
    Alert,
    Image,
    KeyboardAvoidingView,
    Linking,
    Modal,
    Platform,
    Pressable,
    RefreshControl,
    ScrollView,
    Share,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppBackground from '@/components/ui/AppBackground';
import Avatar from '@/components/ui/Avatar';
import { AdminConsoleCard } from '@/components/ui/ConsoleSwitch';
import GradientButton from '@/components/ui/GradientButton';
import PhotoActionSheet from '@/components/ui/PhotoActionSheet';
import ScreenHeader, { HeaderChip } from '@/components/ui/ScreenHeader';
import { TAB_BAR_SPACE } from '@/components/UserTabBar';
import { Brand, BrandGradients, Card, IconShape, IconTone } from '@/constants/brand';
import { BASE_URL, SUPPORT_EMAIL, WEBSITE_URL } from '@/constants/config';
import { useProfilePhoto } from '@/hooks/useProfilePhoto';
import ApiService from '@/utils/api';
import { useAppVersion } from '@/utils/appConfig';
import AuthService from '@/utils/auth';
import { resetStackTo } from '@/utils/consoleMode';
import { resetToLogin } from '@/utils/navigation';
import { localeOf, useT } from '@/i18n';

const AVATAR = 104;

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface UserProfile {
    id: number;
    first_name: string;
    last_name: string;
    username: string;
    email: string;
    phone_number: string;
    profile_pic: string | null;
    referral_id: string;
    upi_id?: string;
    upi_scanner_url?: string;
    is_admin?: boolean;
    date_joined?: string;
}

type Stats = { balance: number; wins: number; streak: number; plays: number };

const inr = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const tap = () => Haptics.selectionAsync().catch(() => {});

export default function ProfileScreen() {
    const insets = useSafeAreaInsets();
    const version = useAppVersion();
    const { t, lang } = useT();
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [stats, setStats] = useState<Stats | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [refStats, setRefStats] = useState({ friends: 0, earned: 0 });

    // UPI modal
    const [upiModalVisible, setUpiModalVisible] = useState(false);
    const [tempUpiId, setTempUpiId] = useState('');
    const [tempImageUri, setTempImageUri] = useState<string | null>(null);
    const [savingUpi, setSavingUpi] = useState(false);

    const applyUser = useCallback((user: UserProfile) => setProfile((prev) => ({ ...(prev || {}), ...user })), []);
    const photo = useProfilePhoto(profile?.profile_pic, applyUser);

    // ============ FETCH ============
    const fetchProfile = useCallback(async () => {
        try {
            const [res, refRes, statRes] = await Promise.all([
                ApiService.get('/api/auth/profile/'),
                ApiService.get('/api/referral/referred-users/').catch(() => null),
                ApiService.get('/api/dashboard/stats/').catch(() => null),
            ]);
            if (!res.ok) throw new Error('Failed to fetch profile');
            const data = await res.json();
            if (data.status === 'success') setProfile(data.user);

            if (refRes && refRes.ok) {
                const r = await refRes.json().catch(() => null);
                const users = r?.referred_users || [];
                setRefStats({
                    friends: users.length,
                    earned: users.reduce((sum: number, u: any) => sum + Number(u.earned || 0), 0),
                });
            }
            if (statRes && statRes.ok) {
                const s = await statRes.json().catch(() => null);
                if (s) {
                    setStats({
                        balance: Number(s.wallet_balance || 0),
                        wins: Number(s.total_wins || 0),
                        streak: Number(s.current_streak || 0),
                        plays: Number(s.total_plays || 0),
                    });
                }
            }
        } catch (error: any) {
            if (error?.message === 'SESSION_EXPIRED') {
                resetToLogin();
                return;
            }
            Alert.alert(t('common.error'), t('profile.loadFail'));
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            fetchProfile();
        }, [fetchProfile])
    );

    // ============ UPI ============
    const handleSaveUpi = async () => {
        const trimmed = tempUpiId.trim();
        if (!trimmed) {
            Alert.alert(t('common.error'), t('profile.upiInvalid'));
            return;
        }
        setSavingUpi(true);
        const formData = new FormData();
        formData.append('upi_id', trimmed);
        if (tempImageUri) {
            const filename = tempImageUri.split('/').pop() || 'upi_qr.jpg';
            const match = /\.(\w+)$/.exec(filename);
            formData.append('upi_scanner', {
                uri: Platform.OS === 'android' ? tempImageUri : tempImageUri.replace('file://', ''),
                type: match ? `image/${match[1]}` : 'image/jpeg',
                name: filename,
            } as any);
        }
        try {
            const response = await ApiService.upload('/api/profile/upi/', formData);
            const data = await response.json();
            if (data.success) {
                setProfile((p) => (p ? { ...p, upi_id: trimmed, upi_scanner_url: data.upi_scanner_url || undefined } : p));
                setUpiModalVisible(false);
                Alert.alert(t('profile.upiSaved'), data.message);
            } else {
                Alert.alert(t('common.error'), data.error || t('profile.upiSaveFail'));
            }
        } catch (error: any) {
            if (error?.message === 'SESSION_EXPIRED') {
                resetToLogin();
                return;
            }
            Alert.alert(t('common.error'), t('common.networkError'));
        } finally {
            setSavingUpi(false);
        }
    };

    const pickQrImage = async () => {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
            Alert.alert(t('profile.permission'), t('profile.galleryNeeded'));
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
        if (!result.canceled && result.assets?.length) setTempImageUri(result.assets[0].uri);
    };

    const openUpiModal = () => {
        setTempUpiId(profile?.upi_id || '');
        setTempImageUri(null);
        setUpiModalVisible(true);
    };

    // ============ SHARE / COPY ============
    const handleShareReferral = async () => {
        if (!profile?.referral_id) return;
        tap();
        try {
            await Share.share({
                message: `${t('profile.shareMsg', { code: profile.referral_id })}\n\n${WEBSITE_URL}`,
            });
        } catch (error) {
            console.log('Share error:', error);
        }
    };

    const copy = async (value: string | undefined, what: string) => {
        if (!value) return;
        await Clipboard.setStringAsync(value);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        Alert.alert(t('common.copied'), t('common.copiedMsg', { what }));
    };

    // ============ LOGOUT ============
    const handleLogout = () => {
        Alert.alert(t('profile.logout'), t('profile.logoutMsg'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
                text: t('profile.logout'),
                style: 'destructive',
                onPress: async () => {
                    try {
                        const accessToken = await AuthService.getValidAccessToken();
                        const refreshToken = await AuthService.getRefreshToken();
                        if (accessToken && refreshToken) {
                            await fetch(`${BASE_URL}/api/auth/logout/`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
                                body: JSON.stringify({ refresh: refreshToken }),
                            });
                        }
                    } catch (error) {
                        console.log('Logout API Error:', error);
                    } finally {
                        await AuthService.logout();
                        resetStackTo('/auth/login');
                    }
                },
            },
        ]);
    };

    // ─── LOADING / ERROR ────────────────────────────────
    if (loading) {
        return (
            <AppBackground>
                <ScreenHeader title={t('profile.title')} />
                <View style={styles.body}>
                    <View style={[styles.hero, { alignItems: 'center' }]}>
                        <View style={[styles.skeletonDark, { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2 }]} />
                        <View style={[styles.skeletonDark, { width: 170, height: 18, marginTop: 16 }]} />
                        <View style={[styles.skeletonDark, { width: 110, height: 12, marginTop: 10 }]} />
                    </View>
                    <View style={styles.statsGrid}>
                        {[0, 1, 2, 3].map((i) => <View key={i} style={[styles.statTile, { height: 68 }]} />)}
                    </View>
                </View>
            </AppBackground>
        );
    }

    if (!profile) {
        return (
            <AppBackground>
                <ScreenHeader title={t('profile.title')} />
                <View style={styles.centered}>
                    <Feather name="alert-circle" size={48} color="#FFFFFF" />
                    <Text style={styles.errorText}>{t('profile.notAvailable')}</Text>
                    <GradientButton title={t('common.retry')} onPress={fetchProfile} style={{ minWidth: 160 }} />
                </View>
            </AppBackground>
        );
    }

    const fullName = [profile.first_name, profile.last_name].filter(Boolean).join(' ') || profile.username;
    const checklist: { done: boolean; label: string; icon: IconName; onPress: () => void }[] = [
        { done: !!(profile.first_name && profile.last_name), label: t('profile.stepName'), icon: 'person-outline', onPress: () => router.push('/profile/edit') },
        { done: !!profile.profile_pic, label: t('profile.stepPhoto'), icon: 'camera-outline', onPress: photo.openSheet },
        { done: !!profile.phone_number, label: t('profile.stepMobile'), icon: 'call-outline', onPress: () => router.push('/profile/edit') },
        { done: !!profile.upi_id, label: t('profile.stepUpi'), icon: 'wallet-outline', onPress: openUpiModal },
    ];
    const doneCount = checklist.filter((c) => c.done).length;
    const completion = Math.round((doneCount / checklist.length) * 100);
    const complete = completion === 100;
    const memberSince = profile.date_joined
        ? new Date(profile.date_joined).toLocaleDateString(localeOf(lang), { month: 'short', year: 'numeric' })
        : '';

    return (
        <AppBackground>
            <ScrollView
                contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_SPACE + 12 }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => {
                            setRefreshing(true);
                            fetchProfile();
                        }}
                        tintColor="#FFFFFF"
                        colors={[Brand.indigo]}
                    />
                }
            >
                <ScreenHeader
                    title={t('profile.title')}
                    subtitle={t('profile.subtitle')}
                    right={<HeaderChip label={t('profile.settings')} icon={<Ionicons name="settings-outline" size={19} color="#FFFFFF" />} onPress={() => router.push('/settings' as Href)} />}
                />

                <View style={styles.body}>
                    {/* ─── HERO ─────────────────────────────────── */}
                    <LinearGradient colors={['#5E72E4', '#825EE4']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
                        <View style={[styles.blob, { right: -60, top: -70 }]} />
                        <View style={[styles.blob, { left: -80, bottom: -90, width: 200, height: 200 }]} />

                        <View style={styles.heroTop}>
                            <Pressable onPress={photo.openSheet} accessibilityLabel={t('a11y.changePhoto')}>
                                <LinearGradient colors={BrandGradients.primary} style={styles.avatarRing}>
                                    <View style={styles.avatarInner}>
                                        <Avatar uri={photo.photoUri} name={fullName} size={AVATAR} loading={photo.uploading} />
                                    </View>
                                </LinearGradient>
                                <View style={styles.cameraBadge}>
                                    <Ionicons name="camera" size={14} color={Brand.indigo} />
                                </View>
                            </Pressable>

                            <View style={styles.heroText}>
                                <View style={styles.nameRow}>
                                    <Text style={styles.name} numberOfLines={1}>{fullName}</Text>
                                    {complete ? <MaterialCommunityIcons name="check-decagram" size={20} color="#7DFFC4" /> : null}
                                </View>
                                <Pressable onPress={() => copy(profile.username, t('profile.username'))} hitSlop={6}>
                                    <Text style={styles.username}>@{profile.username}</Text>
                                </Pressable>
                                <View style={styles.heroChips}>
                                    {memberSince ? <HeroChip icon="calendar-outline" text={t('profile.since', { date: memberSince })} /> : null}
                                    {stats && stats.streak > 0 ? <HeroChip icon="flame-outline" text={t('profile.streak', { n: stats.streak })} /> : null}
                                </View>
                            </View>
                        </View>

                        <View style={styles.heroActions}>
                            <GradientButton title={t('profile.editProfile')} variant="white" compact icon={<Feather name="edit-3" size={15} color={Brand.indigo} />}
                                onPress={() => router.push('/profile/edit')} style={{ flex: 1 }} />
                            <GradientButton title={t('profile.invite')} variant="ghost" compact icon={<Feather name="share-2" size={15} color="#FFFFFF" />}
                                onPress={handleShareReferral} style={{ flex: 1 }} />
                        </View>
                    </LinearGradient>

                    {/* ─── STATS ────────────────────────────────── */}
                    <View style={styles.statsGrid}>
                        <StatTile icon="wallet" colors={['#2DCE89', '#2DCECC']} label={t('profile.balance')} value={stats ? inr(stats.balance) : '—'} onPress={() => router.push('/wallet' as Href)} />
                        <StatTile icon="trophy" colors={['#FB6340', '#FBB140']} label={t('profile.wins')} value={stats ? String(stats.wins) : '—'} onPress={() => router.push('/winners' as Href)} />
                        <StatTile icon="dice-5" colors={['#5E72E4', '#825EE4']} label={t('profile.picksPlayed')} value={stats ? String(stats.plays) : '—'} onPress={() => router.push('/wallet' as Href)} />
                        <StatTile icon="account-group" colors={['#11CDEF', '#1171EF']} label={t('profile.friends')} value={String(refStats.friends)} onPress={() => router.push('/referral')} />
                    </View>

                    {/* ─── PROFILE STRENGTH ─────────────────────── */}
                    {!complete ? (
                        <View style={styles.card}>
                            <View style={styles.strengthHead}>
                                <View style={styles.strengthRing}>
                                    <Text style={styles.strengthPct}>{completion}%</Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.cardTitle}>{t('profile.completeTitle')}</Text>
                                    <Text style={styles.cardSub}>{t('profile.stepsLeft', { n: checklist.length - doneCount })}</Text>
                                </View>
                            </View>
                            <View style={styles.progressTrack}>
                                <LinearGradient colors={BrandGradients.argon} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                                    style={[styles.progressFill, { width: `${Math.max(completion, 6)}%` }]} />
                            </View>
                            {checklist.map((c, i) => (
                                <Pressable key={c.label} disabled={c.done} onPress={c.onPress}
                                    style={({ pressed }) => [styles.checkRow, i === checklist.length - 1 && { borderBottomWidth: 0 }, pressed && { opacity: 0.6 }]}>
                                    <Ionicons name={c.done ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={c.done ? Brand.primary : '#C5CCE0'} />
                                    <Text style={[styles.checkText, c.done && styles.checkDone]}>{c.label}</Text>
                                    {!c.done ? <Feather name="chevron-right" size={17} color={Brand.indigo} /> : null}
                                </Pressable>
                            ))}
                        </View>
                    ) : null}

                    {/* ─── ADMIN SWITCH (admins only) ─── */}
                    {profile.is_admin ? (
                        <>
                            <SectionTitle title={t('profile.admin')} />
                            <AdminConsoleCard />
                        </>
                    ) : null}

                    {/* ─── PAYOUT CARD ──────────────────────────── */}
                    <SectionTitle title={t('profile.payout')} />
                    {profile.upi_id ? (
                        <LinearGradient colors={['#172B4D', '#2B3F8F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.payCard}>
                            <View style={[styles.blob, { right: -40, top: -60, width: 170, height: 170, backgroundColor: 'rgba(130,94,228,0.35)' }]} />
                            <View style={styles.payTop}>
                                <View style={styles.payChip}><MaterialCommunityIcons name="integrated-circuit-chip" size={22} color="#E8C45A" /></View>
                                <Text style={styles.payBrand}>UPI</Text>
                            </View>
                            <Text style={styles.payLabel}>{t('profile.paidTo')}</Text>
                            <Text style={styles.payId} numberOfLines={1} adjustsFontSizeToFit>{profile.upi_id}</Text>
                            <View style={styles.payBottom}>
                                <Text style={styles.payName} numberOfLines={1}>{fullName.toUpperCase()}</Text>
                                {profile.upi_scanner_url ? <Image source={{ uri: profile.upi_scanner_url }} style={styles.qrThumb} /> : null}
                            </View>
                            <View style={styles.payActions}>
                                <Pressable onPress={openUpiModal} style={({ pressed }) => [styles.payBtn, pressed && { opacity: 0.7 }]}>
                                    <Feather name="edit-2" size={14} color="#FFFFFF" />
                                    <Text style={styles.payBtnText}>{t('profile.change')}</Text>
                                </Pressable>
                                <Pressable onPress={() => copy(profile.upi_id, t('profile.upiId'))} style={({ pressed }) => [styles.payBtn, pressed && { opacity: 0.7 }]}>
                                    <Feather name="copy" size={14} color="#FFFFFF" />
                                    <Text style={styles.payBtnText}>{t('profile.copy')}</Text>
                                </Pressable>
                            </View>
                        </LinearGradient>
                    ) : (
                        <Pressable onPress={openUpiModal} style={({ pressed }) => [styles.payEmpty, pressed && { opacity: 0.85 }]}>
                            <View style={[styles.iconBadge, { width: 56, height: 56, backgroundColor: IconShape.success.bg }]}>
                                <MaterialCommunityIcons name="qrcode-scan" size={26} color={IconShape.success.fg} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.cardTitle}>{t('profile.addUpi')}</Text>
                                <Text style={styles.cardSub}>{t('profile.addUpiHint')}</Text>
                            </View>
                            <Feather name="plus-circle" size={24} color={Brand.indigo} />
                        </Pressable>
                    )}

                    {/* ─── INVITE ───────────────────────────────── */}
                    <SectionTitle title={t('profile.inviteEarn')} action={t('common.details')} onAction={() => router.push('/referral')} />
                    <View style={styles.inviteCard}>
                        <LinearGradient colors={['#F5365C', '#F56036']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                        <View style={[styles.blob, { right: -50, top: -50, width: 160, height: 160 }]} />
                        <View style={styles.inviteTop}>
                            <View style={styles.giftBadge}>
                                <MaterialCommunityIcons name="gift-outline" size={24} color="#FFFFFF" />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.inviteTitle}>{t('profile.inviteTitle')}</Text>
                                <Text style={styles.inviteHint}>{t('profile.inviteStats', { n: refStats.friends, amount: inr(refStats.earned) })}</Text>
                            </View>
                        </View>
                        <Pressable onPress={() => copy(profile.referral_id, t('profile.referralCode', { code: profile.referral_id }))} style={({ pressed }) => [styles.codeBox, pressed && { opacity: 0.8 }]}>
                            <Text style={styles.codeLabel}>{t('profile.yourCode')}</Text>
                            <Text style={styles.inviteCode} numberOfLines={1} adjustsFontSizeToFit>{profile.referral_id}</Text>
                            <View style={styles.copyHint}><Feather name="copy" size={13} color="#FFFFFF" /><Text style={styles.copyHintText}>{t('profile.tapToCopy')}</Text></View>
                        </Pressable>
                        <GradientButton title={t('profile.shareInvite')} variant="white" compact icon={<Feather name="share-2" size={15} color={Brand.indigo} />}
                            onPress={handleShareReferral} style={{ marginTop: 14 }} />
                    </View>

                    {/* ─── PERSONAL DETAILS ─────────────────────── */}
                    <SectionTitle title={t('profile.personal')} action={t('common.edit')} onAction={() => router.push('/profile/edit')} />
                    <View style={[styles.card, { padding: 0 }]}>
                        <InfoRow tone="primary" icon="person-outline" label={t('profile.fullName')} value={[profile.first_name, profile.last_name].filter(Boolean).join(' ') || t('common.notAdded')} muted={!profile.first_name} />
                        <InfoRow tone="info" icon="at-outline" label={t('profile.username')} value={`@${profile.username}`} onCopy={() => copy(profile.username, t('profile.username'))} />
                        <InfoRow tone="warning" icon="mail-outline" label={t('profile.email')} value={profile.email || '—'} badge={profile.email ? t('profile.verified') : undefined} />
                        <InfoRow tone="success" icon="call-outline" label={t('profile.mobile')} value={profile.phone_number || t('common.notAdded')} muted={!profile.phone_number} last />
                    </View>

                    {/* ─── QUICK LINKS ──────────────────────────── */}
                    <SectionTitle title={t('profile.shortcuts')} />
                    <View style={styles.linkGrid}>
                        <LinkTile icon="wallet-outline" tone="success" label={t('profile.wallet')} onPress={() => router.push('/wallet' as Href)} />
                        <LinkTile icon="people-outline" tone="danger" label={t('profile.referrals')} onPress={() => router.push('/referral')} />
                        <LinkTile icon="settings-outline" tone="primary" label={t('profile.settings')} onPress={() => router.push('/settings' as Href)} />
                        <LinkTile icon="chatbubbles-outline" tone="info" label={t('profile.help')} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Roz%20Pick%20help`)} />
                    </View>

                    <View style={[styles.card, { padding: 0, marginTop: 12 }]}>
                        <LinkRow tone="primary" icon="shield-checkmark-outline" label={t('settings.privacyPolicy')} onPress={() => router.push('/profile/privacy-policy')} />
                        <LinkRow tone="default" icon="document-text-outline" label={t('settings.terms')} onPress={() => router.push('/profile/terms')} />
                        <LinkRow tone="info" icon="information-circle-outline" label={t('settings.about')} onPress={() => router.push('/settings/about' as Href)} last />
                    </View>

                    <Pressable onPress={handleLogout} accessibilityRole="button" accessibilityLabel={t('profile.logout')}
                        style={({ pressed }) => [styles.logout, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}>
                        <View style={styles.logoutIcon}>
                            <Feather name="log-out" size={18} color="#FFFFFF" />
                        </View>
                        <Text style={styles.logoutText}>{t('profile.logout')}</Text>
                    </Pressable>
                    <Text style={styles.footer}>{t('settings.footer', { v: version })}</Text>
                </View>
            </ScrollView>

            <PhotoActionSheet {...photo.sheetProps} />

            {/* ============ UPI MODAL ============ */}
            <Modal visible={upiModalVisible} transparent animationType="fade" onRequestClose={() => setUpiModalVisible(false)}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                        <View style={[styles.iconBadge, { width: 52, height: 52, backgroundColor: IconShape.info.bg }]}>
                            <MaterialCommunityIcons name="bank-transfer" size={24} color={IconShape.info.fg} />
                        </View>
                        <Text style={styles.modalTitle}>{profile.upi_id ? t('profile.upiUpdate') : t('profile.upiAdd')}</Text>
                        <Text style={styles.modalSubtitle}>{t('profile.upiModalSub')}</Text>

                        <View style={styles.inputWrapper}>
                            <Ionicons name="card-outline" size={18} color={Card.muted} />
                            <TextInput
                                style={styles.textInput}
                                value={tempUpiId}
                                onChangeText={setTempUpiId}
                                placeholder="name@bank"
                                placeholderTextColor="#ADB5BD"
                                autoCapitalize="none"
                                autoCorrect={false}
                            />
                        </View>

                        <Pressable style={styles.uploadBox} onPress={pickQrImage}>
                            {tempImageUri ? (
                                <Image source={{ uri: tempImageUri }} style={styles.previewImage} />
                            ) : (
                                <MaterialCommunityIcons name="qrcode-plus" size={28} color={Brand.indigo} />
                            )}
                            <Text style={styles.uploadText}>{tempImageUri ? t('profile.qrChange') : t('profile.qrUpload')}</Text>
                        </Pressable>

                        <View style={styles.modalBtnRow}>
                            <Pressable onPress={() => setUpiModalVisible(false)} style={styles.cancelBtn}>
                                <Text style={styles.cancelText}>{t('common.cancel')}</Text>
                            </Pressable>
                            <GradientButton title={t('common.save')} compact onPress={handleSaveUpi} loading={savingUpi} style={{ flex: 1 }} />
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </AppBackground>
    );
}

// ─── SMALL COMPONENTS ──────────────────────────────────
function HeroChip({ icon, text }: { icon: IconName; text: string }) {
    return (
        <View style={styles.heroChip}>
            <Ionicons name={icon} size={12} color="#FFFFFF" />
            <Text style={styles.heroChipText}>{text}</Text>
        </View>
    );
}

function StatTile({ icon, colors, label, value, onPress }: { icon: string; colors: [string, string]; label: string; value: string; onPress: () => void }) {
    return (
        <Pressable onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.statTile, pressed && { transform: [{ scale: 0.97 }] }]}>
            <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.statIcon}>
                <MaterialCommunityIcons name={icon as any} size={18} color="#FFFFFF" />
            </LinearGradient>
            <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
                <Text style={styles.statLabel} numberOfLines={1}>{label}</Text>
            </View>
        </Pressable>
    );
}

function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
    return (
        <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>{title}</Text>
            {action ? (
                <Pressable onPress={onAction} hitSlop={10} style={styles.sectionActionWrap}>
                    <Text style={styles.sectionAction}>{action}</Text>
                    <Feather name="chevron-right" size={14} color="#FFFFFF" />
                </Pressable>
            ) : null}
        </View>
    );
}

function InfoRow({ tone, icon, label, value, last, muted, badge, onCopy }: {
    tone: IconTone; icon: string; label: string; value: string; last?: boolean; muted?: boolean; badge?: string; onCopy?: () => void;
}) {
    return (
        <View style={[styles.row, !last && styles.rowDivider]}>
            <View style={[styles.iconBadge, { backgroundColor: IconShape[tone].bg }]}>
                <Ionicons name={icon as any} size={17} color={IconShape[tone].fg} />
            </View>
            <View style={{ flex: 1 }}>
                <Text style={styles.caption}>{label}</Text>
                <Text style={[styles.value, muted && { color: Card.muted, fontWeight: '500' }]} numberOfLines={1}>{value}</Text>
            </View>
            {badge ? (
                <View style={styles.badge}>
                    <Ionicons name="checkmark-circle" size={12} color="#1A8F63" />
                    <Text style={styles.badgeText}>{badge}</Text>
                </View>
            ) : null}
            {onCopy ? (
                <Pressable onPress={onCopy} hitSlop={8} style={styles.copyBtn} accessibilityLabel={`Copy ${label}`}>
                    <Feather name="copy" size={14} color={Brand.indigo} />
                </Pressable>
            ) : null}
        </View>
    );
}

function LinkTile({ icon, tone, label, onPress }: { icon: IconName; tone: IconTone; label: string; onPress: () => void }) {
    return (
        <Pressable onPress={() => { tap(); onPress(); }} style={({ pressed }) => [styles.linkTile, pressed && { transform: [{ scale: 0.96 }] }]}>
            <View style={[styles.iconBadge, { width: 42, height: 42, backgroundColor: IconShape[tone].bg }]}>
                <Ionicons name={icon} size={20} color={IconShape[tone].fg} />
            </View>
            <Text style={styles.linkTileText}>{label}</Text>
        </Pressable>
    );
}

function LinkRow({ tone, icon, label, onPress, last }: { tone: IconTone; icon: string; label: string; onPress: () => void; last?: boolean }) {
    return (
        <Pressable onPress={onPress} style={({ pressed }) => [styles.row, !last && styles.rowDivider, pressed && { backgroundColor: Card.bgSoft }]}>
            <View style={[styles.iconBadge, { backgroundColor: IconShape[tone].bg }]}>
                <Ionicons name={icon as any} size={17} color={IconShape[tone].fg} />
            </View>
            <Text style={[styles.value, { flex: 1, marginTop: 0 }]}>{label}</Text>
            <Feather name="chevron-right" size={18} color="#CAD1D7" />
        </Pressable>
    );
}

// ─── STYLES ─────────────────────────────────────────────
const styles = StyleSheet.create({
    body: { paddingHorizontal: 18, width: '100%', maxWidth: 560, alignSelf: 'center' },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
    errorText: { fontSize: 16, color: '#FFFFFF', marginVertical: 16, fontWeight: '600' },
    skeletonDark: { backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 8 },
    blob: { position: 'absolute', width: 180, height: 180, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.10)' },

    // hero
    hero: { borderRadius: 26, padding: 18, overflow: 'hidden', marginTop: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)', ...Card.shadow },
    heroTop: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    avatarRing: { padding: 3, borderRadius: (AVATAR + 12) / 2 },
    avatarInner: { padding: 3, borderRadius: (AVATAR + 6) / 2, backgroundColor: '#5E72E4' },
    cameraBadge: {
        position: 'absolute', right: 2, bottom: 4, width: 32, height: 32, borderRadius: 16, alignItems: 'center',
        justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#5E72E4',
    },
    heroText: { flex: 1, minWidth: 0 },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    name: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', letterSpacing: -0.3, flexShrink: 1 },
    username: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '700', marginTop: 2 },
    heroChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
    heroChip: {
        flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.24)',
    },
    heroChipText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
    heroActions: { flexDirection: 'row', gap: 10, marginTop: 18 },

    // stats
    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12, marginTop: 14 },
    statTile: { width: '48.4%', flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: Card.bg, borderRadius: 18, padding: 14, ...Card.shadow },
    statIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
    statValue: { color: Card.title, fontSize: 19, fontWeight: '900' },
    statLabel: { color: Card.muted, fontSize: 10.5, fontWeight: '800', marginTop: 1, textTransform: 'uppercase', letterSpacing: 0.4 },

    // generic card
    card: { backgroundColor: Card.bg, borderRadius: Card.radius, padding: 16, marginTop: 14, overflow: 'hidden', ...Card.shadow },
    cardTitle: { color: Card.title, fontSize: 16, fontWeight: '800' },
    cardSub: { color: Card.muted, fontSize: 12.5, marginTop: 2 },

    // strength
    strengthHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    strengthRing: {
        width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center',
        borderWidth: 5, borderColor: 'rgba(94,114,228,0.22)', borderTopColor: Brand.indigo, borderRightColor: Brand.indigo,
    },
    strengthPct: { color: Brand.indigo, fontWeight: '900', fontSize: 14 },
    progressTrack: { height: 6, borderRadius: 3, backgroundColor: '#E2E6F3', overflow: 'hidden', marginTop: 14, marginBottom: 4 },
    progressFill: { height: '100%', borderRadius: 3 },
    checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: Card.divider },
    checkText: { flex: 1, color: Card.title, fontSize: 14, fontWeight: '700' },
    checkDone: { color: Card.muted, textDecorationLine: 'line-through', fontWeight: '500' },

    // sections
    sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, marginBottom: 10, paddingHorizontal: 4 },
    sectionTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
    sectionActionWrap: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    sectionAction: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', opacity: 0.9 },

    row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, paddingHorizontal: 16 },
    rowDivider: { borderBottomWidth: 1, borderBottomColor: Card.divider },
    iconBadge: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    caption: { color: Card.muted, fontSize: 12, fontWeight: '600' },
    value: { color: Card.title, fontSize: 15, fontWeight: '700', marginTop: 2 },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: IconShape.success.bg },
    badgeText: { color: '#1A8F63', fontSize: 11, fontWeight: '800' },
    copyBtn: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(94,114,228,0.08)' },

    // payout card
    payCard: { borderRadius: 22, padding: 18, overflow: 'hidden', ...Card.shadow },
    payTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    payChip: { width: 42, height: 32, borderRadius: 7, backgroundColor: 'rgba(232,196,90,0.18)', alignItems: 'center', justifyContent: 'center' },
    payBrand: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', fontStyle: 'italic', letterSpacing: 1 },
    payLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 12, fontWeight: '700', marginTop: 18 },
    payId: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', letterSpacing: 0.5, marginTop: 2 },
    payBottom: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 14, gap: 10 },
    payName: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '800', letterSpacing: 1.2, flex: 1 },
    qrThumb: { width: 44, height: 44, borderRadius: 8, borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)', backgroundColor: '#FFFFFF' },
    payActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
    payBtn: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)',
    },
    payBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13.5 },
    payEmpty: {
        flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: Card.radius, backgroundColor: Card.bg,
        borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(94,114,228,0.35)',
    },

    // invite
    inviteCard: { borderRadius: Card.radius, padding: 18, overflow: 'hidden', backgroundColor: '#F5365C', ...Card.shadow },
    inviteTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    giftBadge: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.2)' },
    inviteTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
    inviteHint: { color: 'rgba(255,255,255,0.9)', fontSize: 12.5, marginTop: 2, fontWeight: '600' },
    codeBox: {
        marginTop: 14, alignItems: 'center', paddingVertical: 12, borderRadius: 14,
        borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.7)', backgroundColor: 'rgba(255,255,255,0.12)',
    },
    codeLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 10.5, fontWeight: '900', letterSpacing: 1.5 },
    inviteCode: { color: '#FFFFFF', fontSize: 28, fontWeight: '900', letterSpacing: 4, marginTop: 2 },
    copyHint: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
    copyHintText: { color: 'rgba(255,255,255,0.9)', fontSize: 11.5, fontWeight: '700' },

    // shortcuts
    linkGrid: { flexDirection: 'row', justifyContent: 'space-between' },
    linkTile: { width: '23%', alignItems: 'center', gap: 8, paddingVertical: 14, borderRadius: 18, backgroundColor: Card.bg, ...Card.shadow },
    linkTileText: { color: Card.title, fontSize: 12, fontWeight: '800' },

    logout: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 22,
        paddingVertical: 12, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: 'rgba(245,54,92,0.45)',
        ...Card.shadow,
    },
    logoutIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.danger },
    logoutText: { color: Brand.danger, fontWeight: '900', fontSize: 16 },
    footer: { textAlign: 'center', color: 'rgba(255,255,255,0.55)', fontSize: 12, fontWeight: '600', marginTop: 14 },

    // UPI modal (white Argon modal)
    modalOverlay: { flex: 1, backgroundColor: 'rgba(15,30,61,0.65)', justifyContent: 'center', padding: 20 },
    modalCard: { backgroundColor: Card.bg, borderRadius: 20, padding: 22, alignItems: 'center', ...Card.shadow },
    modalTitle: { color: Card.title, fontSize: 20, fontWeight: '800', marginTop: 12 },
    modalSubtitle: { color: Card.muted, fontSize: 13, marginTop: 4, marginBottom: 18 },
    inputWrapper: {
        alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14,
        backgroundColor: Card.bgSoft, borderWidth: 1, borderColor: Card.border, borderRadius: 12,
    },
    textInput: { flex: 1, paddingVertical: 13, fontSize: 15, color: Card.title },
    uploadBox: {
        alignSelf: 'stretch', marginTop: 12, paddingVertical: 16, borderRadius: 12, alignItems: 'center', gap: 8,
        borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(94,114,228,0.4)', backgroundColor: 'rgba(94,114,228,0.05)',
    },
    uploadText: { color: Brand.indigo, fontWeight: '700' },
    previewImage: { width: 88, height: 88, borderRadius: 10 },
    modalBtnRow: { flexDirection: 'row', gap: 12, marginTop: 18, alignSelf: 'stretch' },
    cancelBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: Card.bgSoft, borderWidth: 1, borderColor: Card.border },
    cancelText: { color: Card.text, fontWeight: '800', fontSize: 14 },
});
