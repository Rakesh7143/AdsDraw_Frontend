// app/settings/index.tsx — user settings hub
import { router, Stack } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isAppLockEnabled, setAppLock } from '@/components/AppLockGate';
import AppBackground from '@/components/ui/AppBackground';
import { SUPPORT_EMAIL } from '@/constants/config';
import { TAB_BAR_SPACE } from '@/components/UserTabBar';
import GradientButton from '@/components/ui/GradientButton';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { SettingsRow, SettingsSection } from '@/components/ui/SettingsList';
import { Card } from '@/constants/brand';
import ApiService from '@/utils/api';
import { AppConfig, getAppConfig, useAppVersion } from '@/utils/appConfig';
import AuthService from '@/utils/auth';
import { resetStackTo } from '@/utils/consoleMode';
import TokenStorage from '@/utils/token';
import { TimeFormat, useTimeFormat } from '@/utils/timeFormat';
import { changedPreferences, resetUserPreferences } from '@/utils/userPrefs';
import { IconShape } from '@/constants/brand';
import { friendlyError } from '@/utils/friendlyError';
import { enableLocationFromSettings, locationStatus, LocationStatus } from '@/utils/location';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  const [lockOn, setLockOn] = useState(false);
  // Optional emails (wins, bonuses, "you can withdraw"); null until the profile loads
  const [emailOn, setEmailOn] = useState<boolean | null>(null);
  const [locStatus, setLocStatus] = useState<LocationStatus | null>(null);
  const [busy, setBusy] = useState<'' | 'export' | 'logoutall'>('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const version = useAppVersion();

  useEffect(() => {
    getAppConfig().then(setCfg);
    isAppLockEnabled().then(setLockOn);
    locationStatus().then(setLocStatus);
    ApiService.get('/api/auth/profile/')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setEmailOn(d?.user?.email_updates ?? true))
      .catch(() => setEmailOn(true));
  }, []);

  const toggleEmail = async (v: boolean) => {
    setEmailOn(v); // optimistic; undone below if the server says no
    try {
      const r = await ApiService.put('/api/auth/profile/', { email_updates: v });
      if (!r.ok) throw new Error();
    } catch {
      setEmailOn(!v);
      Alert.alert('Email updates', 'Could not save this setting. Check your connection and try again.');
    }
  };

  const toggleLock = async (v: boolean) => {
    const r = await setAppLock(v);
    if (r.ok) setLockOn(v);
    else if (r.message) Alert.alert('App lock', r.message);
  };

  const logoutAll = () =>
    Alert.alert('Sign out other devices', 'Every other phone signed in to your account will be signed out.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out others',
        style: 'destructive',
        onPress: async () => {
          setBusy('logoutall');
          try {
            const res = await ApiService.post('/api/auth/logout-all/', {});
            const data = await res.json();
            if (res.ok) {
              await TokenStorage.saveTokens(data.access, data.refresh);
              Alert.alert('Done', 'All other devices have been signed out.');
            } else Alert.alert('Error', data.error || 'Please try again.');
          } catch {
            Alert.alert('Error', 'Network error');
          } finally {
            setBusy('');
          }
        },
      },
    ]);

  const exportData = async () => {
    setBusy('export');
    try {
      const res = await ApiService.get('/api/auth/export/');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await Share.share({ title: 'My Roz Pick data', message: JSON.stringify(data, null, 2) });
    } catch (e: any) {
      Alert.alert('Could not export', friendlyError(e, 'Please try again.'));
    } finally {
      setBusy('');
    }
  };

  const support = cfg?.support?.email || SUPPORT_EMAIL;

  const resetSettings = async () => {
    const changed = await changedPreferences();
    Alert.alert(
      'Reset settings',
      (changed.length ? `These go back to default: ${changed.join(', ')}.` : 'Your settings are already on default.') +
        '\n\nYour account, wallet, picks and game progress are not affected.',
      changed.length
        ? [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Reset', style: 'destructive', onPress: async () => {
                await resetUserPreferences();
                setLockOn(false);
                Alert.alert('Done', 'Settings are back to default.');
              },
            },
          ]
        : [{ text: 'OK' }]
    );
  };

  return (
    <AppBackground>
      {/* No open animation: on Android the app-wide fade_from_bottom transition can get stuck fully
          transparent while this screen mounts, leaving only the blue window background (same as Games). */}
      <Stack.Screen options={{ animation: 'none' }} />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_SPACE }} showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Settings" subtitle="Security, privacy & help" />
        <View style={styles.body}>
          <SettingsSection title="Account & security">
            <SettingsRow icon="key-outline" label="Change password" hint="Use a strong, unique password" onPress={() => router.push('/settings/password')} />
            <SettingsRow icon="phone-portrait-outline" tone="info" label="Login activity" hint="Devices that signed in to your account" onPress={() => router.push('/settings/sessions')} />
            <SettingsRow icon="finger-print-outline" tone="success" label="App lock" hint="Fingerprint / face unlock when opening the app" switchValue={lockOn} onSwitch={toggleLock} />
            <SettingsRow icon="log-out-outline" tone="warning" label="Sign out other devices" loading={busy === 'logoutall'} onPress={logoutAll} last />
          </SettingsSection>

          <SettingsSection title="Preferences" footer="Time format applies to times across the app. Security and payout emails are always sent.">
            <TimeFormatRow />
            <SettingsRow icon="mail-outline" tone="info" label="Email updates" hint="Wins, referral bonuses and when you can withdraw"
              switchValue={emailOn ?? true} onSwitch={emailOn === null ? undefined : toggleEmail} last />
          </SettingsSection>

          <SettingsSection title="Wallet & payouts" footer={cfg ? `Withdrawals are paid within ${cfg.support.payout_sla_hours} hours to your UPI ID. Minimum ₹${Number(cfg.rules.min_withdrawal).toFixed(0)}.` : undefined}>
            <SettingsRow icon="receipt-outline" tone="success" label="Payout history & proofs" hint="See every withdrawal with its payment proof" onPress={() => router.push('/settings/payouts')} />
            <SettingsRow icon="card-outline" tone="info" label="UPI & profile" hint="Manage where winnings are paid" onPress={() => router.push('/profile')} last />
          </SettingsSection>

          <SettingsSection title="Fair play">
            <SettingsRow icon="shield-checkmark-outline" tone="primary" label="How results work" hint="Result time, prize split, past results" onPress={() => router.push('/settings/fair-play')} badge="Verified" last />
          </SettingsSection>

          <SettingsSection title="Privacy & data">
            {locStatus && locStatus !== 'unavailable' ? (
              <SettingsRow icon="location-outline" tone="success" label="Location"
                hint={locStatus === 'granted' ? 'On · approximate city for account safety' : 'Off · tap to share your city'}
                value={locStatus === 'granted' ? 'On' : 'Off'}
                onPress={async () => setLocStatus(await enableLocationFromSettings())} />
            ) : null}
            <SettingsRow icon="download-outline" tone="info" label="Download my data" hint="Profile, picks, wins, payouts" loading={busy === 'export'} onPress={exportData} />
            <SettingsRow icon="document-lock-outline" tone="default" label="Privacy Policy" onPress={() => router.push('/profile/privacy-policy')} />
            <SettingsRow icon="trash-outline" label="Delete my account" danger onPress={() => setDeleteOpen(true)} last />
          </SettingsSection>

          <SettingsSection title="Help & legal">
            <SettingsRow icon="mail-outline" tone="primary" label="Contact support" hint={cfg?.support?.hours} value={support} onPress={() => Linking.openURL(`mailto:${support}?subject=Roz%20Pick%20support`)} />
            <SettingsRow icon="document-text-outline" tone="default" label="Terms & Conditions" onPress={() => router.push('/profile/terms')} />
            <SettingsRow icon="heart-outline" tone="danger" label="Play responsibly" hint="Set limits and take breaks" onPress={() => router.push('/settings/fair-play')} />
            <SettingsRow icon="information-circle-outline" tone="info" label="About Roz Pick" value={`v${version}`} onPress={() => router.push('/settings/about')} last />
          </SettingsSection>

          <SettingsSection title="Reset" footer="Puts clock format, app lock, game sound, graphics and map choices back to default on this phone.">
            <SettingsRow icon="refresh-outline" label="Reset settings" hint="Back to default settings" danger onPress={resetSettings} last />
          </SettingsSection>
          <Text style={styles.versionFoot}>Roz Pick · Version {version}</Text>
        </View>
      </ScrollView>

      <DeleteAccountModal visible={deleteOpen} onClose={() => setDeleteOpen(false)} />
    </AppBackground>
  );
}

