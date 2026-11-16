import { Feather, Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';

import { Brand, Card } from '@/constants/brand';

/** Mirrors the Django AUTH_PASSWORD_VALIDATORS on the backend. */
export function passwordRules(pw: string, confirm?: string) {
  const rules = [
    { label: 'At least 8 characters', ok: pw.length >= 8 },
    { label: 'Not only numbers', ok: pw.length > 0 && !/^\d+$/.test(pw) },
    { label: 'Not a common password (e.g. password123)', ok: pw.length >= 8 && !COMMON.has(pw.toLowerCase()) },
  ];
  if (confirm !== undefined) rules.push({ label: 'Both passwords match', ok: pw.length > 0 && pw === confirm });
  return rules;
}

const COMMON = new Set(['password', 'password1', 'password123', '12345678', '123456789', 'qwerty123', 'iloveyou', 'admin123', 'welcome1', 'abc12345']);

type Mode = 'login' | 'create' | 'confirm';

type Props = Omit<TextInputProps, 'secureTextEntry'> & {
  label: string;
  value: string;
  /** login: tips only · create: live rule checklist · confirm: match check */
  mode?: Mode;
  /** For mode="create"/"confirm": the other password to compare against. */
  compareTo?: string;
  error?: string;
};

export default function PasswordField({ label, value, mode = 'create', compareTo, error, style, ...input }: Props) {
  const [visible, setVisible] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: infoOpen ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [infoOpen, anim]);

  const rules =
    mode === 'create' ? passwordRules(value, compareTo) :
    mode === 'confirm' ? [{ label: 'Both passwords match', ok: value.length > 0 && value === compareTo }] :
    [];
  const passed = rules.filter((r) => r.ok).length;
  const strength = mode === 'create' ? passed / Math.max(rules.length, 1) : 0;
  const strengthColor = strength >= 1 ? Brand.primary : strength >= 0.6 ? Brand.gold : Brand.danger;

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        <Pressable
          onPress={() => setInfoOpen((o) => !o)}
          hitSlop={10}
          style={[styles.infoBtn, infoOpen && styles.infoBtnActive]}
          accessibilityRole="button"
          accessibilityLabel={`${label} help`}
        >
          <Ionicons name="information" size={13} color={infoOpen ? '#FFFFFF' : Brand.indigo} />
        </Pressable>
      </View>

      <View style={[styles.inputWrap, focused && styles.focused, !!error && styles.errorBorder]}>
        <Feather name="lock" size={17} color={focused ? Brand.indigo : Card.muted} />
        <TextInput
          {...input}
          value={value}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          placeholderTextColor="#ADB5BD"
          style={[styles.input, style]}
          onFocus={(e) => {
            setFocused(true);
            if (mode !== 'login' && !value) setInfoOpen(true);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            input.onBlur?.(e);
          }}
        />
        <Pressable onPress={() => setVisible((v) => !v)} hitSlop={10} accessibilityLabel={visible ? 'Hide password' : 'Show password'}>
          <Feather name={visible ? 'eye-off' : 'eye'} size={18} color={Card.muted} />
        </Pressable>
      </View>

      {mode === 'create' && value.length > 0 && (
        <View style={styles.meterRow}>
          {rules.map((_, i) => (
            <View key={i} style={[styles.meterBar, { backgroundColor: i < passed ? strengthColor : Card.border }]} />
          ))}
        </View>
      )}

      {infoOpen && (
        <Animated.View
          style={[
            styles.infoCard,
            { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }] },
          ]}
        >
          {mode === 'login' ? (
            <>
              <Tip text="Passwords are case-sensitive." />
              <Tip text="Use the password you created when signing up." />
              <Tip text='Forgot it? Tap "Forgot Password?" to reset by email OTP.' />
            </>
          ) : (
            <>
              <Text style={styles.infoTitle}>{mode === 'confirm' ? 'Re-enter your password' : 'Your password must have'}</Text>
              {rules.map((r) => (
                <View key={r.label} style={styles.ruleRow}>
                  <Ionicons
                    name={r.ok ? 'checkmark-circle' : 'ellipse-outline'}
                    size={16}
                    color={r.ok ? Brand.primary : '#CAD1D7'}
                  />
                  <Text style={[styles.ruleText, r.ok && { color: Card.title }]}>{r.label}</Text>
                </View>
              ))}
              {mode === 'create' && <Text style={styles.infoFoot}>Also avoid your name, username or email.</Text>}
            </>
          )}
        </Animated.View>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

function Tip({ text }: { text: string }) {
  return (
    <View style={styles.ruleRow}>
      <Ionicons name="sparkles-outline" size={14} color={Brand.indigo} />
      <Text style={styles.ruleText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 18 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  label: { fontSize: 13, fontWeight: '600', color: Card.text },
  infoBtn: {
    width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.2, borderColor: Brand.indigo, backgroundColor: 'rgba(94,114,228,0.1)',
  },
  infoBtnActive: { backgroundColor: Brand.indigo },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14,
    backgroundColor: Card.bgSoft, borderWidth: 1, borderColor: Card.border, borderRadius: 12,
  },
  focused: { borderColor: Brand.indigo, backgroundColor: '#FFFFFF' },
  errorBorder: { borderColor: Brand.danger },
  input: { flex: 1, color: Card.title, fontSize: 15, paddingVertical: 14 },
  meterRow: { flexDirection: 'row', gap: 6, marginTop: 10 },
  meterBar: { flex: 1, height: 4, borderRadius: 2 },
  infoCard: {
    marginTop: 10, padding: 14, borderRadius: 16, gap: 8,
    backgroundColor: 'rgba(94,114,228,0.06)', borderWidth: 1, borderColor: 'rgba(94,114,228,0.25)',
  },
  infoTitle: { color: Card.title, fontSize: 13, fontWeight: '700', marginBottom: 2 },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ruleText: { color: Card.text, fontSize: 13, flex: 1 },
  infoFoot: { color: Card.muted, fontSize: 12, marginTop: 2 },
  error: { color: Brand.danger, fontSize: 12, marginTop: 6 },
});
