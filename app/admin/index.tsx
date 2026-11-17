// app/admin/index.tsx — Roz Pick admin console (Argon Dashboard style)
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ActivityFeed from '@/components/admin/ActivityFeed';
import AdminSettings from '@/components/admin/AdminSettings';
import AuditLog from '@/components/admin/AuditLog';
import CleanupCard from '@/components/admin/CleanupCard';
import DailyResults from '@/components/admin/DailyResults';
import DrawControl from '@/components/admin/DrawControl';
import GamesSection from '@/components/admin/GamesSection';
import LiveUsers from '@/components/admin/LiveUsers';
import PaymentProofModal from '@/components/admin/PaymentProofModal';
import PicksExportSheet, { downloadPicksExcel } from '@/components/admin/PicksExportSheet';
import UserDetailSheet from '@/components/admin/UserDetailSheet';
import ReferralsSection from '@/components/admin/ReferralsSection';
import UsersSection from '@/components/admin/UsersSection';
import {
  A,
  AdminCard,
  adminStyles as as,
  Badge,
  Btn,
  CardHeader,
  EmptyState,
  IconShapeView,
  Initials,
  inr,
  KeyValue,
  SearchBar,
  SectionLabel,
  Segmented,
  SkeletonList,
  StatTile,
  StatusBadge,
} from '@/components/admin/ui';
import { LogoImage } from '@/components/ui/AppLogo';
import { BASE_URL } from '@/constants/config';
import AuthService from '@/utils/auth';
import { rememberConsole, switchToUser } from '@/utils/consoleMode';
import { formatDateTime, getTimeFormatNow, useTimeFormat } from '@/utils/timeFormat';

type SectionKey =
  | 'stats' | 'live' | 'games' | 'setwinner' | 'picks' | 'dailywinners' | 'luckynumbers'
  | 'paymentrequests' | 'userwallets' | 'prizeconfig' | 'users' | 'referrals' | 'activity' | 'results' | 'settings' | 'audit';

const NAV: { group: string; items: { key: SectionKey; label: string; icon: string; subtitle: string }[] }[] = [
  {
    group: 'Main',
    items: [
      { key: 'stats', label: 'Overview', icon: 'grid-outline', subtitle: 'Platform at a glance' },
      { key: 'live', label: 'Live users', icon: 'radio-outline', subtitle: 'Who’s online now and daily visitors' },
      { key: 'activity', label: 'Activity', icon: 'pulse-outline', subtitle: 'What users are doing, and data cleanup' },
    ],
  },
  {
    group: 'Game',
    items: [
      { key: 'setwinner', label: 'Draw control', icon: 'dice-outline', subtitle: 'Lucky number, announce & automatic result' },
      { key: 'results', label: 'Daily results', icon: 'ribbon-outline', subtitle: 'Winners as users see them, real vs generated' },
      { key: 'picks', label: 'Picks', icon: 'locate-outline', subtitle: 'Numbers picked by users' },
      { key: 'dailywinners', label: 'Winners', icon: 'trophy-outline', subtitle: 'Winners and prize credits' },
      { key: 'luckynumbers', label: 'Draw history', icon: 'calendar-outline', subtitle: 'Past winning numbers' },
      { key: 'games', label: 'Mini games', icon: 'game-controller-outline', subtitle: 'Plays, scores, coins and coin payouts' },
    ],
  },
  {
    group: 'Finance',
    items: [
      { key: 'paymentrequests', label: 'Payouts', icon: 'card-outline', subtitle: 'Withdrawal requests' },
      { key: 'userwallets', label: 'Wallets', icon: 'wallet-outline', subtitle: 'User balances' },
      { key: 'prizeconfig', label: 'Prize pool', icon: 'gift-outline', subtitle: 'Today’s prize money' },
    ],
  },
  {
    group: 'People',
    items: [
      { key: 'users', label: 'Users', icon: 'people-outline', subtitle: 'Add, edit, block & reset passwords' },
      { key: 'referrals', label: 'Referrals', icon: 'git-network-outline', subtitle: 'Who invited whom & bonus progress' },
    ],
  },
  {
    group: 'System',
    items: [
      { key: 'settings', label: 'Settings', icon: 'settings-outline', subtitle: 'Rules, payouts, maintenance & company info' },
      { key: 'audit', label: 'Audit log', icon: 'document-lock-outline', subtitle: 'Every admin action, who and when' },
    ],
  },
];
const NAV_FLAT = NAV.flatMap((g) => g.items);
const SIDEBAR_W = 286;

const REJECT_REASONS = ['Invalid UPI ID', 'Name / UPI mismatch', 'Suspicious activity', 'Duplicate request'];
const PRIZE_PRESETS = [5000, 10000, 15000, 25000, 50000];

// local (not UTC) yyyy-mm-dd — UTC would show "yesterday" before 5:30 AM IST
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shiftDay = (s: string, by: number) => {
  const [y, m, d] = s.split('-').map(Number);
  return ymd(new Date(y, m - 1, d + by));
};
const prettyDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};
const shortDay = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};
const shortDateTime = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : formatDateTime(d, getTimeFormatNow());
};

