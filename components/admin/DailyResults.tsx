// Admin › Daily results: the winners list users see, with real players and generated entries labelled.
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AdminApi } from './Sheet';
import { A, AdminCard, Badge, EmptyState, Initials, inr, Segmented } from './ui';
import UserDetailSheet from './UserDetailSheet';
import { useTimeFormat } from '@/utils/timeFormat';

type View_ = 'all' | 'real' | 'generated';

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shift = (s: string, by: number) => {
  const [y, m, d] = s.split('-').map(Number);
  return ymd(new Date(y, m - 1, d + by));
};
const pretty = (s: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', opts);
};

export default function DailyResults({ api, onChanged }: { api: AdminApi; onChanged: () => void }) {
  const today = ymd(new Date());
  const tf = useTimeFormat();
  const [date, setDate] = useState(today);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<View_>('all');
  const [openId, setOpenId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await api(`/api/admin/results/?date=${date}`);
    setData(r.ok ? r.data : { error: r.data?.error || 'Could not load results' });
    setLoading(false);
  }, [api, date]);

  useEffect(() => {
    load();
  }, [load]);

  const winners: any[] = data?.winners || [];
  const shown = view === 'all' ? winners : winners.filter((w) => w.kind === view);
  const t = data?.totals;
  const announced = data?.status === 'announced';

  return (
    <>
      {/* date navigation */}
      <View style={styles.dateBar}>
        <Pressable style={styles.dateBtn} onPress={() => setDate((d) => shift(d, -1))}>
          <Feather name="chevron-left" size={20} color={A.title} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.dateText}>{pretty(date)}</Text>
          {date !== today ? (
            <Pressable onPress={() => setDate(today)}><Text style={styles.link}>Jump to today</Text></Pressable>
          ) : <Text style={styles.dateSub}>Today</Text>}
        </View>
        <Pressable style={[styles.dateBtn, date >= today && { opacity: 0.35 }]} disabled={date >= today} onPress={() => setDate((d) => shift(d, 1))}>
          <Feather name="chevron-right" size={20} color={A.title} />
        </Pressable>
      </View>

      {data?.recent_dates?.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recent}>
          {data.recent_dates.slice(0, 14).map((d: string) => (
            <Pressable key={d} onPress={() => setDate(d)} style={[styles.recentChip, d === date && styles.recentOn]}>
              <Text style={[styles.recentDay, d === date && { color: '#FFFFFF' }]}>{pretty(d, { day: 'numeric' })}</Text>
              <Text style={[styles.recentMon, d === date && { color: 'rgba(255,255,255,0.85)' }]}>{pretty(d, { month: 'short' })}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {loading ? (
        <AdminCard><View style={{ paddingVertical: 40 }}><ActivityIndicator color={A.indigo} size="large" /></View></AdminCard>
      ) : data?.error ? (
        <AdminCard><EmptyState icon="cloud-offline-outline" title="Couldn’t load results" text={data.error} tone="danger" /></AdminCard>
      ) : !announced ? (
        <AdminCard>
          <EmptyState
            icon="hourglass-outline"
            tone="warning"
            title={data?.status === 'pending' ? 'Result not announced yet' : 'No draw on this day'}
            text={data?.status === 'pending' ? 'Winners appear here once the result is announced.' : 'Pick another date.'}
          />
        </AdminCard>
      ) : (
        <>
          {/* result hero */}
          <LinearGradient colors={['#5E72E4', '#825EE4']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <View style={styles.circle} />
            <View style={styles.ball}><Text style={styles.ballText}>{data.winning_number}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroLabel}>LUCKY NUMBER</Text>
              <Text style={styles.heroPool}>{inr(data.prize_pool)} pool</Text>
              <View style={styles.heroBadges}>
                <View style={styles.heroBadge}>
                  <Ionicons name={data.announced_by === 'auto' ? 'flash' : 'person'} size={11} color="#FFFFFF" />
                  <Text style={styles.heroBadgeText}>{data.announced_by === 'auto' ? 'Auto draw' : 'By admin'}</Text>
                </View>
                {data.announced_at ? (
                  <View style={styles.heroBadge}>
                    <Ionicons name="time" size={11} color="#FFFFFF" />
                    <Text style={styles.heroBadgeText}>{tf.clock(new Date(data.announced_at))}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </LinearGradient>

          {/* money breakdown */}
          {t ? (
            <AdminCard style={{ marginTop: 14 }}>
              <View style={styles.split}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.splitLabel}>Shown to users</Text>
                  <Text style={styles.splitValue}>{inr(t.shown_to_users)}</Text>
                  <Text style={styles.splitSub}>{t.real_winners + t.generated_winners} winners listed</Text>
                </View>
                <View style={styles.splitDivider} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.splitLabel}>Paid to players</Text>
                  <Text style={[styles.splitValue, { color: A.greenDark }]}>{inr(t.paid_to_players, 2)}</Text>
                  <Text style={styles.splitSub}>{t.real_winners} real player(s)</Text>
                </View>
              </View>
              <View style={styles.bar}>
                <View style={[styles.barReal, { flex: Math.max(t.paid_to_players, 0.0001) }]} />
                <View style={[styles.barGen, { flex: Math.max(t.generated_amount, 0.0001) }]} />
              </View>
              <View style={styles.legend}>
                <Legend color={A.green} text={`Real players ${t.paid_share_of_pool}% of pool`} />
                <Legend color="#CED4DA" text={`Generated ${inr(t.generated_amount)} (not paid to anyone)`} />
              </View>
            </AdminCard>
          ) : null}

          <View style={{ height: 14 }} />
          <Segmented<View_>
            value={view}
            onChange={setView}
            options={[
              { key: 'all', label: 'As users see it', count: winners.length },
              { key: 'real', label: 'Real players', count: t?.real_winners },
              { key: 'generated', label: 'Generated', count: t?.generated_winners },
            ]}
          />
          <View style={{ height: 12 }} />

          {shown.length === 0 ? (
            <AdminCard>
              <EmptyState icon="people-outline" title={view === 'real' ? 'No real player won' : 'Nothing here'} text={view === 'real' ? 'Nobody picked the lucky number on this day.' : undefined} />
            </AdminCard>
          ) : (
            <AdminCard padded={false}>
              {shown.map((w, i) => {
                const real = w.kind === 'real';
                return (
                  <Pressable
                    key={w.key}
                    disabled={!real}
                    onPress={() => real && setOpenId(w.user_id)}
                    style={({ pressed }) => [styles.row, i < shown.length - 1 && styles.divider, pressed && real && { backgroundColor: A.soft }, !real && { opacity: 0.8 }]}
                  >
                    <Text style={styles.rank}>{i + 1}</Text>
                    <Initials name={w.name} size={40} tone={real ? 'success' : 'default'} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name} numberOfLines={1}>{w.name}</Text>
                      <View style={styles.badges}>
                        {real ? (
                          <>
                            <Badge label="Real player" tone="success" icon="person" />
                            <Text style={styles.meta}>@{w.username}</Text>
                          </>
                        ) : (
                          <Badge label="Generated · not a person" tone="default" icon="sparkles" />
                        )}
                      </View>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.amount, real && { color: A.greenDark }]}>{inr(w.prize_amount, 2)}</Text>
                      <Text style={styles.meta}>{real ? (w.credited ? 'Credited' : 'Not credited') : 'Not paid'}</Text>
                    </View>
                    {real ? <Feather name="chevron-right" size={16} color="#CAD1D7" /> : null}
                  </Pressable>
                );
              })}
            </AdminCard>
          )}
        </>
      )}

      <UserDetailSheet visible={openId !== null} userId={openId} onClose={() => setOpenId(null)} api={api} onChanged={() => { load(); onChanged(); }} />
    </>
  );
}

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <View style={styles.legendRow}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dateBar: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 10, shadowColor: '#32325D', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  dateBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: A.soft },
  dateText: { color: A.title, fontWeight: '800', fontSize: 15 },
  dateSub: { color: A.muted, fontSize: 12, fontWeight: '600' },
  link: { color: A.indigo, fontWeight: '800', fontSize: 12.5 },
  recent: { gap: 8, paddingVertical: 12 },
  recentChip: { width: 52, alignItems: 'center', paddingVertical: 8, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: A.border },
  recentOn: { backgroundColor: A.indigo, borderColor: A.indigo },
  recentDay: { color: A.title, fontWeight: '900', fontSize: 16 },
  recentMon: { color: A.muted, fontWeight: '700', fontSize: 11 },

  hero: { flexDirection: 'row', alignItems: 'center', gap: 16, borderRadius: 20, padding: 18, overflow: 'hidden', shadowColor: '#32325D', shadowOpacity: 0.2, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  circle: { position: 'absolute', right: -50, top: -60, width: 170, height: 170, borderRadius: 85, backgroundColor: 'rgba(255,255,255,0.12)' },
  ball: { width: 84, height: 84, borderRadius: 42, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 6 },
  ballText: { color: A.title, fontSize: 38, fontWeight: '900' },
  heroLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 11.5, fontWeight: '800', letterSpacing: 1.2 },
  heroPool: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', marginTop: 2 },
  heroBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  heroBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.2)' },
  heroBadgeText: { color: '#FFFFFF', fontWeight: '800', fontSize: 11.5 },

  split: { flexDirection: 'row', alignItems: 'center' },
  splitDivider: { width: 1, height: 46, backgroundColor: A.divider, marginHorizontal: 14 },
  splitLabel: { color: A.muted, fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  splitValue: { color: A.title, fontSize: 21, fontWeight: '900', marginTop: 2 },
  splitSub: { color: A.muted, fontSize: 12 },
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', marginTop: 14, backgroundColor: A.soft },
  barReal: { backgroundColor: A.green },
  barGen: { backgroundColor: '#DEE2E6' },
  legend: { marginTop: 10, gap: 4 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { color: A.text, fontSize: 12.5, fontWeight: '600' },

  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: A.divider },
  rank: { width: 20, textAlign: 'center', color: A.muted, fontWeight: '900' },
  name: { color: A.title, fontSize: 14.5, fontWeight: '800' },
  badges: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' },
  meta: { color: A.muted, fontSize: 11.5 },
  amount: { color: A.title, fontSize: 14.5, fontWeight: '900' },
});
