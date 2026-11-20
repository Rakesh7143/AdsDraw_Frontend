// Full user profile for admins: stats, actions, contact, payout and referral tree.
import { Feather, Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ActivityFeed from './ActivityFeed';
import ClearDataSheet from './ClearDataSheet';
import ResetPasswordSheet from './ResetPasswordSheet';
import Sheet, { AdminApi, CloseChip } from './Sheet';
import { A, AdminCard, Badge, EmptyState, IconShapeView, Initials, inr } from './ui';
import UserFormSheet from './UserFormSheet';

const timeAgo = (iso?: string | null) => {
  if (!iso) return 'Never';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export default function UserDetailSheet({ visible, userId, onClose, api, onChanged }: {
  visible: boolean;
  userId: number | null;
  onClose: () => void;
  api: AdminApi;
  /** called after edit / block / delete so lists can refresh */
  onChanged: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [currentId, setCurrentId] = useState<number | null>(userId);
  const [history, setHistory] = useState<number[]>([]);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [busy, setBusy] = useState<'' | 'block' | 'delete'>('');

  useEffect(() => {
    if (visible) {
      setCurrentId(userId);
      setHistory([]);
    } else {
      setUser(null);
    }
  }, [visible, userId]);

  const load = useCallback(async () => {
    if (!currentId) return;
    setLoading(true);
    try {
      const r = await api(`/api/admin/users/${currentId}/`);
      if (r.ok) setUser(r.data.user);
      else Alert.alert('Error', r.data?.error || 'Could not load user');
    } finally {
      setLoading(false);
    }
  }, [api, currentId]);

  useEffect(() => {
    if (visible && currentId) load();
  }, [visible, currentId, load]);

  const openUser = (id: number) => {
    if (currentId) setHistory((h) => [...h, currentId]);
    setUser(null);
    setCurrentId(id);
  };
  const back = () => {
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setUser(null);
    setCurrentId(prev);
  };

  const toggleBlock = () => {
    const blocking = user.is_active;
    if (!blocking && user.can_unblock === false) {
      Alert.alert('Can’t unblock', `Only @${user.blocked_by?.username}, who blocked this user, can unblock them.`);
      return;
    }
    Alert.alert(
      blocking ? 'Block user' : 'Unblock user',
      blocking
        ? `${user.username} will be signed out and can’t log in until unblocked. Only you will be able to unblock them.`
        : `${user.username} will be able to log in again.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: blocking ? 'Block' : 'Unblock',
          style: blocking ? 'destructive' : 'default',
          onPress: async () => {
            setBusy('block');
            const r = await api(`/api/admin/users/${user.id}/`, { method: 'PATCH', body: JSON.stringify({ is_active: !blocking }) });
            setBusy('');
            if (r.ok) {
              setUser(r.data.user);
              onChanged();
            } else Alert.alert('Error', r.data?.error || 'Could not update');
          },
        },
      ]
    );
  };

  const remove = () =>
    Alert.alert('Delete user', `Permanently delete ${user.username} and all their data? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy('delete');
          const r = await api('/api/admin/users/', { method: 'DELETE', body: JSON.stringify({ user_id: user.id }) });
          setBusy('');
          if (r.ok) {
            onChanged();
            onClose();
          } else Alert.alert('Error', r.data?.error || 'Could not delete');
        },
      },
    ]);

  const copy = async (label: string, value?: string) => {
    if (!value) return;
    await Clipboard.setStringAsync(value);
    Alert.alert('Copied', `${label} copied.`);
  };

  const name = user ? [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username : '';
  const protectedUser = user?.is_superuser;

  const header = (
    <LinearGradient colors={user?.is_active === false ? ['#8898AA', '#525F7F'] : ['#5E72E4', '#825EE4']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
      <View style={[styles.circle, { width: 200, height: 200, right: -60, top: -70 }]} />
      <View style={styles.heroBar}>
        {history.length ? (
          <Pressable onPress={back} style={styles.heroBtn} hitSlop={8}>
            <Feather name="arrow-left" size={18} color="#FFFFFF" />
          </Pressable>
        ) : <View style={styles.handle} />}
        <CloseChip light onPress={onClose} />
      </View>
      {user ? (
        <View style={styles.heroBody}>
          {user.profile_pic ? (
            <Image source={{ uri: user.profile_pic }} style={styles.heroAvatar} />
          ) : (
            <View style={[styles.heroAvatar, styles.heroInitials]}>
              <Text style={styles.heroInitialsText}>{(name[0] || '?').toUpperCase()}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.heroName} numberOfLines={1}>{name}</Text>
            <Text style={styles.heroUser} numberOfLines={1}>@{user.username}</Text>
            {user.location?.label ? (
              <Text style={styles.heroPlace} numberOfLines={1}>
                {flag(user.location.country_code)} {[user.location.city, user.location.region].filter(Boolean).join(', ') || user.location.country}
              </Text>
            ) : null}
            <View style={styles.heroBadges}>
              {user.is_superuser ? <HeroBadge label="Super admin" /> : user.is_staff ? <HeroBadge label="Staff" /> : null}
              <HeroBadge label={user.is_active ? 'Active' : 'Blocked'} dot={user.is_active ? '#2DCE89' : '#F5365C'} />
              <HeroBadge label={`Seen ${timeAgo(user.last_login)}`} />
            </View>
          </View>
        </View>
      ) : <View style={{ height: 70 }} />}
    </LinearGradient>
  );

  return (
    <>
      <Sheet visible={visible} onClose={onClose} header={header} contentStyle={{ paddingBottom: insets.bottom + 30 }}>
        {loading || !user ? (
          <View style={{ paddingVertical: 60 }}><ActivityIndicator color={A.indigo} size="large" /></View>
        ) : (
          <>
            {/* stats */}
            <View style={styles.stats}>
              <Stat label="Wallet" value={inr(user.wallet?.balance, 0)} color={A.greenDark} />
              <Stat label="Earned" value={inr(user.wallet?.total_earned, 0)} />
              <Stat label="Referrals" value={String(user.referral_count ?? 0)} />
              <Stat label="Wins" value={`${user.activity?.wins ?? 0}/${user.activity?.total_picks ?? 0}`} />
            </View>

            {/* actions */}
            <View style={styles.actions}>
              <Action icon="create-outline" label="Edit" tone={A.indigo} onPress={() => setEditOpen(true)} />
              <Action icon="key-outline" label="Password" tone={A.orange} onPress={() => setResetOpen(true)} />
              <Action
                icon={user.is_active ? 'ban-outline' : 'checkmark-circle-outline'}
                label={user.is_active ? 'Block' : 'Unblock'}
                tone={user.is_active ? A.red : A.green}
                onPress={toggleBlock}
                busy={busy === 'block'}
                disabled={protectedUser || (!user.is_active && user.can_unblock === false)}
              />
              <Action icon="trash-bin-outline" label="Clear" tone={A.purple} onPress={() => setClearOpen(true)} />
              <Action icon="trash-outline" label="Delete" tone={A.red} onPress={remove} busy={busy === 'delete'} disabled={protectedUser || user.is_staff} />
            </View>

            {!user.is_active ? (
              <View style={styles.blockedNote}>
                <Ionicons name={user.can_unblock === false ? 'lock-closed' : 'ban'} size={16} color={A.red} />
                <Text style={styles.blockedText}>
                  {user.blocked_by
                    ? `Blocked by @${user.blocked_by.username}${user.blocked_at ? ` · ${timeAgo(user.blocked_at)}` : ''}. `
                    : 'Blocked. '}
                  {user.can_unblock === false ? 'Only that admin can unblock this user.' : 'You can unblock this user.'}
                </Text>
              </View>
            ) : null}

            {/* contact */}
            <Text style={styles.group}>ACCOUNT</Text>
            <AdminCard padded={false}>
              <InfoRow icon="mail-outline" label="Email" value={user.email || '—'} onCopy={user.email ? () => copy('Email', user.email) : undefined} />
              <InfoRow icon="call-outline" label="Mobile" value={user.phone_number || '—'} onCopy={user.phone_number ? () => copy('Mobile', user.phone_number) : undefined} />
              <InfoRow icon="calendar-outline" label="Joined" value={user.date_joined} />
              <InfoRow icon="time-outline" label="Last login" value={timeAgo(user.last_login)} last />
            </AdminCard>

            <Text style={styles.group}>LOCATION</Text>
            <LocationCard loc={user.location} />

            <Text style={styles.group}>MONEY</Text>
            <AdminCard padded={false}>
              <InfoRow icon="wallet-outline" label="Wallet balance" value={inr(user.wallet?.balance, 2)} />
              <InfoRow icon="trending-up-outline" label="Total earned" value={inr(user.wallet?.total_earned, 2)} />
              <InfoRow icon="arrow-up-circle-outline" label="Total withdrawn" value={inr(user.wallet?.total_withdrawn, 2)} />
              <InfoRow
                icon="card-outline"
                label="UPI ID"
                value={user.wallet?.upi_id || 'Not added'}
                onCopy={user.wallet?.upi_id ? () => copy('UPI ID', user.wallet.upi_id) : undefined}
              />
              <InfoRow
                icon="hourglass-outline"
                label="Withdrawals"
                value={`${user.activity?.withdrawals ?? 0} total${user.activity?.pending_withdrawals ? ` · ${user.activity.pending_withdrawals} pending` : ''}`}
                last
              />
            </AdminCard>

            <Text style={styles.group}>REFERRAL</Text>
            <AdminCard padded={false}>
              <InfoRow icon="pricetag-outline" label="Referral code" value={user.referral_id || '—'} onCopy={() => copy('Referral code', user.referral_id)} />
              {user.referred_by_user ? (
                <Pressable onPress={() => openUser(user.referred_by_user.id)}>
                  <InfoRow icon="person-circle-outline" label="Referred by" value={`${user.referred_by_user.name} (@${user.referred_by_user.username})`} chevron last />
                </Pressable>
              ) : (
                <InfoRow icon="person-circle-outline" label="Referred by" value={user.referred_by || 'Joined directly'} last />
              )}
            </AdminCard>

            <Text style={styles.group}>INVITED FRIENDS · {user.referrals?.length ?? 0}</Text>
            {(user.referrals || []).length === 0 ? (
              <AdminCard><EmptyState icon="people-outline" title="No referrals yet" text="Friends who join with this user’s code appear here." /></AdminCard>
            ) : (
              <AdminCard padded={false}>
                {user.referrals.map((r: any, i: number) => (
                  <Pressable key={r.id} onPress={() => openUser(r.id)} style={({ pressed }) => [styles.refRow, i < user.referrals.length - 1 && styles.divider, pressed && { backgroundColor: A.soft }]}>
                    <Initials name={r.name} size={38} tone={r.activity_reward_paid ? 'success' : 'primary'} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.refName} numberOfLines={1}>{r.name}</Text>
                      <Text style={styles.refMeta}>@{r.username} · {r.joined}</Text>
                      {r.activity_reward_paid ? (
                        <View style={{ marginTop: 5 }}><Badge label="Active bonus paid" tone="success" icon="checkmark-circle" /></View>
                      ) : (
                        <View style={styles.progressRow}>
                          <View style={styles.track}>
                            <View style={[styles.fill, { width: `${Math.max(4, (Math.min(r.active_days, r.required_days) / r.required_days) * 100)}%` }]} />
                          </View>
                          <Text style={styles.progressText}>{Math.min(r.active_days, r.required_days)}/{r.required_days}d</Text>
                        </View>
                      )}
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.refEarned}>{inr(r.earned)}</Text>
                      <Feather name="chevron-right" size={16} color="#CAD1D7" />
                    </View>
                  </Pressable>
                ))}
              </AdminCard>
            )}

            <Text style={styles.group}>ACTIVITY</Text>
            <ActivityFeed key={user.id} api={api} userId={user.id} limit={15} showUser={false} />
          </>
        )}
      </Sheet>

      <UserFormSheet
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        api={api}
        user={user}
        onSaved={() => {
          load();
          onChanged();
        }}
      />
      <ResetPasswordSheet visible={resetOpen} onClose={() => setResetOpen(false)} user={user} api={api} />
      <ClearDataSheet visible={clearOpen} onClose={() => setClearOpen(false)} user={user} api={api} onCleared={() => { load(); onChanged(); }} />
    </>
  );
}

function HeroBadge({ label, dot }: { label: string; dot?: string }) {
  return (
    <View style={styles.heroBadge}>
      {dot ? <View style={[styles.heroDot, { backgroundColor: dot }]} /> : null}
      <Text style={styles.heroBadgeText}>{label}</Text>
    </View>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, color ? { color } : null]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Action({ icon, label, tone, onPress, busy, disabled }: { icon: string; label: string; tone: string; onPress: () => void; busy?: boolean; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled || busy} style={({ pressed }) => [styles.action, { opacity: disabled ? 0.35 : pressed ? 0.8 : 1 }]}>
      <View style={[styles.actionIcon, { backgroundColor: tone + '1A' }]}>
        {busy ? <ActivityIndicator size="small" color={tone} /> : <Ionicons name={icon as any} size={21} color={tone} />}
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

/** 'IN' -> 🇮🇳 */
function flag(code?: string) {
  if (!code || code.length !== 2) return '📍';
  return String.fromCodePoint(...code.toUpperCase().split('').map((c) => 127397 + c.charCodeAt(0)));
}

function LocationCard({ loc }: { loc: any }) {
  if (!loc?.label) {
    return (
      <AdminCard>
        <View style={styles.locEmpty}>
          <IconShapeView icon="location-outline" tone="default" size={38} />
          <View style={{ flex: 1 }}>
            <Text style={styles.infoValue}>Location not known yet</Text>
            <Text style={styles.locHint}>Filled in when the user signs in or opens the app (city from their network), or from their phone if they allow location.</Text>
          </View>
        </View>
      </AdminCard>
    );
  }
  const sources = [
    loc.gps ? { key: 'gps', icon: 'navigate', title: 'Phone location', ...loc.gps } : null,
    loc.ip ? { key: 'ip', icon: 'globe-outline', title: `Network (IP ${loc.ip.ip})`, ...loc.ip } : null,
  ].filter(Boolean) as any[];
  return (
    <AdminCard padded={false}>
      <LinearGradient colors={['#EEF2FF', '#F7FAFC']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.locHero}>
        <Text style={styles.locFlag}>{flag(loc.country_code)}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.locCity} numberOfLines={1}>{loc.city || loc.region || loc.country}</Text>
          <Text style={styles.locRest} numberOfLines={2}>{[loc.city ? loc.region : '', loc.country].filter(Boolean).join(', ')}</Text>
        </View>
        <Badge label={loc.source === 'gps' ? 'Phone GPS' : 'From IP'} tone={loc.source === 'gps' ? 'success' : 'info'} icon={loc.source === 'gps' ? 'navigate' : 'globe-outline'} />
      </LinearGradient>
      {loc.mismatch ? (
        <View style={styles.locWarn}>
          <Ionicons name="warning" size={15} color="#C2410C" />
          <Text style={styles.locWarnText}>Phone and network are in different countries. The user may be using a VPN or proxy.</Text>
        </View>
      ) : null}
      {sources.map((s, i) => (
        <View key={s.key} style={[styles.infoRow, i < sources.length - 1 && styles.divider]}>
          <IconShapeView icon={s.icon} tone={s.key === 'gps' ? 'success' : 'info'} size={34} />
          <View style={{ flex: 1 }}>
            <Text style={styles.infoLabel}>{s.title}</Text>
            <Text style={styles.infoValue} numberOfLines={2} selectable>{s.label}</Text>
          </View>
          <Text style={styles.locAgo}>{timeAgo(s.updated_at)}</Text>
        </View>
      ))}
      {loc.ip ? (
        // DB-IP Lite licence (CC BY 4.0) asks for this credit wherever its data is shown
        <Text style={styles.locCredit} onPress={() => Linking.openURL('https://db-ip.com')}>IP Geolocation by DB-IP</Text>
      ) : null}
    </AdminCard>
  );
}

function InfoRow({ icon, label, value, onCopy, last, chevron }: { icon: string; label: string; value: string; onCopy?: () => void; last?: boolean; chevron?: boolean }) {
  return (
    <View style={[styles.infoRow, !last && styles.divider]}>
      <IconShapeView icon={icon} tone="primary" size={34} />
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue} numberOfLines={1} selectable>{value}</Text>
      </View>
      {onCopy ? (
        <Pressable onPress={onCopy} hitSlop={8} style={styles.copyBtn}>
          <Feather name="copy" size={14} color={A.indigo} />
        </Pressable>
      ) : chevron ? <Feather name="chevron-right" size={16} color="#CAD1D7" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  heroPlace: { color: 'rgba(255,255,255,0.92)', fontSize: 12.5, fontWeight: '700', marginTop: 3 },
  locEmpty: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  locHint: { color: A.muted, fontSize: 12, marginTop: 2, lineHeight: 17 },
  locHero: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopLeftRadius: 16, borderTopRightRadius: 16, borderBottomWidth: 1, borderBottomColor: A.divider },
  locFlag: { fontSize: 34 },
  locCity: { color: A.title, fontSize: 18, fontWeight: '900' },
  locRest: { color: A.text, fontSize: 13, fontWeight: '600', marginTop: 1 },
  locWarn: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginHorizontal: 14, marginTop: 12, padding: 10, borderRadius: 10, backgroundColor: 'rgba(251,99,64,0.1)' },
  locWarnText: { flex: 1, color: '#C2410C', fontSize: 12, fontWeight: '700', lineHeight: 16 },
  locAgo: { color: A.muted, fontSize: 11.5, fontWeight: '700' },
  locCredit: { color: A.muted, fontSize: 10.5, textAlign: 'right', paddingHorizontal: 14, paddingBottom: 10 },
  blockedNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: 'rgba(245,54,92,0.08)', borderWidth: 1, borderColor: 'rgba(245,54,92,0.2)' },
  blockedText: { flex: 1, color: '#B42340', fontSize: 12.5, fontWeight: '700', lineHeight: 17 },
  hero: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 20, overflow: 'hidden' },
  circle: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' },
  heroBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 36 },
  handle: { width: 42, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.45)' },
  heroBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.2)' },
  heroBody: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 },
  heroAvatar: { width: 72, height: 72, borderRadius: 36, borderWidth: 3, borderColor: 'rgba(255,255,255,0.85)' },
  heroInitials: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.22)' },
  heroInitialsText: { color: '#FFFFFF', fontSize: 30, fontWeight: '900' },
  heroName: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  heroUser: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '600' },
  heroBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  heroBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.18)' },
  heroDot: { width: 7, height: 7, borderRadius: 4 },
  heroBadgeText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },

  stats: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 16, paddingVertical: 14, shadowColor: '#32325D', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  statValue: { color: A.title, fontSize: 17, fontWeight: '900' },
  statLabel: { color: A.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginTop: 2 },

  actions: { flexDirection: 'row', gap: 8, marginTop: 14 },
  action: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 16, backgroundColor: '#FFFFFF', shadowColor: '#32325D', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  actionIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { color: A.title, fontSize: 11.5, fontWeight: '800', marginTop: 6 },

  group: { color: A.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 1, marginTop: 20, marginBottom: 8 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  infoLabel: { color: A.muted, fontSize: 11.5, fontWeight: '700' },
  infoValue: { color: A.title, fontSize: 14.5, fontWeight: '700', marginTop: 1 },
  copyBtn: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(94,114,228,0.1)' },

  refRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  refName: { color: A.title, fontSize: 14.5, fontWeight: '800' },
  refMeta: { color: A.muted, fontSize: 12 },
  refEarned: { color: A.greenDark, fontWeight: '900', fontSize: 14 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  track: { flex: 1, height: 5, borderRadius: 3, backgroundColor: '#EEF1F6', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: A.orange },
  progressText: { color: A.text, fontSize: 11, fontWeight: '800' },
});
