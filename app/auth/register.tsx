// app/auth/register.tsx
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import TokenStorage from "../../utils/token";
import { signInWithGoogle } from "../../utils/useGoogleAuth";
import { loginWithGoogle } from "../../utils/googleAuth";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useRef, useState, useEffect } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { getDeviceFingerprint } from "../../utils/deviceFingerprint";

import { BASE_URL } from '@/constants/config';
import AppBackground from '@/components/ui/AppBackground';
import LegalConsent from '@/components/legal/LegalConsent';
import AppLogo from '@/components/ui/AppLogo';
import { translate as tr, useT } from '@/i18n';
import PasswordField, { passwordRules } from '@/components/ui/PasswordField';
import { Brand } from '@/constants/brand';
import { goBack } from '@/utils/navigation';

// -----------------------------
// 🎨 PREMIUM DARK THEME
// -----------------------------
const Theme = {
  bgPrimary: "#172B4D",
  bgSecondary: "#1E2F5C",
  bgCard: "#FFFFFF",
  glassCard: "#F7FAFC",
  accentGreen: Brand.primary,
  accentGreenGlow: "#5BE3A8",
  purple: "#5E72E4",
  blue: "#3B82F6",
  gold: "#F5A524",
  danger: "#F5365C",
  success: "#22C55E",
  textPrimary: "#172B4D",
  textSecondary: "#525F7F",
  textMuted: "#8898AA",
  divider: "#E9ECEF",
  cardBorder: "rgba(255,255,255,0.6)",
  inputBg: "#F7FAFC",
  inputBorder: "#E9ECEF",
  inputFocusBorder: "#5E72E4",
  errorBg: "rgba(245,54,92,0.08)",
};


