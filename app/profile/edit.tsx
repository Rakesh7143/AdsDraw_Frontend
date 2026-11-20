// app/profile/edit.tsx
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TextInputProps,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppBackground from '@/components/ui/AppBackground';
import Avatar from '@/components/ui/Avatar';
import GlassCard from '@/components/ui/GlassCard';
import GradientButton from '@/components/ui/GradientButton';
import PhotoActionSheet from '@/components/ui/PhotoActionSheet';
import { Brand, BrandGradients, Card } from '@/constants/brand';
import { useProfilePhoto } from '@/hooks/useProfilePhoto';
import ApiService from '@/utils/api';
import { updateProfileDetails } from '@/utils/profilePhoto';
import { friendlyError } from '@/utils/friendlyError';
import { resetToLogin, goBack } from '@/utils/navigation';

import { translate as tr, useT } from '@/i18n';
type Form = { first_name: string; last_name: string; username: string; phone_number: string };
type Errors = Partial<Record<keyof Form, string>>;

const EMPTY: Form = { first_name: '', last_name: '', username: '', phone_number: '' };

// Username / mobile are only checked when changed, so older saved formats never block a save.
function validate(f: Form, initial: Form): Errors {
    const e: Errors = {};
    if (!f.first_name.trim()) e.first_name = 'First name is required.';
    if (f.first_name.trim().length > 30) e.first_name = 'Max 30 characters.';
    if (f.last_name.trim().length > 30) e.last_name = 'Max 30 characters.';
    const u = f.username.trim();
    if (u !== initial.username.trim()) {
        if (u.length < 3) e.username = 'At least 3 characters.';
        else if (!/^[\w.@+-]+$/.test(u)) e.username = 'Use letters, numbers and . _ @ + - only.';
    }
    const p = f.phone_number.trim();
    if (p !== initial.phone_number.trim() && p && !/^[6-9]\d{9}$/.test(p)) {
        e.phone_number = 'Enter a valid 10-digit mobile number.';
    }
    return e;
}

export default function EditProfileScreen() {
    const { t: tx } = useT();
    const insets = useSafeAreaInsets();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [user, setUser] = useState<any>(null);
    const [form, setForm] = useState<Form>(EMPTY);
    const [initial, setInitial] = useState<Form>(EMPTY);
    const [errors, setErrors] = useState<Errors>({});

    const applyUser = useCallback((u: any) => setUser((prev: any) => ({ ...(prev || {}), ...u })), []);
    const photo = useProfilePhoto(user?.profile_pic, applyUser);

    useEffect(() => {
        (async () => {
            try {
                const res = await ApiService.get('/api/auth/profile/');
                const data = await res.json();
                if (!res.ok || data.status !== 'success') throw new Error();
                const u = data.user;
                const f = {
                    first_name: u.first_name || '',
                    last_name: u.last_name || '',
                    username: u.username || '',
                    phone_number: u.phone_number || '',
                };
                setUser(u);
                setForm(f);
                setInitial(f);
            } catch (e: any) {
                if (e?.message === 'SESSION_EXPIRED') return resetToLogin();
                Alert.alert(tr('common.error'), tr('edit.loadFail'));
                goBack('/profile');
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    const dirty = useMemo(() => (Object.keys(form) as (keyof Form)[]).some((k) => form[k].trim() !== initial[k].trim()), [form, initial]);

    const set = (key: keyof Form) => (value: string) => {
        setForm((f) => ({ ...f, [key]: value }));
        if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
    };

    const handleSave = async () => {
        const v = validate(form, initial);
        setErrors(v);
        if (Object.keys(v).length) return;

        setSaving(true);
        try {
            const updated = await updateProfileDetails({
                first_name: form.first_name.trim(),
                last_name: form.last_name.trim(),
                username: form.username.trim(),
                phone_number: form.phone_number.trim(),
            });
            applyUser(updated);
            Alert.alert(tr('edit.updated'), tr('edit.saved'), [{ text: tr('common.ok'), onPress: () => goBack('/profile') }]);
        } catch (e: any) {
            if (e?.message === 'SESSION_EXPIRED') return resetToLogin();
            const fe: Errors = {};
            Object.entries(e?.fieldErrors || {}).forEach(([k, msgs]) => {
                (fe as any)[k] = Array.isArray(msgs) ? msgs[0] : String(msgs);
            });
            setErrors(fe);
            if (!Object.keys(fe).length) Alert.alert(tr('edit.notSaved'), friendlyError(e, tr('common.tryAgain')));
        } finally {
            setSaving(false);
        }
    };

    const fullName = [form.first_name, form.last_name].filter(Boolean).join(' ') || user?.username;

    return (
        <AppBackground>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
                    <Pressable onPress={() => goBack('/profile')} style={styles.iconBtn}>
                        <Feather name="arrow-left" size={20} color={Brand.text} />
                    </Pressable>
                    <Text style={styles.topTitle}>{tx('profile.editProfile')}</Text>
                    <View style={{ width: 42 }} />
                </View>

                {loading ? (
                    <View style={styles.centered}>
                        <ActivityIndicator color={Brand.primary} size="large" />
                    </View>
                ) : (
                    <ScrollView
                        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 120 }]}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        {/* PHOTO */}
                        <View style={styles.photoBlock}>
                            <Pressable onPress={photo.openSheet}>
                                <Avatar uri={photo.photoUri} name={fullName} size={128} loading={photo.uploading} />
                                <LinearGradient colors={BrandGradients.primary} style={styles.cameraBadge}>
                                    <Ionicons name="camera" size={18} color={Brand.onPrimary} />
                                </LinearGradient>
                            </Pressable>
                            <Pressable onPress={photo.openSheet} hitSlop={8}>
                                <Text style={styles.changePhoto}>{user?.profile_pic ? tx('edit.changePhoto') : tx('edit.addPhoto')}</Text>
                            </Pressable>
                            <Text style={styles.photoHint}>{tx('edit.photoHint')}</Text>
                        </View>

                        {/* DETAILS */}
                        <GlassCard style={{ gap: 4 }}>
                            <Text style={styles.cardTitle}>{tx('profile.personal')}</Text>
                            <View style={styles.row2}>
                                <Field
                                    style={{ flex: 1 }}
                                    label={tx('edit.firstName')}
                                    icon="person-outline"
                                    value={form.first_name}
                                    onChangeText={set('first_name')}
                                    error={errors.first_name}
                                    autoCapitalize="words"
                                    maxLength={30}
                                />
                                <Field
                                    style={{ flex: 1 }}
                                    label={tx('edit.lastName')}
                                    value={form.last_name}
                                    onChangeText={set('last_name')}
                                    error={errors.last_name}
                                    autoCapitalize="words"
                                    maxLength={30}
                                />
                            </View>
                            <Field
                                label={tx('profile.username')}
                                icon="at-outline"
                                value={form.username}
                                onChangeText={set('username')}
                                error={errors.username}
                                autoCapitalize="none"
                                autoCorrect={false}
                                maxLength={30}
                            />
                            <Field
                                label={tx('edit.mobile')}
                                icon="call-outline"
                                value={form.phone_number}
                                onChangeText={(t) => set('phone_number')(t.replace(/[^\d+]/g, ''))}
                                error={errors.phone_number}
                                keyboardType="phone-pad"
                                maxLength={13}
                                prefix="+91"
                            />
                        </GlassCard>

                        <GlassCard style={{ marginTop: 14 }}>
                            <Text style={styles.cardTitle}>{tx('edit.account')}</Text>
                            <Field label={tx('profile.email')} icon="mail-outline" value={user?.email || ''} editable={false} locked />
                            <View style={styles.note}>
                                <Ionicons name="information-circle-outline" size={16} color={Card.muted} />
                                <Text style={styles.noteText}>{tx('edit.emailLocked')}</Text>
                            </View>
                        </GlassCard>
                    </ScrollView>
                )}

                {!loading && (
                    <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 14 }]}>
                        <GradientButton
                            title={dirty ? tx('edit.saveChanges') : tx('edit.noChanges')}
                            icon={<Feather name="check" size={18} color={Brand.onPrimary} />}
                            onPress={handleSave}
                            loading={saving}
                            disabled={!dirty}
                        />
                    </View>
                )}
            </KeyboardAvoidingView>

            <PhotoActionSheet {...photo.sheetProps} />
        </AppBackground>
    );
}

