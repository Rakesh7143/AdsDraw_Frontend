// app/settings/password.tsx — change password
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppBackground from '@/components/ui/AppBackground';
import { TAB_BAR_SPACE } from '@/components/UserTabBar';
import GlassCard from '@/components/ui/GlassCard';
import GradientButton from '@/components/ui/GradientButton';
import PasswordField, { passwordRules } from '@/components/ui/PasswordField';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { Card } from '@/constants/brand';
import ApiService from '@/utils/api';
import TokenStorage from '@/utils/token';
import { goBack } from '@/utils/navigation';

import { translate as tr, useT } from '@/i18n';
export default function ChangePasswordScreen() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [logoutOthers, setLogoutOthers] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const e: Record<string, string> = {};
    const failed = passwordRules(next).find((r) => !r.ok);
    if (failed) e.new_password = `Password: ${failed.label.toLowerCase()}.`;
    if (next !== confirm) e.confirm = 'Passwords do not match.';
    setErrors(e);
    if (Object.keys(e).length) return;

    setBusy(true);
    try {
      const res = await ApiService.post('/api/auth/change-password/', { current_password: current, new_password: next, logout_others: logoutOthers });
      const data = await res.json();
      if (!res.ok) {
        setErrors({ current_password: data.errors?.current_password?.[0], new_password: data.errors?.new_password?.[0], general: data.error } as any);
        return;
      }
      await TokenStorage.saveTokens(data.access, data.refresh); // stay signed in on this phone
      Alert.alert(tr('cpw.changed'), logoutOthers ? tr('cpw.othersOut') : tr('cpw.updated'), [{ text: tr('common.ok'), onPress: () => goBack('/settings') }]);
    } catch {
      setErrors({ general: tr('common.networkError') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppBackground>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_SPACE }} keyboardShouldPersistTaps="handled">
          <ScreenHeader title={t('settings.changePassword')} subtitle={t('cpw.sub')} />
          <View style={styles.body}>
            <GlassCard>
              <PasswordField label={t('cpw.current')} mode="login" value={current} onChangeText={setCurrent} placeholder={t('cpw.current')} error={errors.current_password} />
              <PasswordField label={t('cpw.new')} mode="create" value={next} onChangeText={setNext} compareTo={confirm || undefined} placeholder={t('cpw.new')} error={errors.new_password} />
              <PasswordField label={t('cpw.confirm')} mode="confirm" value={confirm} onChangeText={setConfirm} compareTo={next} placeholder={t('cpw.repeat')} error={errors.confirm} />
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchTitle}>{t('settings.signOutOthers')}</Text>
                  <Text style={styles.switchSub}>{t('cpw.recommended')}</Text>
                </View>
                <Switch value={logoutOthers} onValueChange={setLogoutOthers} trackColor={{ true: '#5E72E4', false: '#DEE2E6' }} thumbColor="#FFFFFF" />
              </View>
              {errors.general ? <Text style={styles.error}>{errors.general}</Text> : null}
              <GradientButton title={t('cpw.update')} onPress={save} loading={busy} disabled={!current || !next || !confirm} style={{ marginTop: 8 }} />
            </GlassCard>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 18, width: '100%', maxWidth: 560, alignSelf: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  switchTitle: { color: Card.title, fontSize: 14.5, fontWeight: '800' },
  switchSub: { color: Card.muted, fontSize: 12.5 },
  error: { color: '#F5365C', fontWeight: '700', marginBottom: 8 },
});
