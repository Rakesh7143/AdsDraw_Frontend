// app/profile/index.tsx
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AuthService from '../../utils/auth';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import ApiService from '../../utils/api';
import React, { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    Modal,
    Platform,
    ScrollView, Share, StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    Linking
} from 'react-native';

import { BASE_URL, WEBSITE_URL } from '@/constants/config';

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
    blueDim: 'rgba(59,130,246,0.15)',
    gold: '#F5C451',
    goldDim: 'rgba(245,196,81,0.15)',
    red: '#FF5C5C',
    white: '#FFFFFF',
    textSec: '#B5B5B5',
    textMuted: '#707070',
    divider: 'rgba(255,255,255,0.08)',
};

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
}

export default function ProfileScreen() {
    // ─── STATE (unchanged) ────────────────────────────────
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(false);
    const [editModalVisible, setEditModalVisible] = useState(false);

    const [editFirstName, setEditFirstName] = useState('');
    const [editLastName, setEditLastName] = useState('');
    const [editEmail, setEditEmail] = useState('');
    const [editPhone, setEditPhone] = useState('');

    // UPI state
    const [upiId, setUpiId] = useState('');
    const [upiScannerUrl, setUpiScannerUrl] = useState<string | null>(null);
    const [upiModalVisible, setUpiModalVisible] = useState(false);
    const [tempUpiId, setTempUpiId] = useState('');
    const [tempImageUri, setTempImageUri] = useState<string | null>(null);
    const [savingUpi, setSavingUpi] = useState(false);

    // ─── HELPERS (unchanged) ──────────────────────────────

    // ============ FETCH PROFILE (unchanged) ============
    const fetchProfile = useCallback(async () => {
        try {
            const response = await ApiService.get('/api/auth/profile/');
            if (!response.ok) throw new Error('Failed to fetch profile');
            const data = await response.json();
            if (data.status === 'success') {
                const user = data.user;
                setProfile(user);
                setEditFirstName(user.first_name || '');
                setEditLastName(user.last_name || '');
                setEditEmail(user.email || '');
                setEditPhone(user.phone_number || '');
                setUpiId(user.upi_id || '');
                setUpiScannerUrl(user.upi_scanner_url || null);
            }
        } catch (error: any) {
            if (error?.message === 'SESSION_EXPIRED') {
                router.replace('/auth/login');
                return;
            }
            Alert.alert('Error', 'Failed to load profile.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchProfile();
    }, [fetchProfile]);

    // ============ UPDATE PROFILE (unchanged) ============
    const handleUpdateProfile = async () => {
        if (!profile) return;
        setUpdating(true);

        try {
            const response = await ApiService.put('/api/auth/profile/', {
                first_name: editFirstName.trim(),
                last_name: editLastName.trim(),
                email: editEmail.trim(),
                phone_number: editPhone.trim(),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Update failed');

            setProfile({
                ...profile,
                first_name: editFirstName.trim(),
                last_name: editLastName.trim(),
                email: editEmail.trim(),
                phone_number: editPhone.trim(),
            });
            setEditModalVisible(false);
            Alert.alert('Success', 'Profile updated!');
        } catch (error: any) {
            if (error?.message === 'SESSION_EXPIRED') {
                router.replace('/auth/login');
                return;
            }
            Alert.alert('Error', error.message);
        } finally {
            setUpdating(false);
        }
    };

    // ============ SAVE UPI (unchanged) ============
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
            const type = match ? `image/${match[1]}` : 'image/jpeg';
            formData.append('upi_scanner', {
                uri: Platform.OS === 'android' ? tempImageUri : tempImageUri.replace('file://', ''),
                type,
                name: filename,
            } as any);
        }

        const doUpload = async (token: string) => {
            return fetch(`${BASE_URL}/api/profile/upi/`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${token}` },
                body: formData,
            });
        };

        try {
            let token = await AuthService.getValidAccessToken();
            if (!token) {
                await AuthService.logout();
                router.replace("/auth/login");
                return;
            }

            let response = await doUpload(token);

            if (response.status === 401) {
                const newToken = await AuthService.refreshAccessToken();
                if (!newToken) {
                    await AuthService.logout();
                    router.replace("/auth/login");
                    return;
                }
                response = await doUpload(newToken);
            }

            const data = await response.json();
            if (data.success) {
                setUpiId(trimmed);
                setUpiScannerUrl(data.upi_scanner_url || null);
                setUpiModalVisible(false);
                Alert.alert('Success', data.message);
            } else {
                Alert.alert('Error', data.error || 'Failed to save UPI details');
            }
        } catch (error) {
            Alert.alert('Error', 'Network error');
        } finally {
            setSavingUpi(false);
        }
    };

    // ============ PICK IMAGE (unchanged) ============
    const pickImage = async () => {
        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permissionResult.granted) {
            Alert.alert('Permission required', 'Gallery access is needed to upload QR code.');
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
        });
        if (!result.canceled && result.assets?.length > 0) {
            setTempImageUri(result.assets[0].uri);
        }
    };

    const openScannerPlaceholder = () => {
        Alert.alert('QR Scanner', 'Camera scanner will be integrated soon.');
    };

    // ============ SHARE REFERRAL CODE ============
    const handleShareReferral = async () => {
        if (!profile?.referral_id) return;
        try {
            await Share.share({
                message: `Join me on Rozona! Use my referral code: ${profile.referral_id} and get a bonus ₹10!\n\n${WEBSITE_URL}`,
            });
        } catch (error) {
            console.log('Share error:', error);
        }
    };

    // ============ COPY REFERRAL CODE ============
    const handleCopyReferral = async () => {
        if (!profile?.referral_id) return;
        await Clipboard.setStringAsync(profile.referral_id);
        Alert.alert('Copied!', `Referral code ${profile.referral_id} copied to clipboard.`);
    };

    // ============ LOGOUT (unchanged) ============
    const handleLogout = () => {
        Alert.alert(
            "Logout",
            "Are you sure?",
            [
                {
                    text: "Cancel",
                    style: "cancel",
                },
                {
                    text: "Logout",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            const accessToken = await AuthService.getValidAccessToken();
                            const refreshToken = await AuthService.getRefreshToken();

                            if (accessToken && refreshToken) {
                                await fetch(`${BASE_URL}/api/auth/logout/`, {
                                    method: "POST",
                                    headers: {
                                        "Content-Type": "application/json",
                                        Authorization: `Bearer ${accessToken}`,
                                    },
                                    body: JSON.stringify({
                                        refresh: refreshToken,
                                    }),
                                });
                            }
                        } catch (error) {
                            console.log("Logout API Error:", error);
                        } finally {
                            await AuthService.logout();
                            router.dismissAll();
                            router.replace("/auth/login");
                        }
                    },
                },
            ]
        );
    };

    // ─── LOADING ────────────────────────────────────────
    if (loading) {
        return (
            <View style={[styles.container, styles.centered]}>
                <View style={styles.skeletonAvatar} />
                <View style={styles.skeletonLine} />
                <View style={styles.skeletonLineShort} />
            </View>
        );
    }

    if (!profile) {
        return (
            <View style={[styles.container, styles.centered]}>
                <Feather name="alert-circle" size={48} color={T.red} />
                <Text style={styles.errorText}>Profile not available</Text>
                <TouchableOpacity style={styles.retryBtn} onPress={fetchProfile}>
                    <Text style={styles.retryBtnText}>Retry</Text>
                </TouchableOpacity>
            </View>
        );
    }

    // Compute profile completion percentage
    const fields = [
        profile.first_name,
        profile.last_name,
        profile.email,
        profile.phone_number,
        upiId,
    ];
    const filledCount = fields.filter(Boolean).length;
    const completionPercent = Math.round((filledCount / fields.length) * 100);

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
            {/* ─── PROFILE COVER ───────────────────────────────── */}
            <View style={styles.cover}>
                {/* Back button */}
                <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                    <Feather name="arrow-left" size={22} color={T.white} />
                </TouchableOpacity>

                <View style={styles.avatarWrapper}>
                    <LinearGradient colors={[T.green, T.greenGlow]} style={styles.avatarBorder}>
                        <View style={styles.avatarInner}>
                            <Text style={styles.avatarText}>
                                {profile.first_name ? profile.first_name.charAt(0).toUpperCase() : 'U'}
                            </Text>
                        </View>
                    </LinearGradient>
                    {/* Edit avatar icon (optional) */}
                    <TouchableOpacity style={styles.editAvatarBtn}>
                        <Feather name="camera" size={16} color={T.white} />
                    </TouchableOpacity>
                </View>

                <Text style={styles.profileName}>
                    {profile.first_name ? `${profile.first_name} ${profile.last_name || ''}` : profile.username}
                </Text>
                <Text style={styles.profileEmail}>{profile.email}</Text>
                <Text style={styles.profileUser}>@{profile.username}</Text>

                {/* Completion badge */}
                <View style={styles.completionBadge}>
                    <View style={styles.completionBarBg}>
                        <View style={[styles.completionBarFill, { width: `${completionPercent}%` }]} />
                    </View>
                    <Text style={styles.completionText}>{completionPercent}% profile complete</Text>
                </View>
            </View>

            {/* ─── PERSONAL INFORMATION CARD ──────────────── */}
            <View style={styles.glassCard}>
                <View style={styles.cardHeader}>
                    <MaterialCommunityIcons name="card-account-details-outline" size={20} color={T.green} />
                    <Text style={styles.cardTitle}>Personal Information</Text>
                </View>
                <InfoRow icon="person-outline" label="Username" value={profile.username} />
                <InfoRow icon="person-outline" label="First Name" value={profile.first_name || '—'} />
                <InfoRow icon="person-outline" label="Last Name" value={profile.last_name || '—'} />
                <InfoRow icon="mail-outline" label="Email" value={profile.email || '—'} />
                <InfoRow icon="call-outline" label="Phone" value={profile.phone_number || '—'} />
            </View>

            {/* ─── UPI CARD ────────────────────────────────── */}
            <View style={styles.glassCard}>
                <View style={styles.cardHeader}>
                    <MaterialCommunityIcons name="bank-transfer" size={20} color={T.purple} />
                    <Text style={styles.cardTitle}>UPI ID</Text>
                </View>
                {upiId ? (
                    <>
                        <Text style={styles.upiDisplay}>{upiId}</Text>
                        {upiScannerUrl && (
                            <Image source={{ uri: upiScannerUrl }} style={styles.upiQr} />
                        )}
                        <TouchableOpacity
                            style={styles.outlineBtn}
                            onPress={() => {
                                setTempUpiId(upiId);
                                setTempImageUri(null);
                                setUpiModalVisible(true);
                            }}
                        >
                            <Text style={styles.outlineBtnText}>Edit UPI</Text>
                        </TouchableOpacity>
                    </>
                ) : (
                    <View style={styles.emptyState}>
                        <MaterialCommunityIcons name="qrcode-scan" size={36} color={T.textMuted} />
                        <Text style={styles.emptyText}>No UPI ID added</Text>
                        <TouchableOpacity
                            style={styles.primaryBtn}
                            onPress={() => {
                                setTempUpiId('');
                                setTempImageUri(null);
                                setUpiModalVisible(true);
                            }}
                        >
                            <Text style={styles.primaryBtnText}>Add UPI ID</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </View>

            {/* ─── REFERRAL CARD ─────────────────────────────── */}
            <View style={styles.referralCard}>
                <View style={styles.refIconBg}>
                    <MaterialCommunityIcons name="gift-outline" size={24} color={T.purple} />
                </View>
                <Text style={styles.refTitle}>Your Referral Code</Text>
                <Text style={styles.refCode}>{profile.referral_id}</Text>
                <View style={styles.refActions}>
                    <TouchableOpacity style={styles.refShareBtn} onPress={handleShareReferral}>
                        <Feather name="share-2" size={16} color={T.purple} />
                        <Text style={styles.refShareText}>Share</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.refCopyBtn} onPress={handleCopyReferral}>
                        <Feather name="copy" size={16} color={T.white} />
                        <Text style={styles.refCopyText}>Copy</Text>
                    </TouchableOpacity>
                </View>
            </View>


            {/* ─── LEGAL CARD ─────────────────────────────── */}
            <View style={styles.glassCard}>
                <View style={styles.cardHeader}>
                    <MaterialCommunityIcons name="file-document-outline" size={20} color={T.blue} />
                    <Text style={styles.cardTitle}>Legal</Text>
                </View>
                <TouchableOpacity
                    style={styles.legalRow}
                    onPress={() => router.push('/profile/privacy-policy')}   // <-- changed
                >
                    <View style={styles.infoLeft}>
                        <Ionicons name="shield-checkmark-outline" size={18} color={T.textSec} />
                        <Text style={styles.infoLabel}>Privacy Policy</Text>
                    </View>
                    <Feather name="chevron-right" size={16} color={T.textMuted} />
                </TouchableOpacity>
                <TouchableOpacity
                    style={styles.legalRow}
                    onPress={() => router.push('/profile/terms')}   // <-- changed
                >
                    <View style={styles.infoLeft}>
                        <Ionicons name="document-text-outline" size={18} color={T.textSec} />
                        <Text style={styles.infoLabel}>Terms & Conditions</Text>
                    </View>
                    <Feather name="chevron-right" size={16} color={T.textMuted} />
                </TouchableOpacity>
            </View>

            {/* ─── ACTION BUTTONS ───────────────────────────── */}
            <TouchableOpacity style={styles.editProfileBtn} onPress={() => setEditModalVisible(true)}>
                <LinearGradient colors={[T.green, '#6FCF20']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gradientBtn}>
                    <Feather name="edit-3" size={18} color="#0a1a00" />
                    <Text style={styles.gradientBtnText}>Edit Profile</Text>
                </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                <Feather name="log-out" size={18} color={T.red} />
                <Text style={styles.logoutBtnText}>Logout</Text>
            </TouchableOpacity>

            {/* ============ EDIT PROFILE MODAL (unchanged logic) ============ */}
            <Modal visible={editModalVisible} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={styles.modalGlass}>
                        <Text style={styles.modalTitle}>Edit Profile</Text>
                        <InputField icon="person-outline" value={editFirstName} onChangeText={setEditFirstName} placeholder="First name" />
                        <InputField icon="person-outline" value={editLastName} onChangeText={setEditLastName} placeholder="Last name" />
                        <InputField icon="mail-outline" value={editEmail} onChangeText={setEditEmail} placeholder="Email" keyboardType="email-address" />
                        <InputField icon="call-outline" value={editPhone} onChangeText={setEditPhone} placeholder="Phone" keyboardType="phone-pad" />
                        <View style={styles.modalBtnRow}>
                            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setEditModalVisible(false)}>
                                <Text style={styles.modalCancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.modalSaveBtn} onPress={handleUpdateProfile} disabled={updating}>
                                {updating ? (
                                    <ActivityIndicator color="#0a1a00" />
                                ) : (
                                    <Text style={styles.modalSaveText}>Save</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* ============ UPI MODAL (unchanged logic) ============ */}
            <Modal visible={upiModalVisible} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={styles.modalGlass}>
                        <Text style={styles.modalTitle}>{upiId ? 'Update UPI' : 'Add UPI'}</Text>
                        <InputField
                            icon="card-outline"
                            value={tempUpiId}
                            onChangeText={setTempUpiId}
                            placeholder="example@upi"
                            autoCapitalize="none"
                        />
                        <TouchableOpacity style={styles.uploadRow} onPress={pickImage}>
                            <MaterialCommunityIcons name="image-outline" size={20} color={T.purple} />
                            <Text style={styles.uploadText}>
                                {tempImageUri ? 'Change QR Image' : 'Upload QR Image'}
                            </Text>
                        </TouchableOpacity>
                        {tempImageUri && (
                            <Image source={{ uri: tempImageUri }} style={styles.previewImage} />
                        )}
                        <TouchableOpacity style={styles.uploadRow} onPress={openScannerPlaceholder}>
                            <Ionicons name="qr-code-outline" size={20} color={T.purple} />
                            <Text style={styles.uploadText}>Scan QR Code</Text>
                        </TouchableOpacity>
                        <View style={styles.modalBtnRow}>
                            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setUpiModalVisible(false)}>
                                <Text style={styles.modalCancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.modalSaveBtn} onPress={handleSaveUpi} disabled={savingUpi}>
                                {savingUpi ? (
                                    <ActivityIndicator color="#0a1a00" />
                                ) : (
                                    <Text style={styles.modalSaveText}>Save UPI</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </ScrollView>
    );
}

// ─── REUSABLE COMPONENTS (styled) ──────────────────────
function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
    return (
        <View style={styles.infoRow}>
            <View style={styles.infoLeft}>
                <Ionicons name={icon as any} size={18} color={T.textSec} />
                <Text style={styles.infoLabel}>{label}</Text>
            </View>
            <Text style={styles.infoValue} numberOfLines={1}>{value}</Text>
        </View>
    );
}

function InputField({ icon, ...props }: { icon: string } & TextInput['props']) {
    return (
        <View style={styles.inputWrapper}>
            <Ionicons name={icon as any} size={18} color={T.textMuted} style={styles.inputIcon} />
            <TextInput
                style={styles.textInput}
                placeholderTextColor={T.textMuted}
                {...props}
            />
        </View>
    );
}

// ─── STYLES ─────────────────────────────────────────────
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: T.bg },
    centered: { justifyContent: 'center', alignItems: 'center' },
    scrollContent: { paddingBottom: 60 },

    // ─── LOADING / ERROR ──────────────────────────────
    skeletonAvatar: {
        width: 80, height: 80, borderRadius: 40,
        backgroundColor: T.glassBorder, marginBottom: 20,
    },
    skeletonLine: {
        width: 180, height: 14, borderRadius: 7,
        backgroundColor: T.glassBorder, marginBottom: 12,
    },
    skeletonLineShort: {
        width: 120, height: 12, borderRadius: 6,
        backgroundColor: T.glassBorder,
    },
    errorText: { fontSize: 16, color: T.red, marginBottom: 16, marginTop: 12 },
    retryBtn: { backgroundColor: T.green, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 20 },
    retryBtnText: { color: '#0a1a00', fontWeight: '700' },

    // ─── COVER ────────────────────────────────────────
    cover: {
        alignItems: 'center',
        paddingTop: 60,
        paddingBottom: 30,
        backgroundColor: T.bgCard,
        borderBottomWidth: 1,
        borderBottomColor: T.divider,
        position: 'relative',
    },
    backBtn: {
        position: 'absolute',
        top: 50,
        left: 20,
        width: 38, height: 38,
        borderRadius: 12,
        backgroundColor: T.glass,
        borderWidth: 1, borderColor: T.glassBorder,
        justifyContent: 'center', alignItems: 'center',
    },
    avatarWrapper: {
        marginBottom: 16,
    },
    avatarBorder: {
        width: 96, height: 96, borderRadius: 48,
        justifyContent: 'center', alignItems: 'center',
        shadowColor: T.green, shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.4, shadowRadius: 10, elevation: 10,
    },
    avatarInner: {
        width: 88, height: 88, borderRadius: 44,
        backgroundColor: T.bgCard,
        justifyContent: 'center', alignItems: 'center',
        borderWidth: 3, borderColor: T.bgCard,
    },
    avatarText: { fontSize: 36, fontWeight: '800', color: T.green },
    editAvatarBtn: {
        position: 'absolute', bottom: 0, right: -4,
        width: 30, height: 30, borderRadius: 15,
        backgroundColor: T.green, justifyContent: 'center', alignItems: 'center',
        borderWidth: 2, borderColor: T.bgCard,
    },
    profileName: { fontSize: 22, fontWeight: '700', color: T.white, marginTop: 4 },
    profileEmail: { fontSize: 14, color: T.textSec, marginTop: 2 },
    profileUser: { fontSize: 13, color: T.textMuted, marginTop: 2 },
    completionBadge: {
        marginTop: 16,
        alignItems: 'center',
    },
    completionBarBg: {
        width: 160, height: 6, backgroundColor: T.glassBorder, borderRadius: 3, overflow: 'hidden',
    },
    completionBarFill: {
        height: '100%', backgroundColor: T.green, borderRadius: 3,
    },
    completionText: {
        fontSize: 11, color: T.textMuted, marginTop: 6, fontWeight: '600',
    },

    // ─── GLASS CARD ───────────────────────────────────
    glassCard: {
        backgroundColor: T.glass,
        borderWidth: 1, borderColor: T.glassBorder,
        borderRadius: 24, marginHorizontal: 20, marginBottom: 16, padding: 18,
    },
    cardHeader: {
        flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14,
    },
    cardTitle: { fontSize: 16, fontWeight: '700', color: T.white },

    // Info rows
    infoRow: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingVertical: 14,
        borderBottomWidth: 1, borderBottomColor: T.divider,
    },
    legalRow: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingVertical: 14,
        borderBottomWidth: 1, borderBottomColor: T.divider,
    },
    infoLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    infoLabel: { fontSize: 14, color: T.textSec, fontWeight: '500' },
    infoValue: { fontSize: 14, color: T.white, fontWeight: '600', maxWidth: '55%', textAlign: 'right' },

    // UPI card specific
    upiDisplay: {
        fontSize: 18, fontWeight: '700', color: T.purple, fontFamily: 'monospace', marginBottom: 12,
    },
    upiQr: {
        width: 120, height: 120, borderRadius: 12, marginBottom: 12, alignSelf: 'center',
    },
    outlineBtn: {
        borderWidth: 1, borderColor: T.purple + '50', borderRadius: 14,
        paddingVertical: 12, alignItems: 'center',
    },
    outlineBtnText: { fontWeight: '600', color: T.purple },
    emptyState: { alignItems: 'center', paddingVertical: 10 },
    emptyText: { color: T.textMuted, marginTop: 8, marginBottom: 12 },
    primaryBtn: {
        backgroundColor: T.green, borderRadius: 30,
        paddingVertical: 14, paddingHorizontal: 24,
    },
    primaryBtnText: { fontWeight: '700', color: '#0a1a00' },

    // Referral card
    referralCard: {
        backgroundColor: T.purpleDim,
        borderWidth: 1, borderColor: T.purple + '30',
        borderRadius: 24, marginHorizontal: 20, marginBottom: 20,
        padding: 20, alignItems: 'center',
    },
    refIconBg: {
        width: 48, height: 48, borderRadius: 24,
        backgroundColor: T.purple + '25', justifyContent: 'center', alignItems: 'center', marginBottom: 12,
    },
    refTitle: { fontSize: 14, fontWeight: '600', color: T.textSec, marginBottom: 6 },
    refCode: {
        fontSize: 22, fontWeight: '800', color: T.purple, letterSpacing: 2,
        fontFamily: 'monospace', marginBottom: 16,
    },
    refActions: { flexDirection: 'row', gap: 12 },
    refShareBtn: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: T.purple + '20', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10,
    },
    refShareText: { color: T.purple, fontWeight: '600' },
    refCopyBtn: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: T.purple, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10,
    },
    refCopyText: { color: T.white, fontWeight: '600' },

    // Action buttons
    editProfileBtn: {
        marginHorizontal: 20, marginBottom: 12,
        borderRadius: 30, overflow: 'hidden',
        shadowColor: T.green, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 8,
    },
    gradientBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        paddingVertical: 16, gap: 10,
    },
    gradientBtnText: { fontWeight: '800', color: '#0a1a00', fontSize: 16 },
    logoutBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        marginHorizontal: 20, paddingVertical: 16,
        backgroundColor: 'rgba(255,92,92,0.08)', borderWidth: 1, borderColor: T.red + '30',
        borderRadius: 30, gap: 8,
    },
    logoutBtnText: { fontWeight: '700', color: T.red, fontSize: 16 },

    // Modals
    modalOverlay: {
        flex: 1, backgroundColor: 'rgba(0,0,0,0.7)',
        justifyContent: 'center', alignItems: 'center', padding: 20,
    },
    modalGlass: {
        backgroundColor: T.bgCard,
        borderWidth: 1, borderColor: T.glassBorder,
        borderRadius: 28, padding: 24, width: '100%', maxWidth: 400,
    },
    modalTitle: {
        fontSize: 20, fontWeight: '800', color: T.white,
        textAlign: 'center', marginBottom: 20,
    },
    inputWrapper: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
        borderRadius: 16, marginBottom: 12, paddingHorizontal: 14,
    },
    inputIcon: { marginRight: 10 },
    textInput: {
        flex: 1, paddingVertical: 14,
        fontSize: 15, color: T.white,
    },
    uploadRow: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        marginBottom: 10, paddingVertical: 8,
    },
    uploadText: { color: T.purple, fontWeight: '600' },
    previewImage: {
        width: 80, height: 80, borderRadius: 12, alignSelf: 'center', marginBottom: 10,
    },
    modalBtnRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
    modalCancelBtn: {
        flex: 1, paddingVertical: 14, borderRadius: 30,
        backgroundColor: T.glass, borderWidth: 1, borderColor: T.glassBorder,
        alignItems: 'center',
    },
    modalCancelText: { fontWeight: '700', color: T.textSec },
    modalSaveBtn: {
        flex: 1, paddingVertical: 14, borderRadius: 30,
        backgroundColor: T.green, alignItems: 'center',
        shadowColor: T.green, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5,
    },
    modalSaveText: { fontWeight: '700', color: '#0a1a00' },
});