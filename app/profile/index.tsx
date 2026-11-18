// app/profile/index.tsx — Argon-style profile: overlapping avatar card, stats row, clean sections
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Href, router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
    Alert,
    Image,
    KeyboardAvoidingView,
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
import { AdminConsoleCard } from '@/components/ui/ConsoleSwitch';
import { resetStackTo } from '@/utils/consoleMode';
import Avatar from '@/components/ui/Avatar';
import GlassCard from '@/components/ui/GlassCard';
import GradientButton from '@/components/ui/GradientButton';
import PhotoActionSheet from '@/components/ui/PhotoActionSheet';
import ScreenHeader, { HeaderChip } from '@/components/ui/ScreenHeader';
import { Brand, BrandGradients, Card, IconShape, IconTone } from '@/constants/brand';
import { BASE_URL, WEBSITE_URL } from '@/constants/config';
import { useProfilePhoto } from '@/hooks/useProfilePhoto';
import ApiService from '@/utils/api';
import AuthService from '@/utils/auth';
import { resetToLogin } from '@/utils/navigation';

const AVATAR = 112;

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
}

export default function ProfileScreen() {
    const insets = useSafeAreaInsets();
    const [profile, setProfile] = useState<UserProfile | null>(null);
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
            const [res, refRes] = await Promise.all([
                ApiService.get('/api/auth/profile/'),
                ApiService.get('/api/referral/referred-users/').catch(() => null),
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
        } catch (error: any) {
            if (error?.message === 'SESSION_EXPIRED') {
                resetToLogin();
                return;
            }
            Alert.alert('Error', 'Failed to load profile.');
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
            Alert.alert('Invalid', 'Please enter a valid UPI ID');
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
                Alert.alert('Saved', data.message);
            } else {
                Alert.alert('Error', data.error || 'Failed to save UPI details');
            }
        } catch (error: any) {
            if (error?.message === 'SESSION_EXPIRED') {
                resetToLogin();
                return;
            }
            Alert.alert('Error', 'Network error');
        } finally {
            setSavingUpi(false);
        }
    };

    const pickQrImage = async () => {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
            Alert.alert('Permission required', 'Gallery access is needed to upload QR code.');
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

    // ============ REFERRAL ============
    const handleShareReferral = async () => {
        if (!profile?.referral_id) return;
        try {
            await Share.share({
                message: `Join me on Roz Pick! Use my referral code: ${profile.referral_id} and get a bonus ₹10!\n\n${WEBSITE_URL}`,
            });
        } catch (error) {
            console.log('Share error:', error);
        }
    };

    const handleCopyReferral = async () => {
        if (!profile?.referral_id) return;
        await Clipboard.setStringAsync(profile.referral_id);
        Alert.alert('Copied!', `Referral code ${profile.referral_id} copied to clipboard.`);
    };

    // ============ LOGOUT ============
    const handleLogout = () => {
        Alert.alert('Logout', 'Are you sure?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Logout',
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
                <ScreenHeader title="Profile" />
                <View style={styles.body}>
                    <View style={styles.profileCard}>
                        <View style={[styles.avatarSlot, styles.skeleton, { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2 }]} />
                        <View style={[styles.skeleton, { width: 170, height: 16 }]} />
                        <View style={[styles.skeleton, { width: 110, height: 12, marginTop: 10 }]} />
                        <View style={[styles.skeleton, { alignSelf: 'stretch', height: 54, marginTop: 22 }]} />
                    </View>
                </View>
            </AppBackground>
        );
    }

    if (!profile) {
        return (
            <AppBackground>
                <ScreenHeader title="Profile" />
                <View style={styles.centered}>
                    <Feather name="alert-circle" size={48} color="#FFFFFF" />
                    <Text style={styles.errorText}>Profile not available</Text>
                    <GradientButton title="Retry" onPress={fetchProfile} style={{ minWidth: 160 }} />
                </View>
            </AppBackground>
        );
    }

    const fullName = [profile.first_name, profile.last_name].filter(Boolean).join(' ') || profile.username;
    const fields = [profile.first_name, profile.last_name, profile.email, profile.phone_number, profile.upi_id, profile.profile_pic];
    const completion = Math.round((fields.filter(Boolean).length / fields.length) * 100);
    const nextStep = !profile.profile_pic ? 'Add a profile photo' : !profile.upi_id ? 'Add your UPI ID' : !profile.phone_number ? 'Add your mobile number' : 'Complete your details';

    return (
        <AppBackground>
            <ScrollView
                contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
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
                    title="Profile"
                    subtitle="Your account & rewards"
                    right={<HeaderChip label="Edit profile" icon={<Feather name="edit-3" size={18} color="#FFFFFF" />} onPress={() => router.push('/profile/edit')} />}
                />

                <View style={styles.body}>
                    {/* ─── PROFILE CARD (avatar overlaps the top edge) ─── */}
                    <View style={styles.profileCard}>
                        <View style={styles.avatarSlot}>
                            <Pressable onPress={photo.openSheet} accessibilityLabel="Change profile photo">
                                <Avatar uri={photo.photoUri} name={fullName} size={AVATAR} loading={photo.uploading} />
                                <LinearGradient colors={BrandGradients.primary} style={styles.cameraBadge}>
                                    <Ionicons name="camera" size={15} color="#FFFFFF" />
                                </LinearGradient>
                            </Pressable>
                        </View>

                        {/* Argon corner actions */}
                        <View style={styles.cornerRow}>
                            <SmallPill label="Photo" icon="camera-outline" tone="primary" onPress={photo.openSheet} />
                            <SmallPill label="Edit" icon="create-outline" tone="success" onPress={() => router.push('/profile/edit')} />
                        </View>

                        <Text style={styles.name} numberOfLines={1}>{fullName}</Text>
                        <Text style={styles.username}>@{profile.username}</Text>
                        {!!profile.email && (
                            <View style={styles.emailChip}>
                                <Ionicons name="mail-outline" size={13} color={Card.muted} />
                                <Text style={styles.emailText} numberOfLines={1}>{profile.email}</Text>
                            </View>
                        )}

                        {/* stats */}
                        <View style={styles.statsRow}>
                            <Stat value={String(refStats.friends)} label="Friends" />
                            <View style={styles.statDivider} />
                            <Stat value={`₹${refStats.earned.toFixed(0)}`} label="Earned" />
                            <View style={styles.statDivider} />
                            <Stat value={`${completion}%`} label="Profile" />
                        </View>

                        {/* completion */}
                        {completion < 100 ? (
                            <Pressable
                                onPress={!profile.profile_pic ? photo.openSheet : !profile.upi_id ? openUpiModal : () => router.push('/profile/edit')}
                                style={styles.progressBox}
                            >
                                <View style={styles.progressHead}>
                                    <Text style={styles.progressLabel}>{nextStep}</Text>
                                    <Feather name="chevron-right" size={16} color={Brand.indigo} />
                                </View>
                                <View style={styles.progressTrack}>
                                    <LinearGradient
                                        colors={BrandGradients.argon}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 0 }}
                                        style={[styles.progressFill, { width: `${Math.max(completion, 5)}%` }]}
                                    />
                                </View>
                            </Pressable>
                        ) : (
                            <View style={[styles.progressBox, styles.completeBox]}>
                                <Ionicons name="shield-checkmark" size={18} color={Brand.primary} />
                                <Text style={styles.completeText}>Profile complete</Text>
                            </View>
                        )}
                    </View>

                    {/* ─── ADMIN SWITCH (admins only) ─── */}
                    {profile.is_admin ? (
                        <>
                            <SectionTitle title="Admin" />
                            <AdminConsoleCard />
                        </>
                    ) : null}

                    {/* ─── PERSONAL DETAILS ─── */}
                    <SectionTitle title="Personal details" action="Edit" onAction={() => router.push('/profile/edit')} />
                    <GlassCard padded={false}>
                        <InfoRow tone="primary" icon="person-outline" label="Full name" value={[profile.first_name, profile.last_name].filter(Boolean).join(' ') || '—'} />
                        <InfoRow tone="info" icon="at-outline" label="Username" value={profile.username} />
                        <InfoRow tone="warning" icon="mail-outline" label="Email" value={profile.email || '—'} />
                        <InfoRow tone="success" icon="call-outline" label="Mobile" value={profile.phone_number || 'Not added'} muted={!profile.phone_number} last />
                    </GlassCard>

                    {/* ─── PAYOUT ─── */}
                    <SectionTitle title="Payout method" />
                    <GlassCard>
                        {profile.upi_id ? (
                            <View style={styles.upiRow}>
                                <IconBadge tone="info" icon={<MaterialCommunityIcons name="bank-transfer" size={22} color={IconShape.info.fg} />} size={46} />
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.caption}>UPI ID</Text>
                                    <Text style={styles.value} numberOfLines={1}>{profile.upi_id}</Text>
                                </View>
                                {profile.upi_scanner_url ? <Image source={{ uri: profile.upi_scanner_url }} style={styles.qrThumb} /> : null}
                                <SmallPill label="Change" tone="primary" onPress={openUpiModal} />
                            </View>
                        ) : (
                            <View style={styles.emptyState}>
                                <IconBadge tone="success" icon={<MaterialCommunityIcons name="qrcode-scan" size={26} color={IconShape.success.fg} />} size={58} />
                                <Text style={styles.emptyTitle}>Add a payout method</Text>
                                <Text style={styles.emptyText}>Your winnings are paid to this UPI ID.</Text>
                                <GradientButton title="Add UPI ID" onPress={openUpiModal} compact style={{ alignSelf: 'stretch', marginTop: 8 }} />
                            </View>
                        )}
                    </GlassCard>

                    {/* ─── INVITE ─── */}
                    <SectionTitle title="Invite & earn" action="Details" onAction={() => router.push('/referral')} />
                    <View style={styles.inviteCard}>
                        <LinearGradient colors={['#F5365C', '#F56036']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                        <View style={styles.inviteCircle} />
                        <View style={styles.inviteTop}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.inviteLabel}>Your referral code</Text>
                                <Text style={styles.inviteCode} numberOfLines={1} adjustsFontSizeToFit>{profile.referral_id}</Text>
                            </View>
                            <View style={styles.giftBadge}>
                                <MaterialCommunityIcons name="gift-outline" size={24} color="#FFFFFF" />
                            </View>
                        </View>
                        <Text style={styles.inviteHint}>Earn ₹10 for every friend who joins with your code.</Text>
                        <View style={styles.inviteActions}>
                            <GradientButton title="Share" variant="white" compact icon={<Feather name="share-2" size={15} color={Brand.indigo} />} onPress={handleShareReferral} style={{ flex: 1 }} />
                            <GradientButton title="Copy code" variant="ghost" compact icon={<Feather name="copy" size={15} color="#FFFFFF" />} onPress={handleCopyReferral} style={{ flex: 1 }} />
                        </View>
                    </View>

                    {/* ─── MORE ─── */}
                    <SectionTitle title="More" />
                    <GlassCard padded={false}>
                        <LinkRow tone="success" icon="settings-outline" label="Settings & security" onPress={() => router.push('/settings' as Href)} />
                        <LinkRow tone="danger" icon="people-outline" label="My referrals" onPress={() => router.push('/referral')} />
                        <LinkRow tone="primary" icon="shield-checkmark-outline" label="Privacy Policy" onPress={() => router.push('/profile/privacy-policy')} />
                        <LinkRow tone="default" icon="document-text-outline" label="Terms & Conditions" onPress={() => router.push('/profile/terms')} last />
                    </GlassCard>

                    <Pressable onPress={handleLogout} style={({ pressed }) => [styles.logout, pressed && { opacity: 0.85 }]}>
                        <Feather name="log-out" size={18} color={Brand.danger} />
                        <Text style={styles.logoutText}>Log out</Text>
                    </Pressable>
                </View>
            </ScrollView>

            <PhotoActionSheet {...photo.sheetProps} />

            {/* ============ UPI MODAL ============ */}
            <Modal visible={upiModalVisible} transparent animationType="fade" onRequestClose={() => setUpiModalVisible(false)}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                        <IconBadge tone="info" icon={<MaterialCommunityIcons name="bank-transfer" size={24} color={IconShape.info.fg} />} size={52} />
                        <Text style={styles.modalTitle}>{profile.upi_id ? 'Update UPI ID' : 'Add UPI ID'}</Text>
                        <Text style={styles.modalSubtitle}>Winnings are paid to this UPI ID.</Text>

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
                            <Text style={styles.uploadText}>{tempImageUri ? 'Change QR image' : 'Upload QR image (optional)'}</Text>
                        </Pressable>

                        <View style={styles.modalBtnRow}>
                            <Pressable onPress={() => setUpiModalVisible(false)} style={styles.cancelBtn}>
                                <Text style={styles.cancelText}>Cancel</Text>
                            </Pressable>
                            <GradientButton title="Save" compact onPress={handleSaveUpi} loading={savingUpi} style={{ flex: 1 }} />
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </AppBackground>
    );
}

