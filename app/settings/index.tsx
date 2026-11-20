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
import LanguageSheet from '@/components/LanguageSheet';
import { LANGUAGES, useT } from '@/i18n';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  const [lockOn, setLockOn] = useState(false);
  // Optional emails (wins, bonuses, "you can withdraw"); null until the profile loads
  const [emailOn, setEmailOn] = useState<boolean | null>(null);
  const [locStatus, setLocStatus] = useState<LocationStatus | null>(null);
  const [busy, setBusy] = useState<'' | 'export' | 'logoutall'>('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const version = useAppVersion();
  const { t, lang } = useT();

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
      Alert.alert(t('settings.emailUpdates'), t('settings.emailSaveFail'));
    }
  };

  const toggleLock = async (v: boolean) => {
    const r = await setAppLock(v);
    if (r.ok) setLockOn(v);
    else if (r.message) Alert.alert(t('settings.appLock'), r.message);
  };

  const logoutAll = () =>
    Alert.alert(t('settings.signOutOthers'), t('settings.signOutOthersMsg'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.signOutOthersBtn'),
        style: 'destructive',
        onPress: async () => {
          setBusy('logoutall');
          try {
            const res = await ApiService.post('/api/auth/logout-all/', {});
            const data = await res.json();
            if (res.ok) {
              await TokenStorage.saveTokens(data.access, data.refresh);
              Alert.alert(t('common.done'), t('settings.signedOutOthers'));
            } else Alert.alert(t('common.error'), data.error || t('common.tryAgain'));
          } catch {
            Alert.alert(t('common.error'), t('common.networkError'));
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
      Alert.alert(t('settings.exportFail'), friendlyError(e, t('common.tryAgain')));
    } finally {
      setBusy('');
    }
  };

  const support = cfg?.support?.email || SUPPORT_EMAIL;

  const resetSettings = async () => {
    const changed = await changedPreferences();
    Alert.alert(
      t('settings.resetSettings'),
      (changed.length ? t('settings.resetChanged', { list: changed.join(', ') }) : t('settings.resetAlready')) +
        '\n\n' + t('settings.resetSafe'),
      changed.length
        ? [
            { text: t('common.cancel'), style: 'cancel' },
            {
              text: t('settings.resetBtn'), style: 'destructive', onPress: async () => {
                await resetUserPreferences();
                setLockOn(false);
                Alert.alert(t('common.done'), t('settings.resetDone'));
              },
            },
          ]
        : [{ text: t('common.ok') }]
    );
  };

  return (
    <AppBackground>
      {/* No open animation: on Android the app-wide fade_from_bottom transition can get stuck fully
          transparent while this screen mounts, leaving only the blue window background (same as Games). */}
      <Stack.Screen options={{ animation: 'none' }} />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_SPACE }} showsVerticalScrollIndicator={false}>
        <ScreenHeader title={t('settings.title')} subtitle={t('settings.subtitle')} />
        <View style={styles.body}>
          <SettingsSection title={t('settings.secAccount')}>
            <SettingsRow icon="key-outline" label={t('settings.changePassword')} hint={t('settings.changePasswordHint')} onPress={() => router.push('/settings/password')} />
            <SettingsRow icon="phone-portrait-outline" tone="info" label={t('settings.loginActivity')} hint={t('settings.loginActivityHint')} onPress={() => router.push('/settings/sessions')} />
            <SettingsRow icon="finger-print-outline" tone="success" label={t('settings.appLock')} hint={t('settings.appLockHint')} switchValue={lockOn} onSwitch={toggleLock} />
            <SettingsRow icon="log-out-outline" tone="warning" label={t('settings.signOutOthers')} loading={busy === 'logoutall'} onPress={logoutAll} last />
          </SettingsSection>

          <SettingsSection title={t('settings.secPreferences')} footer={t('settings.prefFooter')}>
            <SettingsRow icon="language-outline" tone="primary" label={t('lang.title')} hint={t('lang.hint')}
              value={LANGUAGES.find((l) => l.code === lang)?.native} onPress={() => setLangOpen(true)} />
            <TimeFormatRow />
            <SettingsRow icon="mail-outline" tone="info" label={t('settings.emailUpdates')} hint={t('settings.emailUpdatesHint')}
              switchValue={emailOn ?? true} onSwitch={emailOn === null ? undefined : toggleEmail} last />
          </SettingsSection>

          <SettingsSection title={t('settings.secWallet')} footer={cfg ? t('settings.walletFooter', { hours: cfg.support.payout_sla_hours, min: Number(cfg.rules.min_withdrawal).toFixed(0) }) : undefined}>
            <SettingsRow icon="receipt-outline" tone="success" label={t('settings.payoutHistory')} hint={t('settings.payoutHistoryHint')} onPress={() => router.push('/settings/payouts')} />
            <SettingsRow icon="card-outline" tone="info" label={t('settings.upiProfile')} hint={t('settings.upiProfileHint')} onPress={() => router.push('/profile')} last />
          </SettingsSection>

          <SettingsSection title={t('settings.secFair')}>
            <SettingsRow icon="shield-checkmark-outline" tone="primary" label={t('settings.howResults')} hint={t('settings.howResultsHint')} onPress={() => router.push('/settings/fair-play')} badge={t('settings.verified')} last />
          </SettingsSection>

          <SettingsSection title={t('settings.secPrivacy')}>
            {locStatus && locStatus !== 'unavailable' ? (
              <SettingsRow icon="location-outline" tone="success" label={t('settings.location')}
                hint={locStatus === 'granted' ? t('settings.locationOn') : t('settings.locationOff')}
                value={locStatus === 'granted' ? t('common.on') : t('common.off')}
                onPress={async () => setLocStatus(await enableLocationFromSettings())} />
            ) : null}
            <SettingsRow icon="download-outline" tone="info" label={t('settings.downloadData')} hint={t('settings.downloadDataHint')} loading={busy === 'export'} onPress={exportData} />
            <SettingsRow icon="document-lock-outline" tone="default" label={t('settings.privacyPolicy')} onPress={() => router.push('/profile/privacy-policy')} />
            <SettingsRow icon="trash-outline" label={t('settings.deleteAccount')} danger onPress={() => setDeleteOpen(true)} last />
          </SettingsSection>

          <SettingsSection title={t('settings.secHelp')}>
            <SettingsRow icon="mail-outline" tone="primary" label={t('settings.contactSupport')} hint={cfg?.support?.hours} value={support} onPress={() => Linking.openURL(`mailto:${support}?subject=Roz%20Pick%20support`)} />
            <SettingsRow icon="document-text-outline" tone="default" label={t('settings.terms')} onPress={() => router.push('/profile/terms')} />
            <SettingsRow icon="heart-outline" tone="danger" label={t('settings.playResponsibly')} hint={t('settings.playResponsiblyHint')} onPress={() => router.push('/settings/fair-play')} />
            <SettingsRow icon="information-circle-outline" tone="info" label={t('settings.about')} value={`v${version}`} onPress={() => router.push('/settings/about')} last />
          </SettingsSection>

          <SettingsSection title={t('settings.secReset')} footer={t('settings.resetFooter')}>
            <SettingsRow icon="refresh-outline" label={t('settings.resetSettings')} hint={t('settings.resetHint')} danger onPress={resetSettings} last />
          </SettingsSection>
          <Text style={styles.versionFoot}>{t('settings.footer', { v: version })}</Text>
        </View>
      </ScrollView>

      <DeleteAccountModal visible={deleteOpen} onClose={() => setDeleteOpen(false)} />
      <LanguageSheet visible={langOpen} onClose={() => setLangOpen(false)} />
    </AppBackground>
  );
}