export default function RegisterScreen() {
  const { t } = useT();
  // Form state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");

  // UI state
  const [step, setStep] = useState(1);
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [generalError, setGeneralError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Device fingerprint
  const [deviceFingerprint, setDeviceFingerprint] = useState("");

  // Animation for OTP boxes
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const otpInputRef = useRef<TextInput>(null)

  const clearErrors = () => {
    setGeneralError("");
    setFieldErrors({});
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setGeneralError("");
    const googleResult = await signInWithGoogle();

    if ("error" in googleResult) {
      setGeneralError(googleResult.error);
      setLoading(false);
      return;
    }

    const result = await loginWithGoogle(googleResult.idToken, { referralCode });
    if (result.success) {
      router.replace(result.isAdmin ? "/admin" : "/dashboard");
    } else {
      setGeneralError(result.error || tr('auth.googleFail'));
    }
    setLoading(false);
  };

  // Step 1: Send OTP
  const handleSendOtp = async () => {
    clearErrors();

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail.endsWith("@gmail.com")) {
      setFieldErrors({ email: tr('auth.gmailOnly') });
      return;
    }

    const failedRule = passwordRules(password).find((r) => !r.ok);
    if (failedRule) {
      setFieldErrors({ password: tr('auth.pwRule', { rule: failedRule.label }) });
      return;
    }
    if (password !== passwordConfirm) {
      setFieldErrors({ passwordConfirm: tr('auth.pwMismatch') });
      return;
    }

    setLoading(true);

    try {
      let fp = deviceFingerprint;
      if (!fp) {
        fp = await getDeviceFingerprint();
        setDeviceFingerprint(fp);
      }

      const checkRes = await fetch(`${BASE_URL}/api/auth/check-device/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_fingerprint: fp }),
      });
      const checkData = await checkRes.json();
      if (!checkData.allowed) {
        setGeneralError(checkData.error || "Registration not allowed from this device.");
        setLoading(false);
        return;
      }
    } catch (err) {
      // proceed anyway
    }

    const payload = {
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      username: username.trim(),
      email: trimmedEmail,
      phone_number: phoneNumber.trim(),
      referral_code: referralCode.trim(),
      password,
      password_confirm: passwordConfirm,
      device_fingerprint: deviceFingerprint,
    };

    try {
      const response = await fetch(`${BASE_URL}/api/auth/register/initiate/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        Alert.alert(tr('auth.success'), tr('auth.otpSent'));
        setStep(2);
      } else {
        if (data.errors) {
          const errors: Record<string, string> = {};
          for (const [field, messages] of Object.entries(data.errors)) {
            const fieldName = field.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
            errors[fieldName] = Array.isArray(messages) ? messages[0] : String(messages);
          }
          setFieldErrors(errors);
        } else {
          setGeneralError(data.error || data.message || tr('auth.regFail'));
        }
      }
    } catch (error) {
      setGeneralError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOtp = async () => {
    if (!otp.trim()) {
      Alert.alert(tr('common.error'), tr('auth.enterOtp'));
      return;
    }
    setLoading(true);
    setGeneralError("");

    try {
      const response = await fetch(`${BASE_URL}/api/auth/register/verify-otp/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: otp.trim(),
          device_fingerprint: deviceFingerprint,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        await TokenStorage.saveTokens(
          data.access,
          data.refresh
        );
        router.replace("/dashboard");
      } else {
        setGeneralError(data.error || data.message || tr('auth.otpFail'));
      }
    } catch (error) {
      setGeneralError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Helper to render OTP boxes
  const renderOtpBoxes = () => {
    const digits = otp.split("");
    const boxes = [];
    for (let i = 0; i < 6; i++) {
      const filled = i < digits.length;
      boxes.push(
        <View
          key={i}
          style={[
            styles.otpBox,
            filled && styles.otpBoxFilled,
            generalError !== "" && styles.otpBoxError,
          ]}
        >
          <Text style={[styles.otpDigit, filled && styles.otpDigitFilled]}>
            {filled ? digits[i] : ""}
          </Text>
        </View>
      );
    }
    return boxes;
  };

  return (
    <AppBackground variant="hero">
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.headerSection}>
          <AppLogo size={84} wordmark="below" />
          <Text style={styles.tagline}>{t('brand.tagline')}</Text>
        </View>

        {/* Glass Card */}
        <View style={styles.card}>
          <Text style={styles.title}>
            {step === 1 ? t('auth.createAccount') : t('auth.verifyOtp')}
          </Text>
          <Text style={styles.subtitle}>
            {step === 1
              ? t('auth.createSub')
              : t('auth.otpSentTo', { email })}
          </Text>

          {/* General Error */}
          {generalError !== "" && (
            <Animated.View style={[styles.alertError, { transform: [{ translateX: shakeAnim }] }]}>
              <Feather name="alert-circle" size={16} color={Theme.danger} />
              <Text style={styles.alertText}>{generalError}</Text>
            </Animated.View>
          )}

          {/* Step 1: Registration Form */}
          {step === 1 && (
            <>
              <View style={styles.row}>
                <View style={styles.fieldContainer}>
                  <Text style={styles.label}>{t('auth.firstName')}</Text>
                  <View style={styles.inputWrapper}>
                    <Feather name="user" size={18} color={Theme.textMuted} style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder={t('auth.firstNamePh')}
                      placeholderTextColor={Theme.textMuted}
                      value={firstName}
                      onChangeText={setFirstName}
                      autoCapitalize="words"
                    />
                  </View>
                  {fieldErrors.firstName && <Text style={styles.fieldError}>{fieldErrors.firstName}</Text>}
                </View>
                <View style={styles.fieldContainer}>
                  <Text style={styles.label}>{t('auth.lastName')}</Text>
                  <View style={styles.inputWrapper}>
                    <Feather name="user" size={18} color={Theme.textMuted} style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder={t('auth.lastNamePh')}
                      placeholderTextColor={Theme.textMuted}
                      value={lastName}
                      onChangeText={setLastName}
                      autoCapitalize="words"
                    />
                  </View>
                  {fieldErrors.lastName && <Text style={styles.fieldError}>{fieldErrors.lastName}</Text>}
                </View>
              </View>

              <View style={styles.fieldContainer}>
                <Text style={styles.label}>{t('auth.username')}</Text>
                <View style={styles.inputWrapper}>
                  <Feather name="at-sign" size={18} color={Theme.textMuted} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder={t('auth.usernamePh')}
                    placeholderTextColor={Theme.textMuted}
                    value={username}
                    onChangeText={setUsername}
                    autoCapitalize="none"
                  />
                </View>
                {fieldErrors.username && <Text style={styles.fieldError}>{fieldErrors.username}</Text>}
              </View>

              <View style={styles.fieldContainer}>
                <Text style={styles.label}>{t('auth.emailReq')}</Text>
                <View style={styles.inputWrapper}>
                  <Feather name="mail" size={18} color={Theme.textMuted} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="your@email.com"
                    placeholderTextColor={Theme.textMuted}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
                {fieldErrors.email && <Text style={styles.fieldError}>{fieldErrors.email}</Text>}
              </View>

              <View style={styles.fieldContainer}>
                <Text style={styles.label}>{t('auth.phone')}</Text>
                <View style={styles.inputWrapper}>
                  <Feather name="phone" size={18} color={Theme.textMuted} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="+91 XXXXXXXXXX"
                    placeholderTextColor={Theme.textMuted}
                    value={phoneNumber}
                    onChangeText={setPhoneNumber}
                    keyboardType="phone-pad"
                  />
                </View>
                {fieldErrors.phoneNumber && <Text style={styles.fieldError}>{fieldErrors.phoneNumber}</Text>}
              </View>

              <View style={styles.fieldContainer}>
                <Text style={styles.label}>{t('auth.referral')}</Text>
                <View style={styles.inputWrapper}>
                  <Feather name="gift" size={18} color={Theme.textMuted} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder={t('auth.referralPh')}
                    placeholderTextColor={Theme.textMuted}
                    value={referralCode}
                    onChangeText={setReferralCode}
                    autoCapitalize="characters"
                  />
                </View>
                {fieldErrors.referralCode && <Text style={styles.fieldError}>{fieldErrors.referralCode}</Text>}
              </View>

              <PasswordField
                label={t('auth.passwordReq')}
                mode="create"
                placeholder={t('auth.createPw')}
                value={password}
                onChangeText={setPassword}
                compareTo={passwordConfirm || undefined}
                error={fieldErrors.password}
                textContentType="newPassword"
                autoComplete="password-new"
              />
              <PasswordField
                label={t('auth.confirmPw')}
                mode="confirm"
                placeholder={t('auth.reenterPw')}
                value={passwordConfirm}
                onChangeText={setPasswordConfirm}
                compareTo={password}
                error={fieldErrors.passwordConfirm}
                textContentType="newPassword"
              />

              {/* Send OTP Button */}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleSendOtp}
                disabled={loading}
                style={styles.primaryBtnWrapper}
              >
                <LinearGradient
                  colors={[Theme.accentGreen, Theme.accentGreenGlow]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.primaryBtn}
                >
                  {loading ? (
                    <ActivityIndicator color={Theme.bgPrimary} />
                  ) : (
                    <Text style={styles.primaryBtnText}>{t('auth.sendOtp')}</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>
              {/* Divider */}
              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>OR</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* Google Sign-In */}
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={loading}
                onPress={handleGoogleLogin}
                style={styles.googleBtn}
              >
                <MaterialCommunityIcons name="google" size={20} color={Theme.textPrimary} />
                <Text style={styles.googleBtnText}>{t('auth.google')}</Text>
              </TouchableOpacity>
              <LegalConsent />
            </>
          )}

          {/* Step 2: OTP Verification */}
          {step === 2 && (
            <>
              <TouchableOpacity
                activeOpacity={1}
                onPress={() => otpInputRef.current?.focus()}
              >
                <View style={styles.otpContainer}>
                  {renderOtpBoxes()}

                  <TextInput
                    ref={otpInputRef}
                    style={styles.hiddenOtpInput}
                    value={otp}
                    onChangeText={(text) => {
                      const numbersOnly = text.replace(/[^0-9]/g, "");
                      setOtp(numbersOnly);
                    }}
                    maxLength={6}
                    keyboardType="number-pad"
                    autoFocus={true}
                    caretHidden={true}
                  />
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleVerifyOtp}
                disabled={loading}
                style={styles.primaryBtnWrapper}
              >
                <LinearGradient
                  colors={[Theme.accentGreen, Theme.accentGreenGlow]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.primaryBtn}
                >
                  {loading ? (
                    <ActivityIndicator color={Theme.bgPrimary} />
                  ) : (
                    <Text style={styles.primaryBtnText}>{t('auth.verifyCreate')}</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => setStep(1)} style={styles.backButton}>
                <Feather name="arrow-left" size={16} color={Theme.textSecondary} />
                <Text style={styles.backText}>{t('auth.backEdit')}</Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity onPress={() => goBack('/auth/login')} style={styles.footer}>
            <Text style={styles.footerText}>
              {t('auth.haveAccount')}{" "}
              <Text style={styles.linkText}>{t('auth.loginHere')}</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
    </AppBackground>
  );
}

// -----------------------------
// STYLES
// -----------------------------
const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: "transparent",
    justifyContent: "center",
    padding: 20,
    paddingTop: Platform.OS === "ios" ? 100 : 80,
  },
  headerSection: {
    alignItems: "center",
    marginBottom: 32,
  },
  logoBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(45,206,137,0.1)",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 50,
    borderWidth: 1,
    borderColor: "rgba(45,206,137,0.2)",
  },
  logoText: {
    fontSize: 16,
    fontWeight: "700",
    color: Theme.accentGreen,
    marginLeft: 6,
  },
  tagline: {
    marginTop: 8,
    fontSize: 14,
    color: 'rgba(255,255,255,0.85)',
    letterSpacing: 1,
  },
  card: {
    width: "100%",
    maxWidth: 500,
    alignSelf: "center",
    backgroundColor: Theme.bgCard,
    borderRadius: 24,
    padding: 28,
    borderWidth: 1,
    borderColor: Theme.cardBorder,
    shadowColor: "#32325D",
    shadowOffset: { width: 0, height: 15 },
    shadowOpacity: 0.22,
    shadowRadius: 30,
    elevation: 14,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: Theme.textPrimary,
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: Theme.textSecondary,
    textAlign: "center",
    marginBottom: 28,
    lineHeight: 22,
  },
  alertError: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Theme.errorBg,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(255,92,92,0.2)",
  },
  alertText: {
    color: Theme.danger,
    fontWeight: "500",
    marginLeft: 8,
    flex: 1,
  },
  row: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  fieldContainer: {
    flex: 1,
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: Theme.textSecondary,
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Theme.inputBg,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Theme.inputBorder,
    paddingHorizontal: 14,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: Theme.textPrimary,
    fontSize: 15,
    paddingVertical: 14,
  },
  fieldError: {
    color: Theme.danger,
    fontSize: 12,
    marginTop: 6,
  },
  primaryBtnWrapper: {
    marginTop: 24,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: Theme.accentGreen,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
  },
  primaryBtn: {
    paddingVertical: 17,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: {
    color: Theme.bgPrimary,
    fontWeight: "700",
    fontSize: 16,
    letterSpacing: 0.3,
  },
  otpContainer: {
    flexDirection: "row",
    justifyContent: "center",
    marginBottom: 24,
    position: "relative",
  },
  otpBox: {
    width: 44,
    height: 56,
    borderRadius: 14,
    backgroundColor: Theme.inputBg,
    borderWidth: 1.5,
    borderColor: Theme.inputBorder,
    marginHorizontal: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  otpBoxFilled: {
    borderColor: Theme.accentGreen,
    backgroundColor: "rgba(45,206,137,0.08)",
  },
  otpBoxError: {
    borderColor: Theme.danger,
  },
  otpDigit: {
    fontSize: 22,
    fontWeight: "700",
    color: Theme.textMuted,
  },
  otpDigitFilled: {
    color: Theme.textPrimary,
  },
  hiddenOtpInput: {
    position: "absolute",
    width: "100%",
    height: "100%",
    opacity: 0.01,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
  },
  backText: {
    color: Theme.textSecondary,
    fontSize: 14,
    marginLeft: 6,
    fontWeight: "500",
  },
  footer: {
    marginTop: 28,
    alignSelf: "center",
  },
  footerText: {
    color: Theme.textMuted,
    fontSize: 14,
  },
  linkText: {
    color: Theme.accentGreen,
    fontWeight: "600",
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Theme.divider,
  },
  dividerText: {
    marginHorizontal: 16,
    color: Theme.textMuted,
    fontSize: 13,
    fontWeight: "500",
  },
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderWidth: 1.5,
    borderColor: Theme.inputBorder,
    borderRadius: 20,
    paddingVertical: 16,
    backgroundColor: Theme.inputBg,
  },
  googleBtnText: {
    color: Theme.textPrimary,
    fontWeight: "700",
    fontSize: 15,
  },
});