// Create or edit a user (admin).
import { Feather, Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useState } from 'react';
import { Alert, Share, StyleSheet, Switch, Text, TextInput, TextInputProps, View } from 'react-native';

import Sheet, { AdminApi } from './Sheet';
import { A, AdminCard, Btn } from './ui';

type Form = { first_name: string; last_name: string; username: string; email: string; phone_number: string; password: string };
const EMPTY: Form = { first_name: '', last_name: '', username: '', email: '', phone_number: '', password: '' };

export default function UserFormSheet({ visible, onClose, api, user, onSaved }: {
  visible: boolean;
  onClose: () => void;
  api: AdminApi;
  /** pass a user to edit; omit to create */
  user?: any;
  onSaved: (user: any) => void;
}) {
  const editing = !!user;
  const [form, setForm] = useState<Form>(EMPTY);
  const [autoPassword, setAutoPassword] = useState(true);
  const [isStaff, setIsStaff] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<{ username: string; password: string } | null>(null);

  useEffect(() => {
    if (!visible) return;
    setErrors({});
    setCreated(null);
    setAutoPassword(true);
    setIsStaff(!!user?.is_staff);
    setForm(user ? {
      first_name: user.first_name || '', last_name: user.last_name || '', username: user.username || '',
      email: user.email || '', phone_number: user.phone_number || '', password: '',
    } : EMPTY);
  }, [visible, user]);

  const set = (k: keyof Form) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const validate = () => {
    const e: typeof errors = {};
    if (form.username.trim().length < 3) e.username = 'At least 3 characters.';
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = 'Enter a valid email.';
    if (form.phone_number && !/^\+?\d{10,13}$/.test(form.phone_number.trim())) e.phone_number = 'Enter a valid mobile number.';
    if (!editing && !autoPassword && form.password.length < 8) e.password = 'At least 8 characters.';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const save = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const body: any = {
        first_name: form.first_name.trim(), last_name: form.last_name.trim(), username: form.username.trim(),
        email: form.email.trim(), phone_number: form.phone_number.trim(), is_staff: isStaff,
      };
      if (!editing && !autoPassword) body.password = form.password;
      const r = editing
        ? await api(`/api/admin/users/${user.id}/`, { method: 'PATCH', body: JSON.stringify(body) })
        : await api('/api/admin/users/create/', { method: 'POST', body: JSON.stringify(body) });

      if (!r.ok) {
        const fe: any = {};
        Object.entries(r.data?.errors || {}).forEach(([k, v]: any) => (fe[k] = Array.isArray(v) ? v[0] : String(v)));
        setErrors(fe);
        if (!Object.keys(fe).length) Alert.alert('Not saved', r.data?.error || 'Please try again.');
        return;
      }
      onSaved(r.data.user);
      if (editing) {
        onClose();
      } else {
        setCreated({ username: r.data.user.username, password: r.data.temporary_password || form.password });
      }
    } finally {
      setSaving(false);
    }
  };

  if (created) {
    return (
      <Sheet visible={visible} onClose={onClose} title="User created" subtitle="Share these login details with the user" tall={false}>
        <AdminCard>
          <View style={styles.successIcon}><Ionicons name="person-add" size={26} color={A.green} /></View>
          <View style={styles.credBox}>
            <Text style={styles.credLabel}>USERNAME</Text>
            <Text style={styles.credValue} selectable>{created.username}</Text>
            <Text style={[styles.credLabel, { marginTop: 10 }]}>PASSWORD</Text>
            <Text style={[styles.credValue, { fontFamily: 'monospace', letterSpacing: 1.5 }]} selectable>{created.password}</Text>
          </View>
          <View style={styles.row}>
            <Btn
              title="Copy"
              icon="copy-outline"
              variant="soft"
              onPress={async () => {
                await Clipboard.setStringAsync(`Username: ${created.username}\nPassword: ${created.password}`);
                Alert.alert('Copied', 'Login details copied.');
              }}
              style={{ flex: 1 }}
            />
            <Btn
              title="Share"
              icon="share-social-outline"
              onPress={() =>
                Share.share({ message: `Welcome to Roz Pick!\nUsername: ${created.username}\nPassword: ${created.password}\n\nPlease change your password after logging in.` }).catch(() => {})
              }
              style={{ flex: 1 }}
            />
          </View>
          <Btn title="Done" variant="outline" tone="default" onPress={onClose} style={{ marginTop: 10 }} />
        </AdminCard>
      </Sheet>
    );
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={editing ? 'Edit user' : 'Add new user'}
      subtitle={editing ? `@${user.username}` : 'Creates the account with a wallet, ready to log in'}
      footer={<Btn title={editing ? 'Save changes' : 'Create user'} icon={editing ? 'save-outline' : 'person-add-outline'} tone="success" onPress={save} loading={saving} />}
    >
      <Text style={styles.group}>PROFILE</Text>
      <AdminCard>
        <View style={styles.row2}>
          <Field label="First name" icon="person-outline" value={form.first_name} onChangeText={set('first_name')} autoCapitalize="words" style={{ flex: 1 }} />
          <Field label="Last name" value={form.last_name} onChangeText={set('last_name')} autoCapitalize="words" style={{ flex: 1 }} />
        </View>
        <Field label="Username *" icon="at-outline" value={form.username} onChangeText={set('username')} error={errors.username} autoCapitalize="none" autoCorrect={false} />
        <Field label="Email" icon="mail-outline" value={form.email} onChangeText={set('email')} error={errors.email} keyboardType="email-address" autoCapitalize="none" />
        <Field label="Mobile" icon="call-outline" value={form.phone_number} onChangeText={(t) => set('phone_number')(t.replace(/[^\d+]/g, ''))} error={errors.phone_number} keyboardType="phone-pad" />
      </AdminCard>

      {!editing && (
        <>
          <Text style={styles.group}>PASSWORD</Text>
          <AdminCard>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchTitle}>Generate automatically</Text>
                <Text style={styles.switchSub}>A secure password is shown after creating</Text>
              </View>
              <Switch value={autoPassword} onValueChange={setAutoPassword} trackColor={{ true: A.indigo, false: '#DEE2E6' }} thumbColor="#FFFFFF" />
            </View>
            {!autoPassword && (
              <Field label="Password *" icon="lock-closed-outline" value={form.password} onChangeText={set('password')} error={errors.password} secureTextEntry autoCapitalize="none" />
            )}
          </AdminCard>
        </>
      )}

      <Text style={styles.group}>ROLE</Text>
      <AdminCard>
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Staff member</Text>
            <Text style={styles.switchSub}>Marks the account as team staff (cannot be deleted from the app)</Text>
          </View>
          <Switch value={isStaff} onValueChange={setIsStaff} disabled={!!user?.is_superuser} trackColor={{ true: A.orange, false: '#DEE2E6' }} thumbColor="#FFFFFF" />
        </View>
      </AdminCard>
    </Sheet>
  );
}