export default function AdminConsole() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= 700;

  // navigation
  const [active, setActive] = useState<SectionKey>('stats');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const slide = useRef(new Animated.Value(-SIDEBAR_W)).current;

  // data
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState<any>({});
  const [draw, setDraw] = useState<any>(null);
  const [activityUser, setActivityUser] = useState<number | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [todayPrize, setTodayPrize] = useState<number | null>(null);
  const [picks, setPicks] = useState<any>(null);
  const [dailyWinners, setDailyWinners] = useState<any>({ winners: [], total_winners: 0, total_prize_distributed: 0 });
  const [walletData, setWalletData] = useState<any>({ users: [], total_wallet_amount: 0, total_users: 0 });
  const [luckyHistory, setLuckyHistory] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [prizePool, setPrizePool] = useState('');

  // filters
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [pickDate, setPickDate] = useState(ymd(new Date()));
  const [exportOpen, setExportOpen] = useState(false);
  const [dayExporting, setDayExporting] = useState(false);
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null);
  const [winnerFilter, setWinnerFilter] = useState<'all' | 'paid' | 'pending'>('all');
  const [payFilter, setPayFilter] = useState<'all' | 'pending' | 'approved' | 'paid' | 'rejected'>('pending');

  // actions
  const [savingPrize, setSavingPrize] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [proofFor, setProofFor] = useState<any>(null);
  const [upiFor, setUpiFor] = useState<any>(null);
  const [rejectFor, setRejectFor] = useState<any>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);

  const section = NAV_FLAT.find((n) => n.key === active)!;
  const tf = useTimeFormat();
  const [authorized, setAuthorized] = useState<boolean | null>(null);

  // ─── helpers ──────────────────────────────────────────
  const getHeaders = useCallback(async () => {
    const token = await AuthService.getValidAccessToken();
    if (!token) {
      await AuthService.logout();
      router.replace('/auth/login');
      return null;
    }
    return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  }, []);

  const api = useCallback(
    // Never throws: network / session problems come back as { ok: false, data: { error } }
    async (path: string, init: RequestInit = {}) => {
      try {
        const headers = await getHeaders();
        if (!headers) return { ok: false, data: { error: 'Session expired. Please log in again.' } };
        const res = await fetch(`${BASE_URL}${path}`, { ...init, headers: { ...headers, ...(init.headers || {}) } });
        const data = await res.json().catch(() => ({}));
        return { ok: res.ok, data };
      } catch {
        return { ok: false, data: { error: 'Cannot reach the server. Check your connection and try again.' } };
      }
    },
    [getHeaders]
  );

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    (async () => {
      const r = await api('/api/auth/profile/');
      if (r.ok && r.data?.user && !r.data.user.is_admin) {
        setAuthorized(false);
        Alert.alert('Admins only', 'Your account does not have access to the admin console.');
        switchToUser();
        return;
      }
      setAuthorized(true);
      rememberConsole('admin');
    })();
  }, [api]);

  // ─── data loading ─────────────────────────────────────
  const fetchBasics = useCallback(async () => {
    try {
      const [s, l, p, pc] = await Promise.all([
        api('/api/admin/dashboard/'),
        api('/api/admin/draw-status/'),
        api('/api/admin/payment-requests/?status=pending'),
        api('/api/admin/prize-config/'),
      ]);
      if (s.ok) setStats(s.data);
      if (l.ok) setDraw(l.data);
      if (p.ok) setPendingCount(p.data?.count ?? (p.data?.results || []).length);
      if (pc.ok && pc.data?.today_prize_pool !== undefined) setTodayPrize(Number(pc.data.today_prize_pool));
    } catch (e) {
      console.log('basics', e);
    }
  }, [api]);

  const fetchSection = useCallback(async () => {
    setLoading(true);
    try {
      const q = encodeURIComponent(debounced);
      switch (active) {
        case 'stats': {
          const r = await api(`/api/admin/all-picks/?date=${ymd(new Date())}`);
          if (r.ok) setPicks(r.data);
          break;
        }
        case 'picks': {
          const r = await api(`/api/admin/all-picks/?date=${pickDate}`);
          if (r.ok) setPicks(r.data);
          break;
        }
        case 'dailywinners': {
          const status = winnerFilter === 'all' ? '' : winnerFilter;
          const r = await api(`/api/admin/daily-winners/?search=${q}&status=${status}`);
          if (r.ok) setDailyWinners(r.data?.results || { winners: [] });
          break;
        }
        case 'userwallets': {
          const r = await api(`/api/admin/users-wallets/?search=${q}`);
          if (r.ok) setWalletData(r.data);
          break;
        }
        case 'prizeconfig': {
          const r = await api('/api/admin/prize-config/');
          if (r.ok) {
            setPrizePool(String(r.data?.today_prize_pool ?? ''));
            setTodayPrize(Number(r.data?.today_prize_pool ?? 0));
          }
          break;
        }
        case 'luckynumbers': {
          const r = await api('/api/admin/lucky-number-history/');
          if (r.ok) setLuckyHistory(Array.isArray(r.data) ? r.data : []);
          break;
        }
        case 'paymentrequests': {
          const status = payFilter === 'all' ? '' : payFilter;
          const r = await api(`/api/admin/payment-requests/?search=${q}&status=${status}`);
          if (r.ok) setPayments(r.data?.results || []);
          break;
        }
      }
    } catch (e: any) {
      if (e?.message !== 'SESSION_EXPIRED') console.log('section', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [active, api, debounced, pickDate, winnerFilter, payFilter]);

  useEffect(() => {
    fetchBasics();
  }, [fetchBasics]);
  useEffect(() => {
    fetchSection();
  }, [fetchSection]);

  const refreshAll = () => {
    setRefreshing(true);
    fetchBasics();
    fetchSection();
  };

  // ─── navigation ───────────────────────────────────────
  const openSidebar = () => {
    setSidebarOpen(true);
    Animated.timing(slide, { toValue: 0, duration: 260, useNativeDriver: true }).start();
  };
  const closeSidebar = () => {
    Animated.timing(slide, { toValue: -SIDEBAR_W, duration: 220, useNativeDriver: true }).start(() => setSidebarOpen(false));
  };
  const go = (key: SectionKey) => {
    setSearch('');
    setDebounced('');
    setSelectedNumber(null);
    setActive(key);
    closeSidebar();
  };

  const logout = () =>
    Alert.alert('Log out', 'Sign out of the admin console?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          try {
            const access = await AuthService.getValidAccessToken();
            const refresh = await AuthService.getRefreshToken();
            if (access && refresh) {
              await fetch(`${BASE_URL}/api/auth/logout/`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ refresh }),
              });
            }
          } catch {}
          await AuthService.logout();
          router.replace('/auth/login');
        },
      },
    ]);

  // ─── actions ──────────────────────────────────────────
  const approve = (item: any) =>
    Alert.alert('Approve payout', `Approve ${inr(item.amount, 2)} for ${item.user_name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Approve',
        onPress: async () => {
          setBusyId(item.id);
          const r = await api('/api/admin/payment-requests/', { method: 'POST', body: JSON.stringify({ id: item.id, action: 'approve' }) }).catch(() => ({ ok: false, data: {} }));
          setBusyId(null);
          if (r.ok) {
            fetchSection();
            fetchBasics();
          } else Alert.alert('Error', r.data?.error || 'Could not approve');
        },
      },
    ]);

  const submitReject = async () => {
    if (!rejectReason.trim()) return Alert.alert('Reason required', 'Tell the user why the request was rejected.');
    setRejecting(true);
    try {
      const r = await api(`/api/admin/withdrawal/${rejectFor.id}/reject/`, { method: 'POST', body: JSON.stringify({ reason: rejectReason.trim() }) });
      if (r.ok) {
        setRejectFor(null);
        setRejectReason('');
        fetchSection();
        fetchBasics();
        Alert.alert('Request rejected', 'The amount was returned to the wallet and the user was emailed.');
      } else Alert.alert('Error', r.data?.error || 'Failed to reject');
    } catch {
      Alert.alert('Network error');
    } finally {
      setRejecting(false);
    }
  };

  const savePrize = async () => {
    const amount = parseFloat(prizePool);
    if (isNaN(amount) || amount <= 0) return Alert.alert('Invalid amount', 'Enter a prize pool greater than 0.');
    setSavingPrize(true);
    try {
      const r = await api('/api/admin/prize-config/', { method: 'POST', body: JSON.stringify({ amount }) });
      if (r.ok) {
        setTodayPrize(Number(r.data.prize_pool ?? amount));
        Alert.alert('Prize pool updated', `Today’s prize pool is ${inr(r.data.prize_pool ?? amount)}`);
      } else Alert.alert('Error', r.data?.error || 'Could not update');
    } catch {
      Alert.alert('Network error');
    } finally {
      setSavingPrize(false);
    }
  };

  // ─── derived ──────────────────────────────────────────
  const numberCounts = useMemo(() => {
    const m: Record<number, any> = {};
    (picks?.number_summary || []).forEach((n: any) => (m[n.picked_number] = n));
    return m;
  }, [picks]);
  const maxCount = useMemo(() => Math.max(1, ...Object.values(numberCounts).map((n: any) => n.users_count || 0)), [numberCounts]);

  // ─── sections ─────────────────────────────────────────
  const statGrid = (
    <View style={[styles.statGrid, wide && { flexWrap: 'nowrap' }]}>
      <StatTile style={styles.statCell} label="Users" value={Number(stats.total_users || 0).toLocaleString('en-IN')} icon="people" colors={['#F5365C', '#F56036']} />
      <StatTile style={styles.statCell} label="Today’s picks" value={Number(stats.today_picks || 0).toLocaleString('en-IN')} icon="today" colors={['#FB6340', '#FBB140']} />
      <StatTile style={styles.statCell} label="Total picks" value={Number(stats.total_picks || 0).toLocaleString('en-IN')} icon="locate" colors={['#2DCE89', '#2DCECC']} />
      <StatTile style={styles.statCell} label="Winners" value={Number(stats.total_winners || 0).toLocaleString('en-IN')} icon="trophy" colors={['#11CDEF', '#1171EF']} />
    </View>
  );

  const renderOverview = () => (
    <>
      <AdminCard>
        <CardHeader icon="cash-outline" tone="success" title="Total prizes distributed" subtitle="All-time winnings credited to users" />
        <Text style={styles.bigMoney}>{inr(stats.total_prize_distributed, 2)}</Text>
      </AdminCard>

      <SectionLabel title="Live now" />
      <AdminCard>
        <View style={styles.kvRow}>
          <KeyValue label="Active now" value={Number(stats.active_now || 0).toLocaleString('en-IN')} valueColor={A.greenDark} />
          <KeyValue label="Logged in" value={Number(stats.logged_in_users || 0).toLocaleString('en-IN')} />
          <KeyValue label="Visitors today" value={Number(stats.today_visitors || 0).toLocaleString('en-IN')} />
        </View>
        <Pressable onPress={() => go('live')} style={styles.drawHint}>
          <Ionicons name="analytics-outline" size={16} color={A.indigo} />
          <Text style={styles.drawHintText}>See who’s online and the daily visitors chart</Text>
          <Ionicons name="chevron-forward" size={16} color={A.indigo} />
        </Pressable>
      </AdminCard>

      <SectionLabel title="Today’s draw" />
      <AdminCard>
        <View style={styles.kvRow}>
          <KeyValue label="Prize pool" value={todayPrize !== null ? inr(todayPrize) : '—'} valueColor={A.greenDark} />
          <KeyValue label="Picks today" value={String(stats.today_picks ?? 0)} />
          <KeyValue label="Status" value={draw?.status === 'announced' ? `#${draw.winning_number}` : draw?.winning_number ? 'Number set' : 'Pending'} valueColor={draw?.status === 'announced' ? A.greenDark : A.orange} />
        </View>
        <Pressable onPress={() => go('setwinner')} style={styles.drawHint}>
          <Ionicons name={draw?.status === 'announced' ? 'checkmark-circle' : 'time-outline'} size={16} color={A.indigo} />
          <Text style={styles.drawHintText}>
            {draw?.status === 'announced'
              ? `Announced ${draw.announced_by === 'auto' ? 'automatically' : 'by admin'} · ${draw.total_winners} winner(s)`
              : draw?.winning_number
                ? 'Number set — announce it manually (no automatic draw today)'
                : `Automatic draw at ${draw?.auto_announce_at ? tf.clock(new Date(draw.auto_announce_at)) : tf.clock('17:05')} if no number is set`}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={A.indigo} />
        </Pressable>
      </AdminCard>

      <SectionLabel title="Quick actions" />
      <View style={styles.quickGrid}>
        <QuickAction icon="dice" label="Set winner" colors={['#5E72E4', '#825EE4']} onPress={() => go('setwinner')} />
        <QuickAction icon="megaphone" label="Announce" colors={['#FB6340', '#FBB140']} onPress={() => go('setwinner')} />
        <QuickAction icon="card" label="Payouts" colors={['#2DCE89', '#2DCECC']} badge={pendingCount} onPress={() => go('paymentrequests')} />
        <QuickAction icon="gift" label="Prize pool" colors={['#11CDEF', '#1171EF']} onPress={() => go('prizeconfig')} />
      </View>
      <View style={[styles.quickGrid, { marginTop: 10 }]}>
        <QuickAction icon="people" label="Users" colors={['#F5365C', '#F56036']} onPress={() => go('users')} />
        <QuickAction icon="git-network" label="Referrals" colors={['#172B4D', '#1A174D']} onPress={() => go('referrals')} />
        <QuickAction icon="wallet" label="Wallets" colors={['#2DCE89', '#1AAE6F']} onPress={() => go('userwallets')} />
        <QuickAction icon="ribbon" label="Results" colors={['#FFD600', '#FBB140']} onPress={() => go('results')} />
      </View>

      <SectionLabel title="Latest picks today" right={<Pressable onPress={() => go('picks')}><Text style={styles.link}>View all</Text></Pressable>} />
      {loading ? (
        <SkeletonList rows={3} />
      ) : (picks?.user_picks || []).length === 0 ? (
        <AdminCard><EmptyState icon="locate-outline" title="No picks yet today" text="Picks appear here as users play." /></AdminCard>
      ) : (
        <AdminCard padded={false}>
          {picks.user_picks.slice(0, 6).map((p: any, i: number, arr: any[]) => (
            <PickRow key={p.id ?? i} p={p} last={i === arr.length - 1} />
          ))}
        </AdminCard>
      )}
    </>
  );

  const renderPicks = () => {
    const sel = selectedNumber !== null ? numberCounts[selectedNumber] : null;
    return (
      <>
        <View style={styles.dateBar}>
          <Pressable style={styles.dateBtn} onPress={() => { setSelectedNumber(null); setPickDate((d) => shiftDay(d, -1)); }}>
            <Feather name="chevron-left" size={20} color={A.title} />
          </Pressable>
          <View style={styles.dateCenter}>
            <Text style={styles.dateText}>{prettyDate(pickDate)}</Text>
            {pickDate !== ymd(new Date()) ? (
              <Pressable onPress={() => { setSelectedNumber(null); setPickDate(ymd(new Date())); }}>
                <Text style={styles.link}>Jump to today</Text>
              </Pressable>
            ) : <Text style={styles.dateSub}>Today</Text>}
          </View>
          <Pressable
            style={[styles.dateBtn, pickDate >= ymd(new Date()) && { opacity: 0.35 }]}
            disabled={pickDate >= ymd(new Date())}
            onPress={() => { setSelectedNumber(null); setPickDate((d) => shiftDay(d, 1)); }}
          >
            <Feather name="chevron-right" size={20} color={A.title} />
          </Pressable>
        </View>

        <View style={styles.exportRow}>
          <Pressable
            disabled={dayExporting}
            onPress={async () => {
              setDayExporting(true);
              try {
                const msg = await downloadPicksExcel(api, pickDate, pickDate);
                if (msg) Alert.alert('Download started', msg);
              } finally {
                setDayExporting(false);
              }
            }}
            style={({ pressed }) => [styles.exportBtn, { flex: 1.25 }, pressed && { opacity: 0.8 }]}
            accessibilityLabel={`Download picks for ${prettyDate(pickDate)} as Excel`}>
            <View style={styles.exportIcon}>
              {dayExporting ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Ionicons name="download" size={19} color="#FFFFFF" />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.exportTitle}>Download this day</Text>
              <Text style={styles.exportSub} numberOfLines={1}>{shortDay(pickDate)} · Excel</Text>
            </View>
          </Pressable>
          <Pressable onPress={() => setExportOpen(true)} style={({ pressed }) => [styles.exportBtn, { flex: 1 }, pressed && { opacity: 0.8 }]} accessibilityLabel="Export picks for a date range">
            <View style={[styles.exportIcon, { backgroundColor: A.indigo }]}><Ionicons name="calendar" size={18} color="#FFFFFF" /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.exportTitle}>Date range</Text>
              <Text style={styles.exportSub} numberOfLines={1}>Choose dates</Text>
            </View>
          </Pressable>
        </View>
        <PicksExportSheet visible={exportOpen} onClose={() => setExportOpen(false)} api={api} initialDate={pickDate} />

        {loading ? (
          <SkeletonList rows={4} />
        ) : !picks ? (
          <AdminCard><EmptyState icon="cloud-offline-outline" title="Couldn’t load picks" /></AdminCard>
        ) : (
          <>
            <View style={styles.statGrid}>
              <StatTile style={styles.statCell} label="Picks" value={String(picks.total_picks ?? 0)} icon="locate" colors={['#5E72E4', '#825EE4']} />
              <StatTile style={styles.statCell} label="Unique numbers" value={String(picks.total_numbers ?? 0)} icon="grid" colors={['#FB6340', '#FBB140']} />
            </View>

            <SectionLabel title="Number heatmap" right={<Text style={styles.hintSmall}>tap a number</Text>} />
            <AdminCard>
              <View style={styles.heat}>
                {Array.from({ length: 99 }, (_, i) => i + 1).map((n) => {
                  const c = numberCounts[n]?.users_count || 0;
                  const alpha = c ? 0.18 + 0.82 * (c / maxCount) : 0;
                  const isSel = selectedNumber === n;
                  return (
                    <Pressable
                      key={n}
                      onPress={() => setSelectedNumber(c ? (isSel ? null : n) : null)}
                      style={[
                        styles.heatCell,
                        { backgroundColor: c ? `rgba(94,114,228,${alpha})` : A.soft },
                        isSel && { borderWidth: 2, borderColor: A.orange },
                      ]}
                    >
                      <Text style={[styles.heatNum, { color: alpha > 0.55 ? '#FFFFFF' : c ? A.title : '#ADB5BD' }]}>{n}</Text>
                      {c ? <Text style={[styles.heatCount, { color: alpha > 0.55 ? 'rgba(255,255,255,0.85)' : A.muted }]}>{c}</Text> : null}
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.legend}>
                <Text style={styles.hintSmall}>Fewer</Text>
                {[0.2, 0.45, 0.7, 1].map((a) => <View key={a} style={[styles.legendSwatch, { backgroundColor: `rgba(94,114,228,${a})` }]} />)}
                <Text style={styles.hintSmall}>More</Text>
              </View>
            </AdminCard>

            {sel ? (
              <>
                <SectionLabel title={`Picked #${selectedNumber} · ${sel.users_count} user(s)`} />
                <AdminCard padded={false}>
                  {sel.users.map((u: any, i: number) => <PickRow key={u.id ?? i} p={u} last={i === sel.users.length - 1} />)}
                </AdminCard>
              </>
            ) : null}

            <SectionLabel title={`All picks (${(picks.user_picks || []).length})`} />
            {(picks.user_picks || []).length === 0 ? (
              <AdminCard><EmptyState icon="locate-outline" title="No picks on this day" /></AdminCard>
            ) : (
              <AdminCard padded={false}>
                {picks.user_picks.map((p: any, i: number) => <PickRow key={p.id ?? i} p={p} last={i === picks.user_picks.length - 1} />)}
              </AdminCard>
            )}
          </>
        )}
      </>
    );
  };

  const renderWinners = () => (
    <>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search winner by name or username" />
      <View style={{ height: 10 }} />
      <Segmented
        value={winnerFilter}
        onChange={setWinnerFilter}
        options={[{ key: 'all', label: 'All' }, { key: 'paid', label: 'Credited' }, { key: 'pending', label: 'Not credited' }]}
      />
      <View style={[styles.statGrid, { marginTop: 14 }]}>
        <StatTile style={styles.statCell} label="Winners" value={String(dailyWinners.total_winners ?? 0)} icon="trophy" colors={['#FB6340', '#FBB140']} />
        <StatTile style={styles.statCell} label="Prize total" value={inr(dailyWinners.total_prize_distributed)} icon="cash" colors={['#2DCE89', '#2DCECC']} />
      </View>
      <View style={{ height: 14 }} />
      {loading ? (
        <SkeletonList />
      ) : (dailyWinners.winners || []).length === 0 ? (
        <AdminCard><EmptyState icon="trophy-outline" title="No winners found" text="Try another filter or search." tone="warning" /></AdminCard>
      ) : (
        <AdminCard padded={false}>
          {dailyWinners.winners.map((w: any, i: number) => (
            <View key={w.id ?? i} style={[as.row, i < dailyWinners.winners.length - 1 && as.divider]}>
              <View style={styles.numBadge}><Text style={styles.numBadgeText}>{w.winning_number}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={as.name} numberOfLines={1}>{w.user_name}</Text>
                <Text style={as.meta} numberOfLines={1}>@{w.username} · {w.result_date}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={[as.amount, { color: A.greenDark }]}>{inr(w.prize_amount, 2)}</Text>
                <StatusBadge status={w.credited ? 'credited' : 'uncredited'} />
              </View>
            </View>
          ))}
        </AdminCard>
      )}
    </>
  );

  const renderHistory = () =>
    loading ? (
      <SkeletonList />
    ) : luckyHistory.length === 0 ? (
      <AdminCard><EmptyState icon="calendar-outline" title="No draws announced yet" /></AdminCard>
    ) : (
      <AdminCard padded={false}>
        {luckyHistory.map((h, i) => (
          <View key={i} style={[as.row, i < luckyHistory.length - 1 && as.divider]}>
            <LinearGradient colors={['#5E72E4', '#825EE4']} style={styles.historyBall}>
              <Text style={styles.historyBallText}>{h.winning_number}</Text>
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={as.name}>{h.date}</Text>
              <Text style={as.meta}>{h.total_winners} winner(s)</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={as.amount}>{inr(h.prize_pool)}</Text>
              <Text style={as.meta}>prize pool</Text>
            </View>
          </View>
        ))}
      </AdminCard>
    );

  const renderPayments = () => (
    <>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search by name or username" />
      <View style={{ height: 10 }} />
      <Segmented
        value={payFilter}
        onChange={setPayFilter}
        options={[
          { key: 'pending', label: 'Pending', count: pendingCount },
          { key: 'approved', label: 'Approved' },
          { key: 'paid', label: 'Paid' },
          { key: 'rejected', label: 'Rejected' },
          { key: 'all', label: 'All' },
        ]}
      />
      <View style={{ height: 14 }} />
      {loading ? (
        <SkeletonList />
      ) : payments.length === 0 ? (
        <AdminCard><EmptyState icon="card-outline" title="No requests here" text={payFilter === 'pending' ? 'All caught up — nothing waiting for review.' : 'Try another filter.'} tone="success" /></AdminCard>
      ) : (
        payments.map((p) => (
          <AdminCard key={p.id} style={{ marginBottom: 12 }}>
            <View style={styles.payHead}>
              <Initials name={p.user_name} size={44} tone={p.status === 'rejected' ? 'danger' : 'primary'} />
              <View style={{ flex: 1 }}>
                <Text style={as.name} numberOfLines={1}>{p.user_name}</Text>
                <Text style={as.meta} numberOfLines={1}>@{p.user_username} · {shortDateTime(p.created_at)}</Text>
              </View>
              <StatusBadge status={p.status} />
            </View>

            <View style={styles.payBody}>
              <KeyValue label="Amount" value={inr(p.amount, 2)} valueColor={A.title} />
              <KeyValue label="Wallet now" value={p.wallet_balance !== undefined ? inr(p.wallet_balance, 2) : '—'} />
              <Pressable style={{ flex: 1 }} onPress={() => setUpiFor(p)}>
                <Text style={styles.kvLabelLink}>UPI</Text>
                <Text style={styles.upiLink} numberOfLines={1}>{p.upi_id || 'Not set'}</Text>
              </Pressable>
            </View>

            <View style={styles.payActions}>
              <Btn small variant="outline" tone="info" title="UPI details" icon="qr-code-outline" onPress={() => setUpiFor(p)} style={{ flex: 1 }} />
              {p.status === 'pending' && (
                <>
                  <Btn small variant="soft" tone="danger" title="Reject" icon="close-circle-outline" onPress={() => { setRejectReason(''); setRejectFor(p); }} style={{ flex: 1 }} />
                  <Btn small tone="success" title="Approve" icon="checkmark-circle-outline" loading={busyId === p.id} onPress={() => approve(p)} style={{ flex: 1 }} />
                </>
              )}
              {p.status === 'approved' && (
                <Btn small tone="primary" title="Pay & upload proof" icon="cloud-upload-outline" onPress={() => setProofFor(p)} style={{ flex: 2 }} />
              )}
            </View>
          </AdminCard>
        ))
      )}
    </>
  );

  const renderWallets = () => (
    <>
      <AdminCard style={{ marginBottom: 12 }}>
        <View style={styles.kvRow}>
          <KeyValue label="Total in wallets" value={inr(walletData.total_wallet_amount, 2)} valueColor={A.greenDark} />
          <KeyValue label="Users" value={String(walletData.total_users ?? (walletData.users || []).length)} />
        </View>
      </AdminCard>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search by name, username or email" />
      <View style={{ height: 12 }} />
      {loading ? (
        <SkeletonList />
      ) : (walletData.users || []).length === 0 ? (
        <AdminCard><EmptyState icon="wallet-outline" title="No users found" /></AdminCard>
      ) : (
        <AdminCard padded={false}>
          {walletData.users.map((u: any, i: number) => (
            <View key={u.id ?? i} style={[styles.walletRow, i < walletData.users.length - 1 && as.divider]}>
              <View style={styles.walletTop}>
                <Initials name={u.first_name || u.username} size={40} tone="info" />
                <View style={{ flex: 1 }}>
                  <Text style={as.name} numberOfLines={1}>{u.first_name || u.username}</Text>
                  <Text style={as.meta} numberOfLines={1}>@{u.username}{u.email ? ` · ${u.email}` : ''}</Text>
                </View>
                <Text style={[as.amount, { color: A.greenDark }]}>{inr(u.wallet_balance, 2)}</Text>
              </View>
              <View style={styles.walletStats}>
                <MiniStat label="Earned" value={inr(u.total_earnings)} />
                <MiniStat label="Withdrawn" value={inr(u.total_withdrawn)} />
                <MiniStat label="Referrals" value={String(u.referral_count ?? 0)} />
              </View>
            </View>
          ))}
        </AdminCard>
      )}
    </>
  );

  const renderPrize = () => (
    <AdminCard>
      <CardHeader icon="gift-outline" tone="success" title="Today’s prize pool" subtitle="Shared equally between today’s winners" />
      <Text style={styles.bigMoney}>{todayPrize !== null ? inr(todayPrize) : '—'}</Text>
      <Text style={[styles.hint, { marginTop: 14 }]}>New amount</Text>
      <View style={styles.moneyInputWrap}>
        <Text style={styles.rupee}>₹</Text>
        <TextInput
          style={styles.moneyInput}
          keyboardType="decimal-pad"
          value={prizePool}
          onChangeText={(t) => setPrizePool(t.replace(/[^\d.]/g, ''))}
          placeholder="15000"
          placeholderTextColor="#CED4DA"
        />
      </View>
      <View style={styles.chips}>
        {PRIZE_PRESETS.map((v) => (
          <Pressable key={v} onPress={() => setPrizePool(String(v))} style={[styles.presetChip, prizePool === String(v) && styles.numChipActive]}>
            <Text style={[styles.presetText, prizePool === String(v) && { color: '#FFFFFF' }]}>{inr(v)}</Text>
          </Pressable>
        ))}
      </View>
      <Btn title="Update prize pool" icon="save-outline" tone="success" onPress={savePrize} loading={savingPrize} style={{ marginTop: 16 }} />
    </AdminCard>
  );

  const content = () => {
    switch (active) {
      case 'stats': return renderOverview();
      case 'live':
        return (
          <>
            <LiveUsers api={api} onOpenUser={setActivityUser} />
            <UserDetailSheet visible={activityUser !== null} userId={activityUser} onClose={() => setActivityUser(null)} api={api} onChanged={fetchBasics} />
          </>
        );
      case 'setwinner': return <DrawControl api={api} onChanged={fetchBasics} />;
      case 'results': return <DailyResults api={api} onChanged={fetchBasics} />;
      case 'games': return <GamesSection api={api} />;
      case 'settings': return <AdminSettings api={api} />;
      case 'audit': return <AuditLog api={api} />;
      case 'activity':
        return (
          <>
            <ActivityFeed api={api} onOpenUser={setActivityUser} />
            <SectionLabel title="Maintenance" />
            <CleanupCard api={api} />
            <UserDetailSheet visible={activityUser !== null} userId={activityUser} onClose={() => setActivityUser(null)} api={api} onChanged={fetchBasics} />
          </>
        );
      case 'picks': return renderPicks();
      case 'dailywinners': return renderWinners();
      case 'luckynumbers': return renderHistory();
      case 'paymentrequests': return renderPayments();
      case 'userwallets': return renderWallets();
      case 'prizeconfig': return renderPrize();
      case 'users': return <UsersSection api={api} onChanged={fetchBasics} />;
      case 'referrals': return <ReferralsSection api={api} onChanged={fetchBasics} />;
    }
  };

  // ─── render ───────────────────────────────────────────
  if (authorized !== true) {
    return (
      <LinearGradient colors={['#5E72E4', '#825EE4']} style={styles.gate}>
        <LogoImage size={64} />
        <Text style={styles.gateText}>{authorized === false ? 'Admins only' : 'Checking access…'}</Text>
      </LinearGradient>
    );
  }

  return (
    <View style={styles.page}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshAll} tintColor="#FFFFFF" colors={[A.indigo]} />}
      >
        {/* Argon gradient header */}
        <LinearGradient colors={['#5E72E4', '#825EE4']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <View style={[styles.circle, { width: 220, height: 220, right: -70, top: -60 }]} />
          <View style={[styles.circle, { width: 120, height: 120, left: -40, bottom: -30 }]} />
          <View style={styles.headerBar}>
            <Pressable onPress={openSidebar} style={styles.headerBtn} accessibilityLabel="Open menu">
              <Feather name="menu" size={20} color="#FFFFFF" />
              {pendingCount > 0 ? <View style={styles.dot} /> : null}
            </Pressable>
            <View style={styles.headerBrand}>
              <LogoImage size={24} />
              <Text style={styles.headerBrandText}>Roz Pick Admin</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={switchToUser} style={styles.switchBtn} accessibilityLabel="Switch to user app">
                <Feather name="repeat" size={14} color={A.indigo} />
                <Text style={styles.switchText}>User app</Text>
              </Pressable>
              <Pressable onPress={refreshAll} style={styles.headerBtn} accessibilityLabel="Refresh">
                <Feather name="refresh-cw" size={18} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
          <Text style={styles.headerTitle}>{section.label}</Text>
          <Text style={styles.headerSub}>{section.subtitle}</Text>

          {/* section tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {NAV_FLAT.map((n) => (
              <Pressable key={n.key} onPress={() => go(n.key)} style={[styles.tab, active === n.key && styles.tabActive]}>
                <Ionicons name={n.icon as any} size={14} color={active === n.key ? A.indigo : '#FFFFFF'} />
                <Text style={[styles.tabText, active === n.key && { color: A.indigo }]}>{n.label}</Text>
                {n.key === 'paymentrequests' && pendingCount > 0 ? (
                  <View style={styles.tabBadge}><Text style={styles.tabBadgeText}>{pendingCount}</Text></View>
                ) : null}
              </Pressable>
            ))}
          </ScrollView>
        </LinearGradient>

        <View style={[styles.body, active === 'stats' && { marginTop: -46 }]}>
          {active === 'stats' ? statGrid : null}
          {content()}
        </View>
      </ScrollView>

      {/* ── Sidebar ── */}
      {sidebarOpen && (
        <>
          <Pressable style={styles.scrim} onPress={closeSidebar} />
          <Animated.View style={[styles.sidebar, { transform: [{ translateX: slide }] }]}>
            <LinearGradient colors={['#172B4D', '#1A174D']} style={[StyleSheet.absoluteFill]} />
            <ScrollView contentContainerStyle={{ paddingTop: insets.top + 18, paddingBottom: insets.bottom + 20, paddingHorizontal: 16 }}>
              <View style={styles.sideBrand}>
                <LogoImage size={38} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.sideTitle}>Roz Pick</Text>
                  <Text style={styles.sideSub}>Admin console</Text>
                </View>
                <Pressable onPress={closeSidebar} hitSlop={10} style={styles.sideClose}>
                  <Feather name="x" size={18} color="rgba(255,255,255,0.8)" />
                </Pressable>
              </View>

              {NAV.map((g) => (
                <View key={g.group} style={{ marginTop: 18 }}>
                  <Text style={styles.sideGroup}>{g.group}</Text>
                  {g.items.map((n) => {
                    const on = active === n.key;
                    return (
                      <Pressable key={n.key} onPress={() => go(n.key)} style={[styles.sideItem, on && styles.sideItemOn]}>
                        <Ionicons name={n.icon as any} size={19} color={on ? A.indigo : 'rgba(255,255,255,0.78)'} />
                        <Text style={[styles.sideLabel, on && { color: A.title }]}>{n.label}</Text>
                        {n.key === 'paymentrequests' && pendingCount > 0 ? (
                          <View style={styles.sideBadge}><Text style={styles.sideBadgeText}>{pendingCount}</Text></View>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              ))}

              <View style={styles.sideFooter}>
                <Pressable onPress={switchToUser} style={styles.sideItem}>
                  <Ionicons name="swap-horizontal-outline" size={19} color="rgba(255,255,255,0.78)" />
                  <Text style={styles.sideLabel}>Switch to user app</Text>
                </Pressable>
                <Pressable onPress={logout} style={styles.sideItem}>
                  <Ionicons name="log-out-outline" size={19} color="#FF8FA3" />
                  <Text style={[styles.sideLabel, { color: '#FF8FA3' }]}>Log out</Text>
                </Pressable>
              </View>
            </ScrollView>
          </Animated.View>
        </>
      )}

      {/* ── Reject (works on Android, unlike Alert.prompt) ── */}
      <Modal visible={!!rejectFor} transparent animationType="fade" onRequestClose={() => setRejectFor(null)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.dialog}>
            <IconShapeView icon="close-circle" tone="danger" size={58} round />
            <Text style={styles.dialogTitle}>Reject payout</Text>
            {rejectFor ? <Text style={styles.dialogText}>{inr(rejectFor.amount, 2)} for {rejectFor.user_name}. The amount returns to their wallet and they get an email with your reason.</Text> : null}
            <View style={[styles.chips, { justifyContent: 'center' }]}>
              {REJECT_REASONS.map((r) => (
                <Pressable key={r} onPress={() => setRejectReason(r)} style={[styles.presetChip, rejectReason === r && { backgroundColor: A.red, borderColor: A.red }]}>
                  <Text style={[styles.presetText, rejectReason === r && { color: '#FFFFFF' }]}>{r}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              style={styles.reasonInput}
              placeholder="Reason shown to the user"
              placeholderTextColor="#ADB5BD"
              value={rejectReason}
              onChangeText={setRejectReason}
              multiline
            />
            <View style={styles.dialogBtns}>
              <Btn title="Cancel" variant="outline" tone="default" onPress={() => setRejectFor(null)} style={{ flex: 1 }} />
              <Btn title="Reject" tone="danger" icon="close" onPress={submitReject} loading={rejecting} style={{ flex: 1 }} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── UPI details ── */}
      <Modal visible={!!upiFor} transparent animationType="fade" onRequestClose={() => setUpiFor(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.dialog}>
            <IconShapeView icon="qr-code" tone="info" size={58} round />
            <Text style={styles.dialogTitle}>{upiFor?.user_name}</Text>
            <Text style={styles.upiBig} selectable>{upiFor?.upi_id || 'No UPI ID provided'}</Text>
            {upiFor?.upi_scanner_url ? (
              <Image source={{ uri: upiFor.upi_scanner_url }} style={styles.qr} resizeMode="contain" />
            ) : (
              <Text style={styles.dialogText}>No QR code uploaded</Text>
            )}
            <Btn title="Close" variant="outline" tone="default" onPress={() => setUpiFor(null)} style={{ alignSelf: 'stretch', marginTop: 16 }} />
          </View>
        </View>
      </Modal>

      <PaymentProofModal
        visible={!!proofFor}
        withdrawal={proofFor}
        onClose={() => setProofFor(null)}
        onSuccess={() => {
          fetchSection();
          fetchBasics();
        }}
      />
    </View>
  );
}

// ─── small pieces ─────────────────────────────────────────
function QuickAction({ icon, label, colors, onPress, badge }: { icon: string; label: string; colors: [string, string]; onPress: () => void; badge?: number }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.quick, pressed && { opacity: 0.85 }]}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.quickIcon}>
        <Ionicons name={icon as any} size={22} color="#FFFFFF" />
      </LinearGradient>
      <Text style={styles.quickLabel} numberOfLines={1}>{label}</Text>
      {badge ? <View style={styles.quickBadge}><Text style={styles.tabBadgeText}>{badge}</Text></View> : null}
    </Pressable>
  );
}

function PickRow({ p, last }: { p: any; last?: boolean }) {
  return (
    <View style={[as.row, !last && as.divider]}>
      <View style={[styles.numBadge, p.is_winner && { backgroundColor: 'rgba(45,206,137,0.15)' }]}>
        <Text style={[styles.numBadgeText, p.is_winner && { color: A.greenDark }]}>{p.picked_number}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={as.name} numberOfLines={1}>{p.username}</Text>
        {p.submitted_at ? <Text style={as.meta}>{p.submitted_at}</Text> : null}
      </View>
      {p.is_winner ? (
        <View style={{ alignItems: 'flex-end', gap: 3 }}>
          <Badge label="Winner" tone="success" icon="trophy" />
          <Text style={[as.meta, { color: A.greenDark, fontWeight: '800' }]}>{inr(p.prize_amount, 2)}</Text>
        </View>
      ) : null}
    </View>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.mini}>
      <Text style={styles.miniLabel}>{label}</Text>
      <Text style={styles.miniValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

// ─── styles ───────────────────────────────────────────────
const styles = StyleSheet.create({
  exportRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  exportBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: '#CDEFE0' },
  exportIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: '#1A8F63', alignItems: 'center', justifyContent: 'center' },
  exportTitle: { color: A.title, fontSize: 14, fontWeight: '800' },
  exportSub: { color: A.muted, fontSize: 12, marginTop: 2 },
  page: { flex: 1, backgroundColor: A.page },

  header: { paddingHorizontal: 18, paddingBottom: 64, overflow: 'hidden' },
  circle: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.09)' },
  headerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerBtn: {
    width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
  },
  dot: { position: 'absolute', top: 8, right: 8, width: 9, height: 9, borderRadius: 5, backgroundColor: '#FB6340', borderWidth: 1.5, borderColor: '#FFFFFF' },
  headerBrand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switchBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 42, paddingHorizontal: 12, borderRadius: 13, backgroundColor: '#FFFFFF' },
  switchText: { color: A.indigo, fontWeight: '800', fontSize: 13 },
  gate: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  gateText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  headerBrandText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15, letterSpacing: 0.3 },
  headerTitle: { color: '#FFFFFF', fontSize: 28, fontWeight: '900', marginTop: 18, letterSpacing: -0.5 },
  headerSub: { color: 'rgba(255,255,255,0.82)', fontSize: 14, marginTop: 2 },
  tabs: { gap: 8, paddingTop: 16, paddingRight: 18 },
  tab: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)',
  },
  tabActive: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
  tabText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  tabBadge: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: '#FB6340', alignItems: 'center', justifyContent: 'center' },
  tabBadgeText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' },

  body: { paddingHorizontal: 16, marginTop: -40, width: '100%', maxWidth: 900, alignSelf: 'center' },

  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 14 },
  statCell: { flexGrow: 1, flexBasis: '45%' },

  drawHint: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: 'rgba(94,114,228,0.07)' },
  drawHintText: { flex: 1, color: A.indigo, fontWeight: '700', fontSize: 13 },
  bigMoney: { color: A.title, fontSize: 32, fontWeight: '900', letterSpacing: -0.5 },
  kvRow: { flexDirection: 'row', gap: 10 },
  hint: { color: A.text, fontSize: 13, fontWeight: '600', marginTop: 14, marginBottom: 8 },
  hintSmall: { color: A.muted, fontSize: 12, fontWeight: '600' },
  link: { color: A.indigo, fontWeight: '800', fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  numChip: { minWidth: 40, height: 36, borderRadius: 10, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(94,114,228,0.1)' },
  numChipActive: { backgroundColor: A.indigo, borderColor: A.indigo },
  numChipText: { color: A.indigo, fontWeight: '900', fontSize: 15 },

  quickGrid: { flexDirection: 'row', gap: 10 },
  quick: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 16, backgroundColor: '#FFFFFF', shadowColor: '#32325D', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  quickIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { color: A.title, fontWeight: '700', fontSize: 12, marginTop: 8 },
  quickBadge: { position: 'absolute', top: 8, right: 10, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: '#F5365C', alignItems: 'center', justifyContent: 'center' },

  numBadge: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(94,114,228,0.1)' },
  numBadgeText: { color: A.indigo, fontWeight: '900', fontSize: 16 },

  winnerInputWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 4, paddingVertical: 8, borderRadius: 16, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border },
  hash: { color: '#CED4DA', fontSize: 44, fontWeight: '900', marginRight: 4 },
  winnerInput: { color: A.title, fontSize: 64, fontWeight: '900', minWidth: 110, textAlign: 'center', letterSpacing: 2, paddingVertical: 0 },

  dateBar: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 10, marginBottom: 14, shadowColor: '#32325D', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  dateBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: A.soft },
  dateCenter: { flex: 1, alignItems: 'center' },
  dateText: { color: A.title, fontWeight: '800', fontSize: 15 },
  dateSub: { color: A.muted, fontSize: 12, fontWeight: '600' },

  heat: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  heatCell: { width: '9.1%', aspectRatio: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  heatNum: { fontSize: 12, fontWeight: '800' },
  heatCount: { fontSize: 8.5, fontWeight: '800', marginTop: -1 },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5, marginTop: 12 },
  legendSwatch: { width: 16, height: 10, borderRadius: 3 },

  historyBall: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  historyBallText: { color: '#FFFFFF', fontWeight: '900', fontSize: 17 },

  payHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  payBody: { flexDirection: 'row', gap: 10, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: A.divider },
  kvLabelLink: { color: A.muted, fontSize: 11.5, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  upiLink: { color: A.indigo, fontSize: 14, fontWeight: '800', marginTop: 2 },
  payActions: { flexDirection: 'row', gap: 8, marginTop: 14 },

  walletRow: { paddingVertical: 13, paddingHorizontal: 16 },
  walletTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  walletStats: { flexDirection: 'row', gap: 8, marginTop: 10, marginLeft: 52 },
  mini: { flex: 1, backgroundColor: A.soft, borderRadius: 10, paddingVertical: 7, paddingHorizontal: 9 },
  miniLabel: { color: A.muted, fontSize: 10.5, fontWeight: '700', textTransform: 'uppercase' },
  miniValue: { color: A.title, fontSize: 13, fontWeight: '800', marginTop: 1 },

  moneyInputWrap: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, borderRadius: 14, backgroundColor: A.soft, borderWidth: 1, borderColor: A.border, marginBottom: 10 },
  rupee: { color: A.muted, fontSize: 24, fontWeight: '800', marginRight: 6 },
  moneyInput: { flex: 1, color: A.title, fontSize: 26, fontWeight: '900', paddingVertical: 12 },
  presetChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: A.border, backgroundColor: '#FFFFFF' },
  presetText: { color: A.text, fontWeight: '800', fontSize: 13 },

  trash: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245,54,92,0.1)' },

  // sidebar
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15,30,61,0.5)' },
  sidebar: { position: 'absolute', top: 0, bottom: 0, left: 0, width: SIDEBAR_W, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 20, elevation: 24 },
  sideBrand: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  sideTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  sideSub: { color: 'rgba(255,255,255,0.6)', fontSize: 12.5 },
  sideClose: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  sideGroup: { color: 'rgba(255,255,255,0.45)', fontSize: 11, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 6, marginLeft: 8 },
  sideItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 12, borderRadius: 12, marginBottom: 2 },
  sideItemOn: { backgroundColor: '#FFFFFF' },
  sideLabel: { flex: 1, color: 'rgba(255,255,255,0.88)', fontSize: 14.5, fontWeight: '700' },
  sideBadge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: '#FB6340', alignItems: 'center', justifyContent: 'center' },
  sideBadgeText: { color: '#FFFFFF', fontWeight: '900', fontSize: 11.5 },
  sideFooter: { marginTop: 24, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },

  // dialogs
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,30,61,0.6)', justifyContent: 'center', padding: 20 },
  dialog: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 22, alignItems: 'center', width: '100%', maxWidth: 440, alignSelf: 'center' },
  dialogTitle: { color: A.title, fontSize: 19, fontWeight: '900', marginTop: 12, textAlign: 'center' },
  dialogText: { color: A.text, fontSize: 13.5, textAlign: 'center', marginTop: 6, marginBottom: 14, lineHeight: 19 },
  dialogBtns: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 4 },
  reasonInput: { alignSelf: 'stretch', minHeight: 76, textAlignVertical: 'top', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: A.border, backgroundColor: A.soft, color: A.title, fontSize: 14, marginTop: 12, marginBottom: 14 },
  upiBig: { color: A.title, fontSize: 18, fontWeight: '800', marginTop: 6 },
  qr: { width: 200, height: 200, marginTop: 14, borderRadius: 12, backgroundColor: A.soft },
});
