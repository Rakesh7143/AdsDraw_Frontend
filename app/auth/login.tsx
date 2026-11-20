// app/auth/login.tsx
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import TokenStorage from "../../utils/token";
import { signInWithGoogle } from "../../utils/useGoogleAuth";
import { loginWithGoogle } from "../../utils/googleAuth";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { BASE_URL } from '@/constants/config';
import { deviceHeaders } from '@/utils/device';
import AppBackground from '@/components/ui/AppBackground';
import LegalConsent from '@/components/legal/LegalConsent';
import AppLogo from '@/components/ui/AppLogo';
import { translate as tr, useT } from '@/i18n';
import PasswordField from '@/components/ui/PasswordField';
import { Brand } from '@/constants/brand';
import { useAppVersion } from '@/utils/appConfig';

// 🎨 PREMIUM DARK THEME (same as other screens)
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

export default function LoginScreen() {
  const { t } = useT();
  // Form state
  const version = useAppVersion(); // admin-set display version, else the installed one
  const [loginInput, setLoginInput] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  // UI state
  const [loading, setLoading] = useState(false);
  const [generalError, setGeneralError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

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
    const result = await loginWithGoogle(googleResult.idToken);
    if (result.success) {
      router.replace(result.isAdmin ? "/admin" : "/dashboard");
    } else {
      setGeneralError(result.error || tr('auth.googleFail'));
    }
    setLoading(false);
  };
  const handleLogin = async () => {
    clearErrors();
    setLoading(true);

    const payload = {
      login_input: loginInput.trim(),
      password,
    };

    try {
      const response = await fetch(`${BASE_URL}/api/auth/login/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...deviceHeaders,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {

        await TokenStorage.saveTokens(
          data.access,
          data.refresh
        );

        if (data.user?.is_admin) {
          router.replace("/admin");
        } else {
          router.replace("/dashboard");
        }

      } else {
        if (data.errors) {
          const errors: Record<string, string> = {};
          for (const [field, messages] of Object.entries(data.errors)) {
            const fieldName =
              field === "non_field_errors" ? "loginInput" : field;
            errors[fieldName] = Array.isArray(messages)
              ? messages[0]
              : String(messages);
          }
          setFieldErrors(errors);
        } else {
          setGeneralError(
            data.message || tr('auth.loginFail')
          );
        }
      }
    } catch (error) {
      setGeneralError(tr('auth.netTry'));
    } finally {
      setLoading(false);
    }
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
        {/* Header Section */}
        <View style={styles.headerSection}>
          <AppLogo size={84} wordmark="below" />
          <Text style={styles.tagline}>{t('brand.taglineShort')}</Text>
        </View>

        {/* Glass Card */}
        <View style={styles.card}>
          <Text style={styles.title}>{t('auth.welcome')}</Text>
          <Text style={styles.subtitle}>{t('auth.loginSub')}</Text>

          {/* General error */}
          {generalError !== "" && (
            <View style={styles.alertError}>
              <Feather name="alert-circle" size={16} color={Theme.danger} />
              <Text style={styles.alertText}>{generalError}</Text>
            </View>
          )}

          {/* Login input (username or email) */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>{t('auth.userOrEmail')}</Text>
            <View style={styles.inputWrapper}>
              <Feather
                name="user"
                size={18}
                color={Theme.textMuted}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder={t('auth.userOrEmailPh')}
                placeholderTextColor={Theme.textMuted}
                value={loginInput}
                onChangeText={setLoginInput}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
              />
            </View>
            {fieldErrors.loginInput && (
              <Text style={styles.fieldError}>{fieldErrors.loginInput}</Text>
            )}
          </View>

          {/* Password */}
          <PasswordField
            label={t('auth.password')}
            mode="login"
            placeholder={t('auth.passwordPh')}
            value={password}
            onChangeText={setPassword}
            error={fieldErrors.password}
            textContentType="password"
            autoComplete="password"
          />

          {/* Remember Me + Forgot Password */}
          <View style={styles.rememberRow}>
            <View style={styles.rememberMeGroup}>
              <Switch
                value={rememberMe}
                onValueChange={setRememberMe}
                trackColor={{
                  false: "rgba(255,255,255,0.2)",
                  true: Theme.accentGreen,
                }}
                thumbColor={rememberMe ? Theme.bgPrimary : "#f4f3f4"}
              />
              <Text style={styles.rememberText}>{t('auth.remember')}</Text>
            </View>
            <TouchableOpacity
              onPress={() => router.push("/auth/forgot-password")}
            >
              <Text style={styles.forgotPassword}>{t('auth.forgot')}</Text>
            </TouchableOpacity>
          </View>

          {/* Login Button */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleLogin}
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
                <Text style={styles.primaryBtnText}>{t('auth.login')}</Text>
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

          {/* Register Link */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push("/auth/register")}
            style={styles.registerBtn}
          >
            <Text style={styles.registerBtnText}>{t('auth.createFree')}</Text>
          </TouchableOpacity>
        </View>

        {/* Version */}
        <Text style={styles.versionText}>{t('common.version', { v: version })}</Text>
      </ScrollView>
    </KeyboardAvoidingView>
    </AppBackground>
  );
}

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
  fieldContainer: {
    marginBottom: 20,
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
  rememberRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 28,
    marginTop: 4,
  },
  rememberMeGroup: {
    flexDirection: "row",
    alignItems: "center",
  },
  rememberText: {
    marginLeft: 8,
    fontSize: 14,
    color: Theme.textSecondary,
    fontWeight: "500",
  },
  forgotPassword: {
    color: Theme.accentGreen,
    fontWeight: "600",
    fontSize: 14,
  },
  primaryBtnWrapper: {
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
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 24,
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
  registerBtn: {
    borderWidth: 1.5,
    borderColor: Theme.accentGreen,
    borderRadius: 20,
    paddingVertical: 16,
    alignItems: "center",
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
    marginBottom: 16,
    backgroundColor: Theme.inputBg,
  },
  googleBtnText: {
    color: Theme.textPrimary,
    fontWeight: "700",
    fontSize: 15,
  },
  registerBtnText: {
    color: Theme.accentGreen,
    fontWeight: "700",
    fontSize: 16,
  },
  versionText: {
    textAlign: "center",
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    marginTop: 24,
  },
});