function TimeFormatRow() {
  const tf = useTimeFormat();
  const { t } = useT();
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const opts: { key: TimeFormat; label: string }[] = [
    { key: '12h', label: t('settings.12h') },
    { key: '24h', label: t('settings.24h') },
  ];
  return (
    <View style={styles.tfRow}>
      <View style={[styles.tfIcon, { backgroundColor: IconShape.info.bg }]}>
        <Text style={{ fontSize: 16 }}>🕒</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.tfLabel}>{t('settings.timeFormat')}</Text>
        <Text style={styles.tfHint}>{t('settings.timeNow', { time: tf.clock(now, true) })}</Text>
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
  const { t } = useT();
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
      if (!res.ok) return setError(data.errors?.password?.[0] || data.error || t('settings.delFail'));
      await AuthService.logout();
      onClose();
      Alert.alert(t('settings.deletedTitle'), t('settings.deletedMsg'));
      resetStackTo('/auth/login');
    } catch {
      setError(t('common.networkError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.dialog}>
          <Text style={styles.dialogTitle}>{t('settings.delTitle')}</Text>
          <Text style={styles.dialogText}>{t('settings.delText')}</Text>
          <TextInput style={styles.input} placeholder={t('settings.delPassword')} placeholderTextColor="#ADB5BD" secureTextEntry value={password} onChangeText={setPassword} autoCapitalize="none" />
          <TextInput style={styles.input} placeholder={t('settings.delConfirm')} placeholderTextColor="#ADB5BD" value={confirm} onChangeText={setConfirm} autoCapitalize="characters" />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.btnRow}>
            <GradientButton title={t('common.cancel')} variant="white" compact onPress={onClose} style={{ flex: 1, backgroundColor: Card.bgSoft }} />
            <GradientButton title={t('settings.delBtn')} variant="danger" compact onPress={remove} loading={busy} disabled={confirm.trim().toUpperCase() !== 'DELETE'} style={{ flex: 1 }} />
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
