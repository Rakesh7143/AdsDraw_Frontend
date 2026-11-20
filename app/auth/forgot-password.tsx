// app/auth/forgot-password.tsx
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

import { BASE_URL } from '@/constants/config';
import AppBackground from '@/components/ui/AppBackground';
import AppLogo from '@/components/ui/AppLogo';
import { Brand, Card } from '@/constants/brand';
import { goBack } from '@/utils/navigation';

import { translate as tr, useT } from '@/i18n';
export default function ForgotPasswordScreen() {
  const { t } = useT();
  const [step, setStep] = useState(1); // 1: email, 2: otp, 3: reset
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const sendOtp = async () => {
    if (!email.trim()) {
      Alert.alert(tr('common.error'), tr('auth.enterEmail'));
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/auth/forgot-password/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert('Success', data.message);
        setStep(2);
      } else {
        Alert.alert('Error', data.error);
      }
    } catch (err) {
      Alert.alert('Network error');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    if (!otp.trim()) {
      Alert.alert(tr('common.error'), tr('auth.enterOtp'));
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/auth/verify-otp/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), code: otp.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setStep(3);
      } else {
        Alert.alert('Error', data.error);
      }
    } catch (err) {
      Alert.alert('Network error');
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async () => {
    if (!newPassword.trim() || newPassword.length < 6) {
      Alert.alert(tr('common.error'), tr('auth.pw6'));
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/auth/reset-password/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          code: otp.trim(),
          new_password: newPassword,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert('Success', data.message);
        router.replace('/auth/login');
      } else {
        Alert.alert('Error', data.error);
      }
    } catch (err) {
      Alert.alert('Network error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppBackground variant="hero">
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.logoWrap}>
          <AppLogo size={76} wordmark="below" />
        </View>
        <View style={styles.card}>
          <Text style={styles.title}>{t('auth.resetTitle')}</Text>
          <Text style={styles.subtitle}>
            {step === 1
              ? t('auth.resetStep1')
              : step === 2
              ? t('auth.resetStep2')
              : t('auth.resetStep3')}
          </Text>

          {step === 1 && (
            <>
              <Text style={styles.label}>{t('auth.email')}</Text>
              <TextInput
                style={styles.input}
                placeholderTextColor="#ADB5BD"
                placeholder="your@email.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <TouchableOpacity style={styles.button} onPress={sendOtp} disabled={loading}>
                <LinearGradient colors={['#5BE3A8', '#16C784', '#1AAE6F']} style={styles.buttonGradient}>
                  {loading ? <ActivityIndicator color={Brand.onPrimary} /> : <Text style={styles.buttonText}>{t('auth.sendOtp')}</Text>}
                </LinearGradient>
              </TouchableOpacity>
            </>
          )}

          {step === 2 && (
            <>
              <Text style={styles.label}>OTP</Text>
              <TextInput
                style={styles.input}
                placeholderTextColor="#ADB5BD"
                placeholder={t('auth.otpPh')}
                value={otp}
                onChangeText={setOtp}
                keyboardType="number-pad"
                maxLength={6}
              />
              <TouchableOpacity style={styles.button} onPress={verifyOtp} disabled={loading}>
                <LinearGradient colors={['#5BE3A8', '#16C784', '#1AAE6F']} style={styles.buttonGradient}>
                  {loading ? <ActivityIndicator color={Brand.onPrimary} /> : <Text style={styles.buttonText}>{t('auth.verifyOtp')}</Text>}
                </LinearGradient>
              </TouchableOpacity>
              <TouchableOpacity onPress={sendOtp} style={{ marginTop: 12 }}>
                <Text style={styles.resendText}>{t('auth.resend')}</Text>
              </TouchableOpacity>
            </>
          )}

          {step === 3 && (
            <>
              <Text style={styles.label}>{t('auth.newPw')}</Text>
              <TextInput
                style={styles.input}
                placeholderTextColor="#ADB5BD"
                placeholder={t('auth.newPwPh')}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
              />
              <TouchableOpacity style={styles.button} onPress={resetPassword} disabled={loading}>
                <LinearGradient colors={['#5BE3A8', '#16C784', '#1AAE6F']} style={styles.buttonGradient}>
                  {loading ? <ActivityIndicator color={Brand.onPrimary} /> : <Text style={styles.buttonText}>{t('auth.resetTitle')}</Text>}
                </LinearGradient>
              </TouchableOpacity>
            </>
          )}
        </View>
        <TouchableOpacity onPress={() => goBack('/auth/login')} style={{ marginTop: 20 }}>
          <Text style={styles.backText}>{t('auth.backLogin')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 80 : 60,
  },
  logoWrap: { alignItems: 'center', marginBottom: 28 },
  card: {
    backgroundColor: Card.bg,
    borderRadius: Card.radius,
    padding: 24,
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
    ...Card.shadow,
  },
  title: { fontSize: 24, fontWeight: '800', color: Card.title, textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: Card.text, textAlign: 'center', marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '700', color: Card.text, marginBottom: 6 },
  input: {
    backgroundColor: Card.bgSoft,
    borderWidth: 1,
    borderColor: Card.border,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: Card.title,
    marginBottom: 16,
  },
  button: {
    borderRadius: 18,
    overflow: 'hidden',
    marginTop: 8,
    shadowColor: Brand.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
    elevation: 10,
  },
  buttonGradient: { paddingVertical: 16, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: Brand.onPrimary, fontWeight: '800', fontSize: 16 },
  resendText: { color: Brand.indigo, fontWeight: '700', textAlign: 'center' },
  backText: { color: Brand.textSecondary, fontWeight: '600', textAlign: 'center' },
});
