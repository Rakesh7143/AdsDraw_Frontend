// Payout risk: a compact strip on each payout card (score + top warnings) and a sheet with the
// full report (every signal, why it matters, linked accounts). Advisory only - never blocks a payout.
import { Feather, Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import Sheet, { AdminApi } from './Sheet';
import { A, AdminCard } from './ui';

export const RISK = {
  high: { label: 'High risk', color: A.red, bg: 'rgba(245,54,92,0.09)', border: 'rgba(245,54,92,0.3)', icon: 'warning' },
  medium: { label: 'Check first', color: '#C2410C', bg: 'rgba(251,99,64,0.09)', border: 'rgba(251,99,64,0.3)', icon: 'alert-circle' },
  low: { label: 'Low risk', color: A.greenDark, bg: 'rgba(45,206,137,0.09)', border: 'rgba(45,206,137,0.3)', icon: 'shield-checkmark' },
} as const;
const SIG = {
  high: { color: A.red, icon: 'warning' },
  medium: { color: '#C2410C', icon: 'alert-circle' },
  info: { color: A.muted, icon: 'information-circle' },
} as const;

export function RiskStrip({ risk, onPress }: { risk?: { score: number; level: 'low' | 'medium' | 'high'; top: string[]; signals: number }; onPress: () => void }) {
  if (!risk) return null;
  const m = RISK[risk.level];
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.strip, { backgroundColor: m.bg, borderColor: m.border }, pressed && { opacity: 0.8 }]}
      accessibilityLabel={`${m.label}, score ${risk.score} of 100. ${risk.top.join(', ')}. Open risk report`}>
      <Ionicons name={m.icon as any} size={18} color={m.color} />
      <View style={{ flex: 1 }}>
        <View style={s.stripHead}>
          <Text style={[s.stripTitle, { color: m.color }]}>{m.label}</Text>
          <Text style={s.score}>{risk.score}/100</Text>
        </View>
        <Text style={s.stripText} numberOfLines={1}>
          {risk.top.length ? risk.top.join(' · ') : risk.signals ? 'Only minor notes' : 'No warning signs found'}
        </Text>
      </View>
      <Feather name="chevron-right" size={16} color={A.muted} />
    </Pressable>
  );
}

export function RiskSheet({ api, payout, onClose, onOpenUser }: { api: AdminApi; payout: any | null; onClose: () => void; onOpenUser?: (id: number) => void }) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!payout) return;
    setData(null);
    setError('');
    api(`/api/admin/withdrawal/${payout.id}/risk/`).then((r) => (r.ok ? setData(r.data) : setError(r.data?.error || 'Could not load the report')));
  }, [api, payout]);

  const m = data ? RISK[data.level as keyof typeof RISK] : null;
  return (
    <Sheet visible={!!payout} onClose={onClose} title="Payout risk check" subtitle={payout ? `₹${Number(payout.amount).toLocaleString('en-IN')} · @${payout.user_username}` : ''}>
      {!data && !error ? (
        <View style={{ paddingVertical: 50 }}><ActivityIndicator color={A.indigo} /></View>
      ) : error ? (
        <AdminCard><Text style={s.err}>{error}</Text></AdminCard>
      ) : (
        <>
          <View style={[s.hero, { backgroundColor: m!.bg, borderColor: m!.border }]}>
            <View style={[s.gauge, { borderColor: m!.color }]}>
              <Text style={[s.gaugeVal, { color: m!.color }]}>{data.score}</Text>
              <Text style={s.gaugeOf}>/ 100</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.heroTitle, { color: m!.color }]}>{m!.label}</Text>
              <Text style={s.heroText}>
                {data.level === 'high' ? 'Several strong warning signs. Verify the user (UPI name, linked accounts) before paying.'
                  : data.level === 'medium' ? 'Some things worth a quick look before approving.'
                    : 'Nothing unusual found. Normal checks are enough.'}
              </Text>
            </View>
          </View>
          <View style={s.track}><View style={[s.fill, { width: `${Math.max(3, data.score)}%`, backgroundColor: m!.color }]} /></View>

          <Text style={s.group}>{data.signals.length ? `WHAT WE FOUND · ${data.signals.length}` : 'WHAT WE CHECKED'}</Text>
          {data.signals.length === 0 ? (
            <AdminCard>
              <Text style={s.sigText}>Same UPI on other accounts, shared networks, multi-account phones, blocked links, earnings vs payouts, referral patterns, account age, request frequency and recent activity. All clear.</Text>
            </AdminCard>
          ) : (
            <AdminCard padded={false}>
              {data.signals.map((sg: any, i: number) => {
                const c = SIG[sg.level as keyof typeof SIG];
                return (
                  <View key={sg.key + i} style={[s.sig, i < data.signals.length - 1 && s.divider]}>
                    <Ionicons name={c.icon as any} size={18} color={c.color} style={{ marginTop: 1 }} />
                    <View style={{ flex: 1 }}>
                      <View style={s.sigHead}>
                        <Text style={s.sigTitle}>{sg.title}</Text>
                        <Text style={[s.pts, { color: c.color }]}>+{sg.points}</Text>
                      </View>
                      <Text style={s.sigText}>{sg.detail}</Text>
                      {sg.users?.length ? (
                        <View style={s.users}>
                          {sg.users.map((u: any) => (
                            <Pressable key={u.id} onPress={() => onOpenUser?.(u.id)} style={[s.user, u.blocked && s.userBlocked]}>
                              <Text style={[s.userText, u.blocked && { color: A.red }]}>@{u.username}{u.blocked ? ' · blocked' : ''}</Text>
                            </Pressable>
                          ))}
                        </View>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </AdminCard>
          )}
          <Text style={s.note}>The score is advice to help you decide. It never blocks or delays a payout on its own.</Text>
        </>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 10, borderRadius: 12, borderWidth: 1 },
  stripHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stripTitle: { fontSize: 13, fontWeight: '900' },
  score: { color: A.text, fontSize: 12, fontWeight: '800' },
  stripText: { color: A.text, fontSize: 12, marginTop: 1 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 16, borderWidth: 1 },
  gauge: { width: 74, height: 74, borderRadius: 37, borderWidth: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  gaugeVal: { fontSize: 24, fontWeight: '900' },
  gaugeOf: { color: A.muted, fontSize: 10, fontWeight: '800', marginTop: -3 },
  heroTitle: { fontSize: 17, fontWeight: '900' },
  heroText: { color: A.text, fontSize: 12.5, lineHeight: 18, marginTop: 3 },
  track: { height: 6, borderRadius: 3, backgroundColor: A.divider, marginTop: 12, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  group: { color: A.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 1, marginBottom: 8, marginTop: 18 },
  sig: { flexDirection: 'row', gap: 10, padding: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  sigHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  sigTitle: { color: A.title, fontSize: 14, fontWeight: '800', flex: 1 },
  pts: { fontSize: 12.5, fontWeight: '900' },
  sigText: { color: A.text, fontSize: 12.5, lineHeight: 18, marginTop: 2 },
  users: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  user: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border },
  userBlocked: { borderColor: 'rgba(245,54,92,0.35)', backgroundColor: 'rgba(245,54,92,0.06)' },
  userText: { color: A.indigo, fontSize: 12, fontWeight: '800' },
  note: { color: A.muted, fontSize: 12, textAlign: 'center', marginTop: 14 },
  err: { color: A.red, fontWeight: '700' },
});
