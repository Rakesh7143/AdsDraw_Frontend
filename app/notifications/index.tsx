// app/notifications/index.tsx — user inbox: results, wins, payout updates and admin messages.
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppBackground from '@/components/ui/AppBackground';
import GlassCard from '@/components/ui/GlassCard';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { TAB_BAR_SPACE } from '@/components/UserTabBar';
import { IconShape, IconTone } from '@/constants/brand';
import ApiService from '@/utils/api';
import { formatDateTime, useTimeFormat } from '@/utils/timeFormat';

import { localeOf, type TKey, useT } from '@/i18n';
type Item = { id: number; kind: string; title: string; body: string; target: string; created_at: string; read: boolean };

const KIND: Record<string, { icon: string; tone: IconTone }> = {
  result: { icon: 'ribbon', tone: 'primary' },
  win: { icon: 'trophy', tone: 'gold' },
  payout: { icon: 'card', tone: 'success' },
  admin: { icon: 'megaphone', tone: 'info' },
  event: { icon: 'sparkles', tone: 'warning' },
  system: { icon: 'notifications', tone: 'default' },
};
const ROUTES: Record<string, string> = {
  draw: '/draw', games: '/games', winners: '/winners', wallet: '/wallet', referral: '/referral',
  payouts: '/settings/payouts', events: '/dashboard', profile: '/profile',
};

const ago = (iso: string, f: any) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return formatDateTime(new Date(iso), f);
};
const dayKey = (iso: string, tt: (k: TKey) => string) => {
  const d = new Date(iso), t = new Date(), y = new Date();
  y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return tt('notif.today');
  if (d.toDateString() === y.toDateString()) return tt('notif.yesterday');
  return d.toLocaleDateString(localeOf(), { weekday: 'short', day: 'numeric', month: 'short' });
};