function TimeFormatRow() {
  const tf = useTimeFormat();
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const opts: { key: TimeFormat; label: string }[] = [
    { key: '12h', label: '12-hour' },
    { key: '24h', label: '24-hour' },
  ];
  return (
    <View style={styles.tfRow}>
      <View style={[styles.tfIcon, { backgroundColor: IconShape.info.bg }]}>
        <Text style={{ fontSize: 16 }}>🕒</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.tfLabel}>Time format</Text>
        <Text style={styles.tfHint}>Now {tf.clock(now, true)}</Text>
      </View>
      <View style={styles.tfSeg}>
        {opts.map((o) => (
          <Pressable key={o.key} onPress={() => tf.setFormat(o.key)} style={[styles.tfOpt, tf.format === o.key && styles.tfOptOn]} accessibilityRole="button" accessibilityState={{ selected: tf.format === o.key }}>
            <Text style={[styles.tfOptText, tf.format === o.key && { color: '#FFFFFF' }]}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function DeleteAccountModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) {
      setPassword('');
      setConfirm('');
      setError('');
    }
  }, [visible]);

  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await ApiService.post('/api/auth/delete-account/', { password, confirm });
      const data = await res.json();
      if (!res.ok) return setError(data.errors?.password?.[0] || data.error || 'Could not delete account.');
      await AuthService.logout();
      onClose();
      Alert.alert('Account deleted', 'Your account has been deleted. We’re sorry to see you go.');
      resetStackTo('/auth/login');
    } catch {
      setError('Network error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.dialog}>
          <Text style={styles.dialogTitle}>Delete your account?</Text>
          <Text style={styles.dialogText}>
            Your profile, photo, UPI ID and login history are removed and you can’t log in again. Payout and prize records are kept
            (without your personal details) as required for accounting. Withdraw any balance first — it can’t be recovered.
          </Text>
          <TextInput style={styles.input} placeholder="Your password" placeholderTextColor="#ADB5BD" secureTextEntry value={password} onChangeText={setPassword} autoCapitalize="none" />
          <TextInput style={styles.input} placeholder="Type DELETE to confirm" placeholderTextColor="#ADB5BD" value={confirm} onChangeText={setConfirm} autoCapitalize="characters" />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.btnRow}>
            <GradientButton title="Cancel" variant="white" compact onPress={onClose} style={{ flex: 1, backgroundColor: Card.bgSoft }} />
            <GradientButton title="Delete" variant="danger" compact onPress={remove} loading={busy} disabled={confirm.trim().toUpperCase() !== 'DELETE'} style={{ flex: 1 }} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  versionFoot: { textAlign: 'center', color: 'rgba(255,255,255,0.55)', fontSize: 12, fontWeight: '700', marginTop: 4, marginBottom: 8 },
  body: { paddingHorizontal: 18, width: '100%', maxWidth: 560, alignSelf: 'center' },
  overlay: { flex: 1, backgroundColor: 'rgba(15,30,61,0.65)', justifyContent: 'center', padding: 20 },
  dialog: { backgroundColor: Card.bg, borderRadius: 20, padding: 22 },
  dialogTitle: { color: Card.title, fontSize: 19, fontWeight: '900' },
  dialogText: { color: Card.text, fontSize: 13.5, lineHeight: 19, marginTop: 8, marginBottom: 14 },
  input: { borderWidth: 1, borderColor: Card.border, backgroundColor: Card.bgSoft, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: Card.title, marginBottom: 10 },
  error: { color: '#F5365C', fontWeight: '700', marginBottom: 8 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  tfRow: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 13, paddingHorizontal: 15, backgroundColor: Card.bg, borderBottomWidth: 1, borderBottomColor: Card.divider },
  tfIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  tfLabel: { color: Card.title, fontSize: 15, fontWeight: '700' },
  tfHint: { color: Card.muted, fontSize: 12.5, marginTop: 1, fontVariant: ['tabular-nums'] },
  tfSeg: { flexDirection: 'row', backgroundColor: Card.bgSoft, borderRadius: 10, padding: 3, borderWidth: 1, borderColor: Card.border },
  tfOpt: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  tfOptOn: { backgroundColor: '#5E72E4' },
  tfOptText: { color: Card.text, fontSize: 12.5, fontWeight: '800' },
});