// ─── SMALL COMPONENTS ──────────────────────────────────
function IconBadge({ tone, icon, size = 38 }: { tone: IconTone; icon: React.ReactNode; size?: number }) {
    return (
        <View style={{ width: size, height: size, borderRadius: size * 0.32, alignItems: 'center', justifyContent: 'center', backgroundColor: IconShape[tone].bg }}>
            {icon}
        </View>
    );
}

function SmallPill({ label, icon, tone, onPress }: { label: string; icon?: string; tone: IconTone; onPress: () => void }) {
    return (
        <Pressable onPress={onPress} style={({ pressed }) => [styles.pill, { backgroundColor: IconShape[tone].bg }, pressed && { opacity: 0.7 }]}>
            {icon ? <Ionicons name={icon as any} size={14} color={IconShape[tone].fg} /> : null}
            <Text style={[styles.pillText, { color: IconShape[tone].fg }]}>{label}</Text>
        </Pressable>
    );
}

function Stat({ value, label }: { value: string; label: string }) {
    return (
        <View style={styles.stat}>
            <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
            <Text style={styles.statLabel}>{label}</Text>
        </View>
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

function InfoRow({ tone, icon, label, value, last, muted }: { tone: IconTone; icon: string; label: string; value: string; last?: boolean; muted?: boolean }) {
    return (
        <View style={[styles.row, !last && styles.rowDivider]}>
            <IconBadge tone={tone} icon={<Ionicons name={icon as any} size={17} color={IconShape[tone].fg} />} />
            <View style={{ flex: 1 }}>
                <Text style={styles.caption}>{label}</Text>
                <Text style={[styles.value, muted && { color: Card.muted, fontWeight: '500' }]} numberOfLines={1}>{value}</Text>
            </View>
        </View>
    );
}

function LinkRow({ tone, icon, label, onPress, last }: { tone: IconTone; icon: string; label: string; onPress: () => void; last?: boolean }) {
    return (
        <Pressable onPress={onPress} style={({ pressed }) => [styles.row, !last && styles.rowDivider, pressed && { backgroundColor: Card.bgSoft }]}>
            <IconBadge tone={tone} icon={<Ionicons name={icon as any} size={17} color={IconShape[tone].fg} />} />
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
    skeleton: { backgroundColor: '#E9ECEF', borderRadius: 8 },

    // profile card
    profileCard: {
        marginTop: AVATAR / 2 + 6,
        backgroundColor: Card.bg,
        borderRadius: Card.radius,
        paddingHorizontal: 18,
        paddingTop: AVATAR / 2 + 14,
        paddingBottom: 18,
        alignItems: 'center',
        ...Card.shadow,
    },
    avatarSlot: { position: 'absolute', top: -AVATAR / 2, alignSelf: 'center' },
    cameraBadge: {
        position: 'absolute', right: 2, bottom: 4, width: 34, height: 34, borderRadius: 17,
        alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#FFFFFF',
    },
    cornerRow: { position: 'absolute', top: 14, left: 14, right: 14, flexDirection: 'row', justifyContent: 'space-between' },
    pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 10 },
    pillText: { fontSize: 12.5, fontWeight: '800' },

    name: { color: Card.title, fontSize: 24, fontWeight: '800', letterSpacing: -0.3, textAlign: 'center', maxWidth: '100%' },
    username: { color: Brand.indigo, fontSize: 14, fontWeight: '700', marginTop: 2 },
    emailChip: {
        flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, maxWidth: '100%',
        paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: Card.bgSoft,
    },
    emailText: { color: Card.text, fontSize: 13, flexShrink: 1 },

    statsRow: {
        flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', marginTop: 18,
        paddingVertical: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: Card.divider,
    },
    stat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
    statValue: { color: Card.title, fontSize: 20, fontWeight: '800' },
    statLabel: { color: Card.muted, fontSize: 11.5, fontWeight: '700', marginTop: 2, textTransform: 'uppercase', letterSpacing: 0.5 },
    statDivider: { width: 1, height: 30, backgroundColor: Card.divider },

    progressBox: { alignSelf: 'stretch', marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: 'rgba(94,114,228,0.06)' },
    progressHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    progressLabel: { color: Card.title, fontSize: 13, fontWeight: '700' },
    progressTrack: { height: 6, borderRadius: 3, backgroundColor: '#E2E6F3', overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 3 },
    completeBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: IconShape.success.bg },
    completeText: { color: '#1A8F63', fontWeight: '800', fontSize: 13.5 },

    // sections
    sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 26, marginBottom: 10, paddingHorizontal: 4 },
    sectionTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
    sectionActionWrap: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    sectionAction: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', opacity: 0.9 },

    row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, paddingHorizontal: 16 },
    rowDivider: { borderBottomWidth: 1, borderBottomColor: Card.divider },
    caption: { color: Card.muted, fontSize: 12, fontWeight: '600' },
    value: { color: Card.title, fontSize: 15, fontWeight: '700', marginTop: 2 },

    upiRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    qrThumb: { width: 42, height: 42, borderRadius: 8, borderWidth: 1, borderColor: Card.border },
    emptyState: { alignItems: 'center', gap: 4 },
    emptyTitle: { color: Card.title, fontSize: 16, fontWeight: '800', marginTop: 10 },
    emptyText: { color: Card.muted, fontSize: 13, textAlign: 'center' },

    // invite
    inviteCard: { borderRadius: Card.radius, padding: 18, overflow: 'hidden', backgroundColor: '#F5365C', ...Card.shadow },
    inviteCircle: { position: 'absolute', right: -50, top: -50, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.13)' },
    inviteTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    inviteLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
    inviteCode: { color: '#FFFFFF', fontSize: 28, fontWeight: '900', letterSpacing: 3, marginTop: 2 },
    giftBadge: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.2)' },
    inviteHint: { color: 'rgba(255,255,255,0.92)', fontSize: 13, marginTop: 8 },
    inviteActions: { flexDirection: 'row', gap: 10, marginTop: 14 },

    logout: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 22,
        paddingVertical: 15, borderRadius: 14, backgroundColor: '#FFFFFF', ...Card.shadow,
    },
    logoutText: { color: Brand.danger, fontWeight: '800', fontSize: 15 },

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
