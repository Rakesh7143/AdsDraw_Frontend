// Admin password tools: share a one-time reset link, or set / generate a new password.
import { Feather, Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';

import Sheet, { AdminApi } from './Sheet';
import { A, AdminCard, Btn, CardHeader, Segmented } from './ui';

type Mode = 'link' | 'password';

export default function ResetPasswordSheet({ visible, onClose, user, api }: {
  visible: boolean;
  onClose: () => void;
  user: any;
  api: AdminApi;
}) {
  const [mode, setMode] = useState<Mode>('link');
  const [link, setLink] = useState<{ link: string; hours: number } | null>(null);
  const [busy, setBusy] = useState<'' | 'link' | 'email' | 'pw'>('');
  const [custom, setCustom] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    if (!visible) {
      setMode('link');
      setLink(null);
      setCustom('');
      setResult(null);
      setPwError('');
    }
  }, [visible]);

  if (!user) return null;
  const who = user.first_name || user.username;

  const makeLink = async (email = false) => {
    setBusy(email ? 'email' : 'link');
    try {
      const r = await api(`/api/admin/users/${user.id}/reset-link/`, { method: 'POST', body: JSON.stringify({ send_email: email }) });
      if (r.ok) {
        setLink({ link: r.data.link, hours: r.data.expires_in_hours });
        if (email) Alert.alert('Email sent', `Reset link emailed to ${r.data.email}.`);
      } else Alert.alert('Could not create link', r.data?.error || 'Please try again.');
    } finally {
      setBusy('');
    }
  };

  const shareLink = () =>
    link &&
    Share.share({
      message: `Hi ${who}, reset your Roz Pick password using this secure link (valid for ${link.hours} hours):\n\n${link.link}`,
    }).catch(() => {});

  const setPassword = async (generate: boolean) => {
    setPwError('');
    if (!generate && custom.trim().length < 8) return setPwError('Use at least 8 characters.');
    setBusy('pw');
    try {
      const r = await api(`/api/admin/users/${user.id}/set-password/`, {
        method: 'POST',
        body: JSON.stringify(generate ? {} : { password: custom.trim() }),
      });
      if (r.ok) setResult(generate ? r.data.temporary_password : custom.trim());
      else setPwError(r.data?.errors?.password?.[0] || r.data?.error || 'Could not update password.');
    } finally {
      setBusy('');
    }
  };

  const shareCredentials = () =>
    result &&
    Share.share({
      message: `Your Roz Pick login\nUsername: ${user.username}\nPassword: ${result}\n\nPlease change it after logging in.`,
    }).catch(() => {});

  return (
    <Sheet visible={visible} onClose={onClose} title="Reset password" subtitle={`${who} · @${user.username}`} tall={false}>
      <Segmented<Mode>
        value={mode}
        onChange={(m) => { setMode(m); setResult(null); setPwError(''); }}
        options={[{ key: 'link', label: 'Reset link' }, { key: 'password', label: 'Set password' }]}
      />
      <View style={{ height: 14 }} />

      {mode === 'link' ? (
        <AdminCard>
          <CardHeader icon="link-outline" tone="primary" title="One-time reset link" subtitle="The user opens it and chooses their own password" />
          {link ? (
            <>
              <Pressable
                style={styles.linkBox}
                onPress={async () => {
                  await Clipboard.setStringAsync(link.link);
                  Alert.alert('Copied', 'Reset link copied to clipboard.');
                }}
              >
                <Ionicons name="link" size={16} color={A.indigo} />
                <Text style={styles.linkText} numberOfLines={2}>{link.link}</Text>
                <Feather name="copy" size={16} color={A.indigo} />
              </Pressable>
              <Text style={styles.note}>Valid for {link.hours} hours · works once · signs the user out everywhere after reset</Text>
              <View style={styles.row}>
                <Btn title="Share" icon="share-social-outline" onPress={shareLink} style={{ flex: 1 }} />
                <Btn
                  title="Email"
                  icon="mail-outline"
                  variant="soft"
                  tone="info"
                  onPress={() => (user.email ? makeLink(true) : Alert.alert('No email', 'This user has no email address.'))}
                  loading={busy === 'email'}
                  style={{ flex: 1 }}
                />
              </View>
            </>
          ) : (
            <>
              <Text style={styles.body}>Create a secure link you can share on WhatsApp, SMS or email.</Text>
              <Btn title="Generate reset link" icon="flash-outline" onPress={() => makeLink(false)} loading={busy === 'link'} style={{ marginTop: 12 }} />
              {user.email ? (
                <Btn title={`Email link to ${user.email}`} variant="soft" tone="info" icon="mail-outline" onPress={() => makeLink(true)} loading={busy === 'email'} style={{ marginTop: 10 }} />
              ) : null}
            </>
          )}
        </AdminCard>
      ) : result ? (
        <AdminCard>
          <View style={styles.success}>
            <View style={styles.successIcon}><Ionicons name="checkmark" size={30} color={A.green} /></View>
            <Text style={styles.successTitle}>Password updated</Text>
            <Text style={styles.body}>The user was signed out on all devices.</Text>
          </View>
          <View style={styles.credBox}>
            <Text style={styles.credLabel}>USERNAME</Text>
            <Text style={styles.credValue} selectable>{user.username}</Text>
            <Text style={[styles.credLabel, { marginTop: 10 }]}>NEW PASSWORD</Text>
            <Text style={[styles.credValue, styles.mono]} selectable>{result}</Text>
          </View>
          <View style={styles.row}>
            <Btn
              title="Copy"
              icon="copy-outline"
              variant="soft"
              onPress={async () => {
                await Clipboard.setStringAsync(result);
                Alert.alert('Copied', 'Password copied.');
              }}
              style={{ flex: 1 }}
            />
            <Btn title="Share login" icon="share-social-outline" onPress={shareCredentials} style={{ flex: 1 }} />
          </View>
        </AdminCard>
      ) : (
        <AdminCard>
          <CardHeader icon="key-outline" tone="warning" title="Set a new password" subtitle="Share it with the user privately" />
          <Btn title="Generate secure password" icon="sparkles-outline" tone="warning" onPress={() => setPassword(true)} loading={busy === 'pw' && !custom} />
          <View style={styles.or}><View style={styles.orLine} /><Text style={styles.orText}>or type one</Text><View style={styles.orLine} /></View>
          <View style={[styles.input, !!pwError && { borderColor: A.red }]}>
            <Feather name="lock" size={16} color={A.muted} />
            <TextInput
              value={custom}
              onChangeText={(t) => { setCustom(t); setPwError(''); }}
              placeholder="New password (min 8 characters)"
              placeholderTextColor="#ADB5BD"
              secureTextEntry={!showPw}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.inputText}
            />
            <Pressable onPress={() => setShowPw((v) => !v)} hitSlop={8}>
              <Feather name={showPw ? 'eye-off' : 'eye'} size={17} color={A.muted} />
            </Pressable>
          </View>
          {pwError ? <Text style={styles.err}>{pwError}</Text> : null}
          <Btn title="Save password" icon="save-outline" variant="outline" onPress={() => setPassword(false)} loading={busy === 'pw' && !!custom} disabled={!custom} style={{ marginTop: 12 }} />
        </AdminCard>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { color: A.text, fontSize: 13.5, lineHeight: 19 },
  note: { color: A.muted, fontSize: 12, marginTop: 8 },
  row: { flexDirection: 'row', gap: 10, marginTop: 14 },
  linkBox: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, backgroundColor: 'rgba(94,114,228,0.07)', borderWidth: 1, borderColor: 'rgba(94,114,228,0.25)' },
  linkText: { flex: 1, color: A.indigo, fontSize: 12.5, fontWeight: '600' },
  success: { alignItems: 'center', marginBottom: 14 },
  successIcon: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(45,206,137,0.14)' },
  successTitle: { color: A.title, fontSize: 18, fontWeight: '900', marginTop: 10 },
  credBox: { padding: 14, borderRadius: 14, backgroundColor: A.soft, borderWidth: 1, borderStyle: 'dashed', borderColor: '#CED4DA' },
  credLabel: { color: A.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  credValue: { color: A.title, fontSize: 18, fontWeight: '800', marginTop: 2 },
  mono: { fontFamily: 'monospace', letterSpacing: 1.5 },
  or: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 14 },
  orLine: { flex: 1, height: 1, backgroundColor: A.border },
  orText: { color: A.muted, fontSize: 12, fontWeight: '700' },
  input: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: A.border, backgroundColor: A.soft },
  inputText: { flex: 1, paddingVertical: 12, color: A.title, fontSize: 15 },
  err: { color: A.red, fontSize: 12.5, marginTop: 6, fontWeight: '600' },
});
