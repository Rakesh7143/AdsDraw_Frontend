// Admin › Admins: every admin account, add a new admin (confirmed with your own password)
// and change *your own* password. Admins can't edit, block or reset other admins.
import { Feather, Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Pressable, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { passwordRules } from '@/components/ui/PasswordField';
import AuthService from '@/utils/auth';
import { resetStackTo } from '@/utils/consoleMode';
import TokenStorage from '@/utils/token';
import Sheet, { AdminApi } from './Sheet';
import { A, AdminCard, Badge, Btn, EmptyState, Initials, SectionLabel, SkeletonList } from './ui';
import { Field } from './UserFormSheet';
import { timeAgo } from './UserActivitySheet';

type Admin = {
  id: number; username: string; name: string; first_name: string; last_name: string; email: string; phone_number: string;
  profile_pic: string | null; is_active: boolean; is_me: boolean; online: boolean;
  date_joined: string; last_login: string | null; added_by: { id: number; username: string } | null;
};

const fieldErrors = (errors: any) => {
  const out: Record<string, string> = {};
  Object.entries(errors || {}).forEach(([k, v]: any) => (out[k] = Array.isArray(v) ? v[0] : String(v)));
  return out;
};

export default function AdminsSection({ api }: { api: AdminApi }) {
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const r = await api('/api/admin/admins/');
    if (r.ok) setAdmins(r.data.admins || []);
    else setError(r.data?.error || 'Could not load admins');
    setLoading(false);
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  const me = admins.find((a) => a.is_me);
  const others = admins.filter((a) => !a.is_me);

  return (
    <>
      {/* my account */}
      {loading && !admins.length ? (
        <SkeletonList rows={3} />
      ) : error && !admins.length ? (
        <AdminCard>
          <EmptyState icon="cloud-offline-outline" title="Couldn’t load admins" text={error} tone="danger" />
          <Btn title="Try again" icon="refresh" variant="soft" onPress={load} />
        </AdminCard>
      ) : (
        <>
          {me ? (
            <LinearGradient colors={['#172B4D', '#3A4FB8', '#5E72E4']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.meCard}>
              <View style={[s.circle, { width: 180, height: 180, right: -50, top: -80 }]} />
              <Text style={s.meKicker}>MY ACCOUNT</Text>
              <View style={s.meRow}>
                {me.profile_pic ? <Image source={{ uri: me.profile_pic }} style={s.meAvatar} /> : (
                  <View style={[s.meAvatar, s.meInitials]}><Text style={s.meInitialsText}>{(me.name[0] || '?').toUpperCase()}</Text></View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={s.meName} numberOfLines={1}>{me.name}</Text>
                  <Text style={s.meSub} numberOfLines={1}>@{me.username}{me.email ? ` · ${me.email}` : ''}</Text>
                  <Text style={s.meSub}>{me.added_by ? `Added by @${me.added_by.username}` : 'Original admin'}</Text>
                </View>
              </View>
              <Pressable onPress={() => setPwOpen(true)} style={({ pressed }) => [s.meBtn, pressed && { opacity: 0.85 }]}>
                <Ionicons name="key" size={16} color="#3A4FB8" />
                <Text style={s.meBtnText}>Change my password</Text>
              </Pressable>
              <Pressable onPress={() => setDelOpen(true)} hitSlop={6} style={({ pressed }) => [s.meDelete, pressed && { opacity: 0.7 }]}>
                <Ionicons name="trash-outline" size={14} color="rgba(255,255,255,0.85)" />
                <Text style={s.meDeleteText}>Delete my admin account</Text>
              </Pressable>
            </LinearGradient>
          ) : null}

          <SectionLabel
            title={`Admins · ${admins.length}`}
            right={<Btn small title="Add admin" icon="person-add" onPress={() => setAddOpen(true)} />}
          />
          <AdminCard padded={false}>
            {admins.map((a, i) => (
              <View key={a.id} style={[s.row, i < admins.length - 1 && s.divider]}>
                <View>
                  {a.profile_pic ? <Image source={{ uri: a.profile_pic }} style={s.avatar} /> : <Initials name={a.name} size={44} tone={a.is_me ? 'primary' : 'warning'} />}
                  {a.online ? <View style={s.online} /> : null}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={s.nameRow}>
                    <Text style={s.name} numberOfLines={1}>{a.name}</Text>
                    {a.is_me ? <Badge label="You" tone="primary" /> : null}
                    {!a.is_active ? <Badge label="Disabled" tone="danger" /> : null}
                  </View>
                  <Text style={s.meta} numberOfLines={1}>
                    @{a.username} · {a.online ? 'online now' : `seen ${timeAgo(a.last_login)}`}
                  </Text>
                  <Text style={s.meta} numberOfLines={1}>
                    {a.added_by ? `Added by @${a.added_by.username}` : 'Original admin'} · since {new Date(a.date_joined).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                  </Text>
                </View>
                {a.is_me ? (
                  <Pressable onPress={() => setPwOpen(true)} hitSlop={8} style={s.iconBtn} accessibilityLabel="Change my password">
                    <Ionicons name="key-outline" size={17} color={A.indigo} />
                  </Pressable>
                ) : (
                  <Ionicons name="lock-closed" size={16} color="#CED4DA" />
                )}
              </View>
            ))}
          </AdminCard>

          {/* rules */}
          <AdminCard style={{ marginTop: 14 }}>
            <View style={s.ruleHead}>
              <Ionicons name="shield-checkmark" size={18} color={A.indigo} />
              <Text style={s.ruleTitle}>How admin accounts are protected</Text>
            </View>
            <Rule text="Only you can change your password, and you need your current password to do it." />
            <Rule text="No admin can reset, edit, block, clear or delete another admin’s account." />
            <Rule text="You can delete your own admin account with your password. The last admin can’t, so the console always has one." />
            <Rule text="Adding an admin needs your own password. The new admin should change the starting password after signing in." />
            <Rule text="A user blocked by an admin can only be unblocked by that same admin." />
            <Rule text="Admins don’t appear in Users or Activity." last />
          </AdminCard>
          {others.length === 0 ? <Text style={s.solo}>You’re the only admin right now.</Text> : null}
        </>
      )}

      <AddAdminSheet visible={addOpen} api={api} onClose={() => setAddOpen(false)} onAdded={load} />
      <MyPasswordSheet visible={pwOpen} api={api} onClose={() => setPwOpen(false)} />
      <DeleteMeSheet visible={delOpen} api={api} onClose={() => setDelOpen(false)} onlyAdmin={others.length === 0} />
    </>
  );
}

function Rule({ text, last }: { text: string; last?: boolean }) {
  return (
    <View style={[s.rule, !last && { marginBottom: 8 }]}>
      <Feather name="check" size={14} color={A.green} style={{ marginTop: 2 }} />
      <Text style={s.ruleText}>{text}</Text>
    </View>
  );
}

// ── password input with show/hide + live rules ────────────
function PasswordInput({ label, value, onChange, error, rules, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; error?: string; rules?: boolean; placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  const [focus, setFocus] = useState(false);
  const checks = rules ? passwordRules(value) : [];
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{label}</Text>
      <View style={[s.input, focus && { borderColor: A.indigo, backgroundColor: '#FFFFFF' }, !!error && { borderColor: A.red }]}>
        <Ionicons name="lock-closed-outline" size={16} color={focus ? A.indigo : A.muted} />
        <TextInput
          value={value}
          onChangeText={onChange}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder={placeholder}
          placeholderTextColor="#ADB5BD"
          style={s.inputText}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
        />
        <Pressable onPress={() => setShow((v) => !v)} hitSlop={10} accessibilityLabel={show ? 'Hide password' : 'Show password'}>
          <Feather name={show ? 'eye-off' : 'eye'} size={16} color={A.muted} />
        </Pressable>
      </View>
      {error ? <Text style={s.err}>{error}</Text> : null}
      {rules && value ? (
        <View style={s.checks}>
          {checks.map((c) => (
            <View key={c.label} style={s.check}>
              <Ionicons name={c.ok ? 'checkmark-circle' : 'ellipse-outline'} size={13} color={c.ok ? A.green : A.muted} />
              <Text style={[s.checkText, c.ok && { color: A.greenDark }]}>{c.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

// ── change my password ────────────────────────────────────
function MyPasswordSheet({ visible, api, onClose }: { visible: boolean; api: AdminApi; onClose: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [logoutOthers, setLogoutOthers] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setCurrent(''); setNext(''); setConfirm(''); setErrors({}); setLogoutOthers(true);
    }
  }, [visible]);

  const save = async () => {
    const e: Record<string, string> = {};
    if (!current) e.current_password = 'Enter your current password.';
    const failed = passwordRules(next).find((r) => !r.ok);
    if (failed) e.new_password = `${failed.label}.`;
    if (next !== confirm) e.confirm = 'Passwords do not match.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    const r = await api('/api/admin/admins/me/password/', {
      method: 'POST', body: JSON.stringify({ current_password: current, new_password: next, logout_others: logoutOthers }),
    });
    setSaving(false);
    if (!r.ok) {
      const fe = fieldErrors(r.data?.errors);
      setErrors(fe);
      if (!Object.keys(fe).length) Alert.alert('Not changed', r.data?.error || 'Please try again.');
      return;
    }
    if (r.data.access && r.data.refresh) await TokenStorage.saveTokens(r.data.access, r.data.refresh); // stay signed in here
    Alert.alert('Password changed', logoutOthers ? 'Your other devices were signed out.' : 'Your password was updated.');
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Change my password"
      subtitle="Only you can change your admin password"
      footer={<Btn title="Update password" icon="shield-checkmark-outline" tone="success" onPress={save} loading={saving} />}
    >
      <AdminCard>
        <PasswordInput label="Current password" value={current} onChange={setCurrent} error={errors.current_password} placeholder="Your current password" />
        <PasswordInput label="New password" value={next} onChange={setNext} error={errors.new_password} rules placeholder="At least 8 characters" />
        <PasswordInput label="Confirm new password" value={confirm} onChange={setConfirm} error={errors.confirm} placeholder="Repeat the new password" />
        <View style={s.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.switchTitle}>Sign out other devices</Text>
            <Text style={s.switchSub}>Recommended. This phone stays signed in.</Text>
          </View>
          <Switch value={logoutOthers} onValueChange={setLogoutOthers} trackColor={{ true: A.indigo, false: '#DEE2E6' }} thumbColor="#FFFFFF" />
        </View>
      </AdminCard>
    </Sheet>
  );
}

// ── delete my admin account ───────────────────────────────
function DeleteMeSheet({ visible, api, onClose, onlyAdmin }: { visible: boolean; api: AdminApi; onClose: () => void; onlyAdmin: boolean }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) {
      setPassword(''); setConfirm(''); setErrors({});
    }
  }, [visible]);

  const ready = !!password && confirm.trim().toUpperCase() === 'DELETE';

  const remove = async () => {
    setBusy(true);
    setErrors({});
    const r = await api('/api/admin/admins/me/delete/', { method: 'POST', body: JSON.stringify({ password, confirm }) });
    setBusy(false);
    if (!r.ok) {
      const fe = fieldErrors(r.data?.errors);
      setErrors(fe);
      if (!Object.keys(fe).length) Alert.alert('Not deleted', r.data?.error || 'Please try again.');
      return;
    }
    onClose();
    await AuthService.logout();
    Alert.alert('Admin account deleted', 'Your admin account has been deleted and you have been signed out.');
    resetStackTo('/auth/login');
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Delete my admin account"
      subtitle="This can’t be undone"
      tall={false}
      footer={<Btn title="Delete my account" icon="trash-outline" tone="danger" onPress={remove} loading={busy} disabled={!ready || onlyAdmin} />}
    >
      <View style={s.warn}>
        <Ionicons name="warning" size={16} color={A.orange} />
        <Text style={s.warnText}>
          {onlyAdmin
            ? 'You’re the only admin. Add another admin first, then you can delete your account.'
            : 'You’ll be signed out everywhere and can’t sign in again. Your name, email and photo are removed; the audit log keeps a record that you did this. Users you blocked stay blocked, and any admin can unblock them.'}
        </Text>
      </View>
      {onlyAdmin ? null : (
        <AdminCard style={{ marginTop: 14 }}>
          <PasswordInput label="Your password" value={password} onChange={setPassword} error={errors.password} placeholder="Your admin password" />
          <Field label="Type DELETE to confirm" icon="alert-circle-outline" value={confirm} onChangeText={setConfirm} error={errors.confirm} autoCapitalize="characters" autoCorrect={false} />
        </AdminCard>
      )}
    </Sheet>
  );
}

// ── add admin ─────────────────────────────────────────────
type Form = { first_name: string; last_name: string; username: string; email: string; phone_number: string; password: string; confirm_password: string };
const EMPTY: Form = { first_name: '', last_name: '', username: '', email: '', phone_number: '', password: '', confirm_password: '' };

function AddAdminSheet({ visible, api, onClose, onAdded }: { visible: boolean; api: AdminApi; onClose: () => void; onAdded: () => void }) {
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<{ username: string; password: string } | null>(null);

  useEffect(() => {
    if (visible) {
      setForm(EMPTY); setErrors({}); setCreated(null);
    }
  }, [visible]);

  const set = (k: keyof Form) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: '' }));
  };

  const save = async () => {
    const e: Record<string, string> = {};
    if (form.username.trim().length < 3) e.username = 'At least 3 characters.';
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = 'Enter a valid email.';
    if (form.phone_number && !/^\+?\d{10,13}$/.test(form.phone_number.trim())) e.phone_number = 'Enter a valid mobile number.';
    const failed = passwordRules(form.password).find((r) => !r.ok);
    if (failed) e.password = `${failed.label}.`;
    if (!form.confirm_password) e.confirm_password = 'Enter your own password to confirm.';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    const r = await api('/api/admin/admins/', {
      method: 'POST',
      body: JSON.stringify({
        first_name: form.first_name.trim(), last_name: form.last_name.trim(), username: form.username.trim(),
        email: form.email.trim(), phone_number: form.phone_number.trim(), password: form.password, confirm_password: form.confirm_password,
      }),
    });
    setSaving(false);
    if (!r.ok) {
      const fe = fieldErrors(r.data?.errors);
      setErrors(fe);
      if (!Object.keys(fe).length) Alert.alert('Not added', r.data?.error || 'Please try again.');
      return;
    }
    onAdded();
    setCreated({ username: r.data.admin.username, password: form.password });
  };

  if (created) {
    const msg = `You've been added as a Roz Pick admin.\nUsername: ${created.username}\nPassword: ${created.password}\n\nPlease change your password after signing in (Admins › Change my password).`;
    return (
      <Sheet visible={visible} onClose={onClose} title="Admin added" subtitle="Share these sign-in details privately" tall={false}>
        <AdminCard>
          <View style={s.successIcon}><Ionicons name="shield-checkmark" size={26} color={A.green} /></View>
          <View style={s.credBox}>
            <Text style={s.credLabel}>USERNAME</Text>
            <Text style={s.credValue} selectable>{created.username}</Text>
            <Text style={[s.credLabel, { marginTop: 10 }]}>STARTING PASSWORD</Text>
            <Text style={[s.credValue, { fontFamily: 'monospace', letterSpacing: 1.2 }]} selectable>{created.password}</Text>
          </View>
          <Text style={s.note}>From now on only they can change this password. You won’t be able to reset it for them.</Text>
          <View style={s.btnRow}>
            <Btn title="Copy" icon="copy-outline" variant="soft" style={{ flex: 1 }} onPress={async () => { await Clipboard.setStringAsync(msg); Alert.alert('Copied', 'Sign-in details copied.'); }} />
            <Btn title="Share" icon="share-social-outline" style={{ flex: 1 }} onPress={() => Share.share({ message: msg }).catch(() => {})} />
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
      title="Add admin"
      subtitle="Gives full access to this admin console"
      footer={<Btn title="Add admin" icon="shield-checkmark-outline" tone="success" onPress={save} loading={saving} />}
    >
      <View style={s.warn}>
        <Ionicons name="warning" size={16} color={A.orange} />
        <Text style={s.warnText}>Admins can manage users, payouts, draws and settings. Only add people you trust.</Text>
      </View>
      <Text style={s.group}>NEW ADMIN</Text>
      <AdminCard>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Field label="First name" icon="person-outline" value={form.first_name} onChangeText={set('first_name')} autoCapitalize="words" style={{ flex: 1 }} />
          <Field label="Last name" value={form.last_name} onChangeText={set('last_name')} autoCapitalize="words" style={{ flex: 1 }} />
        </View>
        <Field label="Username *" icon="at-outline" value={form.username} onChangeText={set('username')} error={errors.username} autoCapitalize="none" autoCorrect={false} />
        <Field label="Email" icon="mail-outline" value={form.email} onChangeText={set('email')} error={errors.email} keyboardType="email-address" autoCapitalize="none" />
        <Field label="Mobile" icon="call-outline" value={form.phone_number} onChangeText={(t) => set('phone_number')(t.replace(/[^\d+]/g, ''))} error={errors.phone_number} keyboardType="phone-pad" />
        <PasswordInput label="Starting password *" value={form.password} onChange={set('password')} error={errors.password} rules placeholder="They should change it after signing in" />
      </AdminCard>
      <Text style={s.group}>CONFIRM IT’S YOU</Text>
      <AdminCard>
        <PasswordInput label="Your password *" value={form.confirm_password} onChange={set('confirm_password')} error={errors.confirm_password} placeholder="Your own admin password" />
      </AdminCard>
    </Sheet>
  );
}

const s = StyleSheet.create({
  meCard: { borderRadius: 20, padding: 18, overflow: 'hidden' },
  circle: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)' },
  meKicker: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '900', letterSpacing: 1.2, marginBottom: 10 },
  meRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  meAvatar: { width: 58, height: 58, borderRadius: 29, borderWidth: 3, borderColor: 'rgba(255,255,255,0.35)' },
  meInitials: { backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  meInitialsText: { color: '#FFFFFF', fontSize: 24, fontWeight: '900' },
  meName: { color: '#FFFFFF', fontSize: 19, fontWeight: '900' },
  meSub: { color: 'rgba(255,255,255,0.78)', fontSize: 12.5, marginTop: 1 },
  meBtn: { marginTop: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 12, backgroundColor: '#FFFFFF' },
  meBtnText: { color: '#3A4FB8', fontSize: 14, fontWeight: '900' },
  meDelete: { marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 4 },
  meDeleteText: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, fontWeight: '700', textDecorationLine: 'underline' },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  online: { position: 'absolute', right: 0, bottom: 0, width: 13, height: 13, borderRadius: 7, backgroundColor: A.green, borderWidth: 2, borderColor: '#FFFFFF' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: A.title, fontSize: 15, fontWeight: '800', flexShrink: 1 },
  meta: { color: A.muted, fontSize: 12, marginTop: 1 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(94,114,228,0.1)' },

  ruleHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  ruleTitle: { color: A.title, fontSize: 15, fontWeight: '800' },
  rule: { flexDirection: 'row', gap: 8 },
  ruleText: { flex: 1, color: A.text, fontSize: 13, lineHeight: 18 },
  solo: { color: A.muted, fontSize: 12.5, textAlign: 'center', marginTop: 12 },

  group: { color: A.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 1, marginBottom: 8, marginTop: 14 },
  label: { color: A.text, fontSize: 12.5, fontWeight: '700', marginBottom: 6 },
  input: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: A.border, backgroundColor: A.soft },
  inputText: { flex: 1, paddingVertical: 11, color: A.title, fontSize: 15 },
  err: { color: A.red, fontSize: 12, marginTop: 5, fontWeight: '600' },
  checks: { marginTop: 7, gap: 3 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  checkText: { color: A.muted, fontSize: 11.5, fontWeight: '600' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  switchTitle: { color: A.title, fontSize: 14.5, fontWeight: '800' },
  switchSub: { color: A.muted, fontSize: 12, marginTop: 2 },
  warn: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: 12, backgroundColor: 'rgba(251,99,64,0.1)' },
  warnText: { flex: 1, color: '#B5441F', fontSize: 12.5, fontWeight: '600', lineHeight: 17 },

  successIcon: { alignSelf: 'center', width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(45,206,137,0.14)', marginBottom: 14 },
  credBox: { padding: 14, borderRadius: 14, backgroundColor: A.soft, borderWidth: 1, borderStyle: 'dashed', borderColor: '#CED4DA' },
  credLabel: { color: A.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  credValue: { color: A.title, fontSize: 18, fontWeight: '800', marginTop: 2 },
  note: { color: A.muted, fontSize: 12, marginTop: 10, lineHeight: 17 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
});