export function Field({ label, icon, error, style, ...input }: TextInputProps & { label: string; icon?: string; error?: string; style?: any }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={[{ marginBottom: 12 }, style]}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.input, focus && { borderColor: A.indigo, backgroundColor: '#FFFFFF' }, !!error && { borderColor: A.red }]}>
        {icon ? <Ionicons name={icon as any} size={16} color={focus ? A.indigo : A.muted} /> : null}
        <TextInput
          {...input}
          placeholderTextColor="#ADB5BD"
          style={styles.inputText}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
        />
        {input.secureTextEntry !== undefined ? <Feather name="lock" size={14} color={A.muted} /> : null}
      </View>
      {error ? <Text style={styles.err}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { color: A.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 1, marginBottom: 8, marginTop: 6 },
  row: { flexDirection: 'row', gap: 10, marginTop: 14 },
  row2: { flexDirection: 'row', gap: 10 },
  label: { color: A.text, fontSize: 12.5, fontWeight: '700', marginBottom: 6 },
  input: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: A.border, backgroundColor: A.soft },
  inputText: { flex: 1, paddingVertical: 11, color: A.title, fontSize: 15 },
  err: { color: A.red, fontSize: 12, marginTop: 5, fontWeight: '600' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchTitle: { color: A.title, fontSize: 15, fontWeight: '800' },
  switchSub: { color: A.muted, fontSize: 12.5, marginTop: 2 },
  successIcon: { alignSelf: 'center', width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(45,206,137,0.14)', marginBottom: 14 },
  credBox: { padding: 14, borderRadius: 14, backgroundColor: A.soft, borderWidth: 1, borderStyle: 'dashed', borderColor: '#CED4DA' },
  credLabel: { color: A.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  credValue: { color: A.title, fontSize: 18, fontWeight: '800', marginTop: 2 },
});