export default function NotificationsScreen() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const tf = useTimeFormat();
  const [items, setItems] = useState<Item[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (p = 1) => {
    try {
      const r = await ApiService.get(`/api/notifications/?page=${p}`);
      const d = await r.json();
      if (!r.ok) throw new Error();
      setItems((old) => (p === 1 ? d.items : [...(old || []), ...d.items]));
      setUnread(d.unread_count);
      setMore(d.has_more);
      setPage(p);
    } catch {
      setItems((old) => old || []);
    }
  }, []);

  useEffect(() => {
    load(1);
  }, [load]);

  const markRead = async (body: any) => {
    try {
      const r = await ApiService.post('/api/notifications/read/', body);
      if (r.ok) setUnread((await r.json()).unread_count);
    } catch {}
  };

  const open = (n: Item) => {
    if (!n.read) {
      setItems((list) => list?.map((x) => (x.id === n.id ? { ...x, read: true } : x)) || null);
      setUnread((u) => Math.max(0, u - 1));
      markRead({ ids: [n.id] });
    }
    if (n.target && ROUTES[n.target]) router.push(ROUTES[n.target] as any);
  };

  const readAll = async () => {
    setBusy(true);
    await markRead({ all: true });
    setItems((list) => list?.map((x) => ({ ...x, read: true })) || null);
    setUnread(0);
    setBusy(false);
  };
  const confirmReadAll = () =>
    Alert.alert(t('notif.markAll'), t('notif.markMsg', { n: unread }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('notif.markRead'), onPress: readAll },
    ]);

  let last = '';
  return (
    <AppBackground>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + TAB_BAR_SPACE }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(1); setRefreshing(false); }} tintColor="#FFFFFF" />}
      >
        <ScreenHeader title={t('notif.title')} subtitle={unread ? t('notif.unread', { n: unread }) : t('notif.caughtUp')} />
        <View style={s.body}>
          {items && items.length ? (
            unread ? (
              <Pressable
                onPress={confirmReadAll}
                disabled={busy}
                style={({ pressed }) => [s.markBar, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
                accessibilityLabel={t('notif.markAll')}
              >
                <View style={s.markIcon}>
                  {busy ? <ActivityIndicator size="small" color="#5E72E4" /> : <Ionicons name="checkmark-done" size={18} color="#5E72E4" />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.markTitle}>{t('notif.markAll')}</Text>
                  <Text style={s.markSub}>{t('notif.unreadN', { n: unread })}</Text>
                </View>
                <View style={s.markCount}><Text style={s.markCountText}>{unread > 99 ? '99+' : unread}</Text></View>
              </Pressable>
            ) : (
              <View style={[s.markBar, s.markDone]} accessibilityLabel={t('notif.allRead')}>
                <View style={[s.markIcon, { backgroundColor: 'rgba(45,206,137,0.15)' }]}>
                  <Ionicons name="checkmark-circle" size={18} color="#1A8F63" />
                </View>
                <Text style={[s.markTitle, { color: '#FFFFFF' }]}>{t('notif.allCaught')}</Text>
              </View>
            )
          ) : null}
          {items === null ? (
            <GlassCard><View style={{ padding: 30 }}><ActivityIndicator color="#5E72E4" /></View></GlassCard>
          ) : items.length === 0 ? (
            <GlassCard>
              <View style={s.empty}>
                <View style={s.emptyIcon}><Ionicons name="notifications-outline" size={30} color="#5E72E4" /></View>
                <Text style={s.emptyTitle}>{t('notif.none')}</Text>
                <Text style={s.emptyText}>{t('notif.noneText')}</Text>
              </View>
            </GlassCard>
          ) : (
            <>
              {items.map((n) => {
                const k = KIND[n.kind] || KIND.system;
                const day = dayKey(n.created_at, t);
                const head = day !== last;
                last = day;
                return (
                  <View key={n.id}>
                    {head ? <Text style={s.day}>{day}</Text> : null}
                    <Pressable onPress={() => open(n)} style={({ pressed }) => [s.card, !n.read && s.cardUnread, pressed && { opacity: 0.85 }]}
                      accessibilityLabel={`${n.read ? '' : t('notif.unreadPrefix')}${n.title}. ${n.body}`}>
                      <View style={[s.icon, { backgroundColor: IconShape[k.tone].bg }]}>
                        <Ionicons name={k.icon as any} size={19} color={IconShape[k.tone].fg} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={s.titleRow}>
                          <Text style={[s.title, n.read && { fontWeight: '700' }]} numberOfLines={2}>{n.title}</Text>
                          {!n.read ? <View style={s.dot} /> : null}
                        </View>
                        {n.body ? <Text style={s.text}>{n.body}</Text> : null}
                        <View style={s.metaRow}>
                          <Text style={s.time}>{ago(n.created_at, tf.format)}</Text>
                          {n.target && ROUTES[n.target] ? <Ionicons name="chevron-forward" size={14} color="#8898AA" /> : null}
                        </View>
                      </View>
                    </Pressable>
                  </View>
                );
              })}
              {more ? (
                <Pressable onPress={() => load(page + 1)} style={s.more}><Text style={s.moreText}>{t('notif.loadOlder')}</Text></Pressable>
              ) : null}
            </>
          )}
        </View>
      </ScrollView>
    </AppBackground>
  );
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingTop: 6 },
  markBar: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: '#FFFFFF', marginTop: 4,
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  markDone: { backgroundColor: 'rgba(255,255,255,0.12)', shadowOpacity: 0, elevation: 0 },
  markIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(94,114,228,0.12)', alignItems: 'center', justifyContent: 'center' },
  markTitle: { color: '#172B4D', fontSize: 14.5, fontWeight: '900' },
  markSub: { color: '#8898AA', fontSize: 12, marginTop: 1 },
  markCount: { minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 7, backgroundColor: '#F5365C', alignItems: 'center', justifyContent: 'center' },
  markCountText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  day: { color: 'rgba(255,255,255,0.7)', fontSize: 11.5, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 14, marginBottom: 8, marginLeft: 4 },
  card: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 18, backgroundColor: '#FFFFFF', marginBottom: 10,
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  cardUnread: { borderWidth: 1.5, borderColor: 'rgba(94,114,228,0.45)', backgroundColor: '#F7F8FF' },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { flex: 1, color: '#172B4D', fontSize: 15, fontWeight: '900' },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#5E72E4', marginTop: 5 },
  text: { color: '#525F7F', fontSize: 13.5, lineHeight: 19, marginTop: 3 },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  time: { color: '#8898AA', fontSize: 12, fontWeight: '600' },
  empty: { alignItems: 'center', paddingVertical: 26, paddingHorizontal: 10 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(94,114,228,0.12)', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: '#172B4D', fontSize: 17, fontWeight: '900', marginTop: 12 },
  emptyText: { color: '#8898AA', fontSize: 13, textAlign: 'center', marginTop: 4 },
  more: { alignItems: 'center', paddingVertical: 14 },
  moreText: { color: '#FFFFFF', fontWeight: '800' },
});