type FieldProps = TextInputProps & {
    label: string;
    icon?: string;
    error?: string;
    prefix?: string;
    locked?: boolean;
    style?: any;
};

function Field({ label, icon, error, prefix, locked, style, ...input }: FieldProps) {
    const [focused, setFocused] = useState(false);
    return (
        <View style={[{ marginTop: 10 }, style]}>
            <Text style={styles.label}>{label}</Text>
            <View
                style={[
                    styles.inputWrap,
                    focused && styles.inputFocused,
                    !!error && styles.inputError,
                    locked && { opacity: 0.7 },
                ]}
            >
                {icon ? <Ionicons name={icon as any} size={17} color={focused ? Brand.indigo : Card.muted} /> : null}
                {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
                <TextInput
                    {...input}
                    style={styles.input}
                    placeholderTextColor="#ADB5BD"
                    onFocus={(e) => {
                        setFocused(true);
                        input.onFocus?.(e);
                    }}
                    onBlur={(e) => {
                        setFocused(false);
                        input.onBlur?.(e);
                    }}
                />
                {locked ? <Feather name="lock" size={15} color={Card.muted} /> : null}
            </View>
            {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 8 },
    topTitle: { color: Brand.text, fontSize: 18, fontWeight: '800' },
    iconBtn: {
        width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
        backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.border,
    },
    centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    scroll: { paddingHorizontal: 18, paddingTop: 8 },

    photoBlock: { alignItems: 'center', marginTop: 8, marginBottom: 22 },
    cameraBadge: {
        position: 'absolute', right: 4, bottom: 6, width: 40, height: 40, borderRadius: 20,
        alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: Brand.bg,
    },
    changePhoto: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', marginTop: 14 },
    photoHint: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 4 },

    cardTitle: { color: Card.title, fontSize: 16, fontWeight: '800', marginBottom: 2 },
    row2: { flexDirection: 'row', gap: 10 },
    label: { color: Card.text, fontSize: 13, fontWeight: '600', marginBottom: 6, marginLeft: 2 },
    inputWrap: {
        flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14,
        backgroundColor: Card.bgSoft, borderWidth: 1, borderColor: Card.border, borderRadius: 12,
    },
    inputFocused: { borderColor: Brand.indigo, backgroundColor: '#FFFFFF' },
    inputError: { borderColor: Brand.danger },
    input: { flex: 1, paddingVertical: Platform.OS === 'ios' ? 15 : 12, fontSize: 15, color: Card.title },
    prefix: { color: Card.text, fontSize: 15, fontWeight: '600' },
    error: { color: Brand.danger, fontSize: 12, marginTop: 6, marginLeft: 2 },
    note: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
    noteText: { color: Card.muted, fontSize: 12, flex: 1 },

    bottomBar: {
        position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 18, paddingTop: 12,
        backgroundColor: 'rgba(23,43,77,0.94)', borderTopWidth: 1, borderTopColor: Brand.border,
    },
});
