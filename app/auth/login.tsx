// app/auth/login.tsx
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
  Switch,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Colors from "../../constants/colors"; // adjust path if needed

const BASE_URL = "http://10.176.157.57:8000";

export default function LoginScreen() {
  // Form state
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
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        // Store tokens
        await AsyncStorage.setItem("accessToken", data.access);
        await AsyncStorage.setItem("refreshToken", data.refresh);

        // Optionally store user info
        if (data.user) {
          await AsyncStorage.setItem("user", JSON.stringify(data.user));
        }

        // Navigate to dashboard
        router.replace("/dashboard");
      } else {
        if (data.errors) {
          const errors: Record<string, string> = {};
          for (const [field, messages] of Object.entries(data.errors)) {
            // Map backend fields to form field names
            const fieldName =
              field === "non_field_errors" ? "loginInput" : field;
            errors[fieldName] = Array.isArray(messages) ? messages[0] : String(messages);
          }
          setFieldErrors(errors);
        } else {
          setGeneralError(data.message || "Login failed. Please check your credentials.");
        }
      }
    } catch (error) {
      setGeneralError("Network error. Please try again.");
      console.error("Login error:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.subtitle}>
              Login with your username or email
            </Text>
          </View>

          {/* General error */}
          {generalError !== "" && (
            <View style={styles.alertError}>
              <Text style={styles.alertText}>{generalError}</Text>
            </View>
          )}

          {/* Login input (username or email) */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>Username or Email *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter username or email"
              value={loginInput}
              onChangeText={setLoginInput}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
            />
            {fieldErrors.loginInput && (
              <Text style={styles.fieldError}>{fieldErrors.loginInput}</Text>
            )}
          </View>

          {/* Password */}
          <View style={styles.fieldContainer}>
            <Text style={styles.label}>Password *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
            {fieldErrors.password && (
              <Text style={styles.fieldError}>{fieldErrors.password}</Text>
            )}
          </View>

          {/* Remember Me */}
          <View style={styles.rememberRow}>
            <Switch
              value={rememberMe}
              onValueChange={setRememberMe}
              trackColor={{ false: "#E2E8F0", true: Colors.primary }}
              thumbColor={rememberMe ? "#fff" : "#f4f3f4"}
            />
            <Text style={styles.rememberText}>Remember me</Text>
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleLogin}
            disabled={loading}
            style={styles.submitBtnContainer}
          >
            <LinearGradient
              colors={[Colors.primary, "#8B5CF6"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.submitBtn}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitText}>Login</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          {/* Footer */}
          <TouchableOpacity onPress={() => router.push("/auth/register")}>
            <Text style={styles.footer}>
              Don't have an account?{" "}
              <Text style={styles.link}>Register here</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
    padding: 20,
    paddingTop: Platform.OS === "ios" ? 100 : 80,
  },
  card: {
    width: "100%",
    maxWidth: 500,
    alignSelf: "center",
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 24,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.12,
    shadowRadius: 60,
    elevation: 12,
  },
  header: {
    marginBottom: 24,
    alignItems: "center",
  },
  title: {
    fontSize: 28,
    fontWeight: "900",
    color: Colors.textDark || "#1E293B",
  },
  subtitle: {
    fontSize: 15,
    color: Colors.textSecondary || "#64748B",
    marginTop: 6,
  },
  alertError: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  alertText: {
    color: "#991B1B",
    fontWeight: "500",
  },
  fieldContainer: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.textDark || "#1E293B",
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: "#1E293B",
  },
  fieldError: {
    color: "#EF4444",
    fontSize: 12,
    marginTop: 4,
  },
  rememberRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },
  rememberText: {
    marginLeft: 8,
    fontSize: 14,
    color: Colors.textDark || "#1E293B",
    fontWeight: "500",
  },
  submitBtnContainer: {
    borderRadius: 50,
    overflow: "hidden",
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  submitBtn: {
    paddingVertical: 16,
    borderRadius: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  submitText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
    letterSpacing: 0.5,
  },
  footer: {
    marginTop: 24,
    textAlign: "center",
    fontSize: 15,
    color: Colors.textSecondary || "#64748B",
  },
  link: {
    color: Colors.primary,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
});