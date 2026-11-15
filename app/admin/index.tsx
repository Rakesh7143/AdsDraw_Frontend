// app/admin/index.tsx
import AuthService from '../../utils/auth';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Colors from '../../constants/colors';
import PaymentProofModal from './PaymentProofModal'; // ✅ existing import

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SIDEBAR_WIDTH = 260;
import { BASE_URL } from '@/constants/config';

export default function AdminDashboard() {
  // ----- State -----
  const [pickDate, setPickDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeSection, setActiveSection] = useState('stats');

  const [users, setUsers] = useState<any[]>([]);
  const [picks, setPicks] = useState<any>(null);
  const [stats, setStats] = useState<any>({});
  const [leastPick, setLeastPick] = useState<any>(null);
  const [winningNum, setWinningNum] = useState('');
  const [settingWinner, setSettingWinner] = useState(false);
  const [announcing, setAnnouncing] = useState(false);

  const [dailyWinners, setDailyWinners] = useState<any[]>([]);
  const [walletUsers, setWalletUsers] = useState<any[]>([]);
  const [prizePool, setPrizePool] = useState('15000');
  const [luckyHistory, setLuckyHistory] = useState<any[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<any[]>([]);
  const [totalWalletAmount, setTotalWalletAmount] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [announceModalVisible, setAnnounceModalVisible] = useState(false);

  // Existing payment proof states
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<any>(null);
  const [paymentProofModalVisible, setPaymentProofModalVisible] = useState(false);
  const [authHeaders, setAuthHeaders] = useState<any>(null);

  // 🔹 NEW: UPI detail modal states
  const [upiDetailModalVisible, setUpiDetailModalVisible] = useState(false);
  const [selectedUpiData, setSelectedUpiData] = useState<{
    upiId: string;
    upiScannerUrl: string | null;
  }>({ upiId: '', upiScannerUrl: null });

  // Sidebar animation
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sidebarAnim = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current;

  const toggleSidebar = () => {
    const toValue = sidebarOpen ? -SIDEBAR_WIDTH : 0;
    Animated.timing(sidebarAnim, { toValue, duration: 300, useNativeDriver: true }).start();
    setSidebarOpen(!sidebarOpen);
  };

  const closeSidebar = () => {
    if (sidebarOpen) {
      Animated.timing(sidebarAnim, { toValue: -SIDEBAR_WIDTH, duration: 250, useNativeDriver: true }).start();
      setSidebarOpen(false);
    }
  };

  // ----- Helpers -----
  const getAuthHeaders = async () => {
    const token = await AuthService.getValidAccessToken();

    if (!token) {
      await AuthService.logout();
      router.replace('/auth/login');
      return null;
    }

    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  };

  useEffect(() => {
    const initHeaders = async () => {
      const headers = await getAuthHeaders();
      setAuthHeaders(headers);
    };
    initHeaders();
  }, []);

  const handleLogout = async () => {
    try {
      const accessToken = await AuthService.getValidAccessToken();
      const refreshToken = await AuthService.getRefreshToken();

      if (accessToken && refreshToken) {
        await fetch(`${BASE_URL}/api/auth/logout/`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            refresh: refreshToken,
          }),
        });
      }
    } catch (err) {
      console.log('Logout API error:', err);
    } finally {
      await AuthService.logout();
      router.replace('/auth/login');
    }
  };

  // ----- Data Fetching -----
  const fetchBasicData = async () => {
    const headers = await getAuthHeaders();
    if (!headers) return;
    try {
      const [resStats, resLeast] = await Promise.all([
        fetch(`${BASE_URL}/api/admin/dashboard/`, { headers }),
        fetch(`${BASE_URL}/api/admin/least-picked/`, { headers }),
      ]);
      if (resStats.ok) setStats(await resStats.json());
      if (resLeast.ok) setLeastPick(await resLeast.json());
    } catch (err) {
      console.log(err);
    }
  };

  const fetchSectionData = useCallback(async () => {
    const headers = await getAuthHeaders();
    if (!headers) return;
    setLoading(true);
    try {
      switch (activeSection) {
        case 'users':
          const uRes = await fetch(`${BASE_URL}/api/admin/users/`, { headers });
          if (uRes.ok) setUsers(await uRes.json());
          break;
        case 'picks':
          {
            const pRes = await fetch(
              `${BASE_URL}/api/admin/all-picks/?date=${pickDate}`,
              { headers }
            );

            if (pRes.ok) {
              const data = await pRes.json();
              setPicks(data);
            }

            break;
          }
        case 'dailywinners':
          {
            const dwRes = await fetch(
              `${BASE_URL}/api/admin/daily-winners/?search=${searchQuery}&status=${filterStatus}`,
              { headers }
            );

            if (dwRes.ok) {
              const dwData = await dwRes.json();

              console.log("Daily Winners Response:", dwData);

              setDailyWinners(dwData.results?.winners || []);
            }

            break;
          }
        case 'userwallets':
          const uwRes = await fetch(`${BASE_URL}/api/admin/users-wallets/?search=${searchQuery}`, { headers });
          if (uwRes.ok) {
            const uwData = await uwRes.json();
            setWalletUsers(uwData.users || []);
            setTotalWalletAmount(uwData.total_wallet_amount);
          }
          break;
        case 'prizeconfig':
          const pcRes = await fetch(`${BASE_URL}/api/admin/prize-config/`, { headers });
          if (pcRes.ok) {
            const pcData = await pcRes.json();
            setPrizePool(pcData.today_prize_pool.toString());
          }
          break;
        case 'luckynumbers':
          const lhRes = await fetch(`${BASE_URL}/api/admin/lucky-number-history/`, { headers });
          if (lhRes.ok) setLuckyHistory(await lhRes.json());
          break;
        case 'paymentrequests':
          const prRes = await fetch(`${BASE_URL}/api/admin/payment-requests/?search=${searchQuery}`, { headers });
          if (prRes.ok) {
            const prData = await prRes.json();
            setPaymentRequests(prData.results || []);
          }
          break;
        default:
          break;
      }
    } catch (err) {
      console.log(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeSection, searchQuery, filterStatus, pickDate]);

  useEffect(() => {
    fetchBasicData();
    fetchSectionData();
  }, [activeSection, fetchSectionData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchBasicData();
    fetchSectionData();
  };

  // ----- Admin Actions -----
  const handleDeleteUser = async (userId: number) => {
    Alert.alert('Delete User', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const headers = await getAuthHeaders();
          if (!headers) return;
          const res = await fetch(`${BASE_URL}/api/admin/users/`, {
            method: 'DELETE',
            headers,
            body: JSON.stringify({ user_id: userId }),
          });
          if (res.ok) {
            Alert.alert('Deleted');
            fetchSectionData();
          } else {
            Alert.alert('Error', 'Could not delete user');
          }
        },
      },
    ]);
  };

  const handleSetWinningNumber = async () => {
    const num = parseInt(winningNum);
    if (isNaN(num) || num < 1 || num > 99) {
      Alert.alert('Invalid', 'Enter number 1-99');
      return;
    }
    setSettingWinner(true);
    try {
      const headers = await getAuthHeaders();
      if (!headers) return;
      const res = await fetch(`${BASE_URL}/api/admin/set-winning-number/`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ winning_number: num }),
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert('Success', `Winning number set! Winners: ${data.total_winners}, Prize each: ₹${data.prize_per_winner}`);
        setWinningNum('');
        fetchBasicData();
      } else {
        Alert.alert('Error', data.error);
      }
    } catch (err) {
      Alert.alert('Network error');
    } finally {
      setSettingWinner(false);
    }
  };

  const confirmAnnounce = async () => {
    setAnnounceModalVisible(false);
    setAnnouncing(true);
    const headers = await getAuthHeaders();
    if (!headers) return;
    try {
      const res = await fetch(`${BASE_URL}/api/admin/announce-winners/`, { method: 'POST', headers });
      const data = await res.json();
      if (res.ok) {
        Alert.alert('Success', `Winners announced! Winners: ${data.total_winners}, Prize: ₹${data.prize_per_winner}`);
        fetchBasicData();
      } else {
        Alert.alert('Error', data.error);
      }
    } catch (err) {
      Alert.alert('Network error');
    } finally {
      setAnnouncing(false);
    }
  };

  const handlePaymentAction = async (id: number, action: string) => {
    const headers = await getAuthHeaders();
    if (!headers) return;
    const res = await fetch(`${BASE_URL}/api/admin/payment-requests/`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ id, action }),
    });
    const data = await res.json();
    if (res.ok) {
      Alert.alert('Success', `Payment ${action}ed`);
      fetchSectionData();
    } else {
      Alert.alert('Error', data.error);
    }
  };

  const handleRejectWithdrawal = async (id: number, reason: string) => {
    if (!reason || reason.trim() === '') {
      Alert.alert('Error', 'Please provide a reason');
      return;
    }
    const headers = await getAuthHeaders();
    if (!headers) return;
    try {
      const res = await fetch(`${BASE_URL}/api/admin/withdrawal/${id}/reject/`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert('Success', 'Withdrawal rejected. User notified via email.');
        fetchSectionData();
      } else {
        Alert.alert('Error', data.error || 'Failed to reject withdrawal');
      }
    } catch (err) {
      Alert.alert('Network Error', 'Failed to reject withdrawal');
    }
  };

  const updatePrizePool = async () => {
    const amount = parseFloat(prizePool);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Invalid', 'Enter a valid amount');
      return;
    }
    const headers = await getAuthHeaders();
    if (!headers) return;
    const res = await fetch(`${BASE_URL}/api/admin/prize-config/`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ amount: amount }),
    });
    const data = await res.json();
    if (res.ok) {
      Alert.alert('Success', `Prize pool updated to ₹${data.prize_pool}`);
      fetchSectionData();
    } else {
      Alert.alert('Error', data.error);
    }
  };

  // ----- Render Content -----
  const renderContent = () => {
    if (loading && !refreshing) {
      return <ActivityIndicator style={{ marginTop: 40 }} size="large" color={Colors.primary} />;
    }

    switch (activeSection) {
      case 'stats':
        return (
          <>
            <View style={styles.statsGrid}>
              <StatCard label="Total Users" value={stats.total_users || 0} icon="👥" />
              <StatCard label="Total Picks" value={stats.total_picks || 0} icon="🎯" />
              <StatCard label="Today Picks" value={stats.today_picks || 0} icon="📅" />
              <StatCard label="Winners" value={stats.total_winners || 0} icon="🏆" />
            </View>
            {leastPick && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>🔍 Least Picked Number Today</Text>
                <Text style={styles.leastNumber}>Numbers: {leastPick.numbers.join(', ')}</Text>
                <Text style={styles.leastCount}>Count: {leastPick.least_count}</Text>
              </View>
            )}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>📌 Recent Picks</Text>
              {picks?.user_picks?.slice(0, 5).map((p: any, idx: number) => (
                <View key={idx} style={styles.pickItem}>
                  <Text>
                    {p.username} → #{p.picked_number}
                  </Text>

                  {p.is_winner && (
                    <Text style={{ color: 'green' }}>
                      🏆 ₹{p.prize_amount}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          </>
        );

      case 'users':
        return users.map(u => (
          <View key={u.id} style={styles.userCard}>
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{u.first_name} ({u.username})</Text>
              <Text style={styles.userEmail}>{u.email}</Text>
            </View>
            <TouchableOpacity onPress={() => handleDeleteUser(u.id)} style={styles.deleteBtn}>
              <Text style={styles.deleteText}>Delete</Text>
            </TouchableOpacity>
          </View>
        ));

      case 'picks':

        if (!picks)
          return null;

        return (

          <>

            <View style={styles.card}>

              <Text style={styles.cardTitle}>
                📅 {picks.date}
              </Text>

              <Text style={styles.summaryText}>
                Total Picks : {picks.total_picks}
              </Text>

              <Text style={styles.summaryText}>
                Total Numbers : {picks.total_numbers}
              </Text>

            </View>

            <TextInput
              style={styles.searchInput}
              placeholder="YYYY-MM-DD"
              value={pickDate}
              onChangeText={setPickDate}
            />

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={fetchSectionData}
            >

              <Text style={styles.primaryBtnText}>
                Filter by Date
              </Text>
            </TouchableOpacity>
            <Text style={styles.sectionHeading}>
              📊 Number Summary
            </Text>

            {picks.number_summary.map((item: any, index: number) => (

              <View
                key={index}
                style={styles.pickCard}
              >

                <Text style={styles.numberTitle}>
                  #{item.picked_number}
                </Text>

                <Text style={styles.countText}>
                  👥 {item.users_count} Users Picked
                </Text>

                {item.users.map((u: any) => (
                  <Text
                    key={u.id}
                    style={styles.userText}
                  >
                    • {u.username}
                  </Text>
                ))}

              </View>

            ))}


            <Text style={styles.sectionHeading}>
              👤 Individual Picks
            </Text>

            {picks.user_picks.map((u: any) => (

              <View
                key={u.id}
                style={styles.userPickCard}
              >

                <Text style={styles.userName}>
                  {u.username}
                </Text>

                <Text>
                  Picked :
                  #{u.picked_number}
                </Text>

                <Text>
                  Winner :
                  {u.is_winner ? " ✅" : " ❌"}
                </Text>

                <Text>
                  Prize :
                  ₹{u.prize_amount}
                </Text>

              </View>

            ))}

          </>

        );

      case 'dailywinners':
        return (
          <>
            <TextInput style={styles.searchInput} placeholder="Search winner" value={searchQuery} onChangeText={setSearchQuery} />
            {dailyWinners.length === 0 ? (
              <Text style={styles.emptyText}>No winners found</Text>
            ) : (
              dailyWinners.map((item, idx) => (
                <View key={idx} style={styles.winnerRow}>
                  <Text style={styles.winnerName}>{item.user_name} (@{item.username})</Text>
                  <Text>#{item.winning_number} - ₹{item.prize_amount}</Text>
                  <Text style={{ color: 'green' }}>
                    {'Paid'}
                  </Text>
                </View>
              ))
            )}
          </>
        );

      case 'userwallets':
        return (
          <>
            <Text style={styles.totalAmount}>Total Wallet: ₹{totalWalletAmount.toFixed(2)}</Text>
            <TextInput style={styles.searchInput} placeholder="Search user" value={searchQuery} onChangeText={setSearchQuery} />
            {walletUsers.map(u => (
              <View key={u.id} style={styles.walletRow}>
                <Text style={styles.walletUserName}>{u.first_name} ({u.username})</Text>
                <Text style={styles.walletBalance}>Balance: ₹{u.wallet_balance?.toFixed(2)}</Text>
              </View>
            ))}
          </>
        );

      case 'prizeconfig':
        return (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>💰 Daily Prize Pool</Text>
            <TextInput style={styles.input} keyboardType="numeric" value={prizePool} onChangeText={setPrizePool} />
            <TouchableOpacity style={styles.primaryBtn} onPress={updatePrizePool}>
              <Text style={styles.primaryBtnText}>Update Prize</Text>
            </TouchableOpacity>
          </View>
        );

      case 'luckynumbers':
        return (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>📆 Winning Number History</Text>
            {luckyHistory.map((item, idx) => (
              <View key={idx} style={styles.historyItem}>
                <Text>{item.date} - #{item.winning_number} (Winners: {item.total_winners})</Text>
              </View>
            ))}
          </View>
        );

      case 'paymentrequests':
        return (
          <>
            <TextInput
              style={styles.searchInput}
              placeholder="Search user"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {paymentRequests.map(item => (
              <View key={item.id} style={styles.paymentRow}>
                <Text style={styles.paymentUser}>{item.user_name} - ₹{item.amount}</Text>
                <Text style={{ color: '#64748B' }}>Status: {item.status}</Text>

                <View style={styles.actionRow}>
                  {item.status === 'approved' && (
                    <TouchableOpacity
                      onPress={() => {
                        setSelectedWithdrawal(item);
                        setPaymentProofModalVisible(true);
                      }}
                    >
                      <Text style={styles.payBtn}>💳 Upload Proof</Text>
                    </TouchableOpacity>
                  )}

                  {/* 🔹 VIEW UPI BUTTON */}
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedUpiData({
                        upiId: item.upi_id || 'Not provided',
                        upiScannerUrl: item.upi_scanner_url || null,
                      });
                      setUpiDetailModalVisible(true);
                    }}
                  >
                    <Text style={styles.viewUpiBtn}>👁️ View UPI</Text>
                  </TouchableOpacity>

                  {item.status === 'pending' && (
                    <>
                      <TouchableOpacity onPress={() => handlePaymentAction(item.id, 'approve')}>
                        <Text style={styles.approveBtn}>Approve</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          Alert.prompt(
                            'Reject Request',
                            'Reason:',
                            text => handleRejectWithdrawal(item.id, text)
                          );
                        }}
                      >
                        <Text style={styles.rejectBtn}>Reject</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </View>
            ))}

            {/* Existing PaymentProofModal */}
            <PaymentProofModal
              visible={paymentProofModalVisible}
              withdrawal={selectedWithdrawal}
              onClose={() => setPaymentProofModalVisible(false)}
              onSuccess={() => fetchSectionData()}
              baseUrl={BASE_URL}
              headers={authHeaders}
            />
          </>
        );

      case 'setwinner':
        return (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>🎲 Set Today's Winning Number</Text>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={winningNum}
              onChangeText={setWinningNum}
              placeholder="Enter 1-99"
              maxLength={2}
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={handleSetWinningNumber} disabled={settingWinner}>
              {settingWinner ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Set Winning Number</Text>}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, { marginTop: 15, backgroundColor: '#FBBF24' }]}
              onPress={() => setAnnounceModalVisible(true)}
              disabled={announcing}
            >
              {announcing ? <ActivityIndicator color="#1E293B" /> : <Text style={[styles.primaryBtnText, { color: '#1E293B' }]}>📢 Announce Winners</Text>}
            </TouchableOpacity>
          </View>
        );

      default:
        return null;
    }
  };

  // Sidebar sections
  const sidebarSections = [
    { key: 'stats', label: 'Overview', icon: '📊' },
    { key: 'users', label: 'Users', icon: '👥' },
    { key: 'picks', label: 'Picks', icon: '🎯' },
    { key: 'dailywinners', label: 'Winners', icon: '🏆' },
    { key: 'userwallets', label: 'Wallets', icon: '💰' },
    { key: 'prizeconfig', label: 'Prize Pool', icon: '🎁' },
    { key: 'setwinner', label: 'Set Winner', icon: '🎲' },
    { key: 'luckynumbers', label: 'Lucky History', icon: '📆' },
    { key: 'paymentrequests', label: 'Payments', icon: '💳' },
  ];

  const handleSectionChange = (key: string) => {
    setActiveSection(key);
    closeSidebar();
  };

  // ========== MAIN RETURN ==========
  return (
    <View style={styles.container}>
      {/* Overlay */}
      {sidebarOpen && <TouchableOpacity style={styles.overlay} onPress={closeSidebar} activeOpacity={1} />}

      {/* Animated Sidebar */}
      <Animated.View style={[styles.sidebar, { transform: [{ translateX: sidebarAnim }] }]}>
        <LinearGradient colors={['#1E1E2D', '#2A2A3D']} style={styles.sidebarGradient}>
          <View style={styles.sidebarHeader}>
            <Text style={styles.sidebarTitle}>🛡️ Admin</Text>
            <TouchableOpacity onPress={closeSidebar}>
              <Text style={styles.closeSidebar}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            {sidebarSections.map(section => (
              <TouchableOpacity
                key={section.key}
                style={[styles.sidebarItem, activeSection === section.key && styles.sidebarItemActive]}
                onPress={() => handleSectionChange(section.key)}
              >
                <Text style={styles.sidebarIcon}>{section.icon}</Text>
                <Text style={[styles.sidebarLabel, activeSection === section.key && styles.sidebarLabelActive]}>
                  {section.label}
                </Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.sidebarItem} onPress={handleLogout}>
              <Text style={styles.sidebarIcon}>🚪</Text>
              <Text style={styles.sidebarLabel}>Logout</Text>
            </TouchableOpacity>
          </ScrollView>
        </LinearGradient>
      </Animated.View>

      {/* Main Content */}
      <View style={styles.mainContent}>
        <LinearGradient colors={['#6C63FF', '#8B5CF6']} style={styles.header}>
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={toggleSidebar} style={styles.menuBtn}>
              <Text style={styles.menuText}>☰</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Admin Panel</Text>
            <View style={{ width: 40 }} />
          </View>
          <Text style={styles.headerSub}>Manage the entire platform</Text>
        </LinearGradient>

        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.primary]} />}
        >
          {renderContent()}
        </ScrollView>
      </View>

      {/* Announce Modal */}
      <Modal visible={announceModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Confirm Announcement</Text>
            <Text style={styles.modalText}>Are you sure you want to announce winners for today?</Text>
            <View style={styles.modalBtnRow}>
              <TouchableOpacity onPress={() => setAnnounceModalVisible(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={confirmAnnounce} style={styles.confirmBtn}>
                <Text style={styles.confirmBtnText}>Announce</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 🔹 UPI DETAIL MODAL */}
      <Modal
        visible={upiDetailModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setUpiDetailModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>💳 User UPI Details</Text>

            <Text style={styles.upiLabel}>UPI ID</Text>
            <Text style={styles.upiValue}>{selectedUpiData.upiId}</Text>

            {selectedUpiData.upiScannerUrl ? (
              <Image
                source={{ uri: selectedUpiData.upiScannerUrl }}
                style={styles.upiQrImage}
                resizeMode="contain"
              />
            ) : (
              <Text style={styles.noQrText}>No QR code uploaded</Text>
            )}

            <TouchableOpacity
              style={[styles.primaryBtn, { marginTop: 20 }]}
              onPress={() => setUpiDetailModalVisible(false)}
            >
              <Text style={styles.primaryBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ----- Sub‑component: StatCard -----
function StatCard({ label, value, icon }: { label: string; value: number; icon: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statIcon}>{icon}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

// ========== STYLES ==========
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 10 },
  sidebar: { position: 'absolute', top: 0, left: 0, bottom: 0, width: SIDEBAR_WIDTH, zIndex: 20, elevation: 20 },
  sidebarGradient: { flex: 1, paddingTop: 60, paddingHorizontal: 20 },
  sidebarHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30 },
  sidebarTitle: { color: '#fff', fontSize: 24, fontWeight: '700' },
  closeSidebar: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  sidebarItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 15, borderRadius: 12, marginBottom: 5 },
  sidebarItemActive: { backgroundColor: 'rgba(108,99,255,0.25)' },
  sidebarIcon: { fontSize: 20, color: '#CBD5E1', marginRight: 12 },
  sidebarLabel: { fontSize: 15, color: '#E2E8F0', fontWeight: '500' },
  sidebarLabelActive: { color: '#fff', fontWeight: '600' },

  mainContent: { flex: 1 },
  header: { padding: 20, paddingTop: 60, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  menuBtn: { padding: 8 },
  menuText: { color: '#fff', fontSize: 26 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#fff' },
  headerSub: { color: '#E0E7FF', marginTop: 4, fontSize: 14 },

  content: { padding: 15, paddingBottom: 40 },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 15 },
  statCard: { flex: 1, minWidth: '45%', backgroundColor: '#fff', borderRadius: 16, padding: 15, alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  statIcon: { fontSize: 22 },
  statLabel: { fontSize: 11, color: '#64748B', marginTop: 4, fontWeight: '600' },
  statValue: { fontSize: 18, fontWeight: '700', marginTop: 2, color: '#1E293B' },

  card: { backgroundColor: '#fff', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 15, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  cardTitle: { fontSize: 18, fontWeight: '700', marginBottom: 10, color: '#1E293B' },
  leastNumber: { fontSize: 20, fontWeight: '800', color: Colors.primary, marginVertical: 8 },
  leastCount: { fontSize: 14, color: '#64748B' },

  pickItem: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },

  userCard: { backgroundColor: '#fff', borderRadius: 16, padding: 15, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  userInfo: { flex: 1 },
  userName: { fontWeight: '600', color: '#1E293B' },
  userEmail: { color: '#64748B', fontSize: 12 },
  deleteBtn: { backgroundColor: '#FEE2E2', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  deleteText: { color: '#EF4444', fontWeight: '700' },

  searchInput: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, padding: 14, marginBottom: 15, fontSize: 14 },
  emptyText: { textAlign: 'center', marginTop: 20, color: '#94A3B8' },

  winnerRow: { backgroundColor: '#fff', borderRadius: 12, padding: 15, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  winnerName: { fontWeight: '600', marginBottom: 4, color: '#1E293B' },

  walletRow: { backgroundColor: '#fff', borderRadius: 12, padding: 15, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  walletUserName: { fontWeight: '600', color: '#1E293B' },
  walletBalance: { color: Colors.primary, fontWeight: '700' },
  totalAmount: { fontSize: 16, fontWeight: '700', color: Colors.primary, marginBottom: 10, textAlign: 'center' },

  historyItem: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },

  paymentRow: { backgroundColor: '#fff', borderRadius: 12, padding: 15, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  paymentUser: { fontWeight: '600', marginBottom: 4, color: '#1E293B' },
  actionRow: { flexDirection: 'row', marginTop: 8, gap: 10, flexWrap: 'wrap' },
  approveBtn: { color: '#15803D', fontWeight: '700', paddingVertical: 6, paddingHorizontal: 12, backgroundColor: '#DCFCE7', borderRadius: 8 },
  payBtn: { color: '#1D4ED8', fontWeight: '700', paddingVertical: 6, paddingHorizontal: 12, backgroundColor: '#DBEAFE', borderRadius: 8 },
  rejectBtn: { color: '#B91C1C', fontWeight: '700', paddingVertical: 6, paddingHorizontal: 12, backgroundColor: '#FEE2E2', borderRadius: 8 },
  viewUpiBtn: {
    color: '#6366F1',
    fontWeight: '700',
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#EDE9FE',
    borderRadius: 8,
    fontSize: 13,
  },

  input: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, padding: 14, fontSize: 16, marginBottom: 15 },
  primaryBtn: { backgroundColor: Colors.primary, borderRadius: 30, paddingVertical: 16, alignItems: 'center', shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 4 },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { backgroundColor: '#fff', borderRadius: 24, padding: 24, width: '100%', maxWidth: 340 },
  modalTitle: { fontSize: 20, fontWeight: '700', marginBottom: 12, textAlign: 'center', color: '#1E293B' },
  modalText: { fontSize: 15, color: '#64748B', textAlign: 'center', marginBottom: 20 },
  modalBtnRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  cancelBtn: { flex: 1, backgroundColor: '#F1F5F9', borderRadius: 30, paddingVertical: 14, alignItems: 'center' },
  cancelBtnText: { fontWeight: '700', color: '#64748B' },
  confirmBtn: { flex: 1, backgroundColor: Colors.primary, borderRadius: 30, paddingVertical: 14, alignItems: 'center', shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 4 },
  confirmBtnText: { fontWeight: '700', color: '#fff' },

  // UPI modal styles
  upiLabel: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 4,
    fontWeight: '600',
  },
  upiValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
    fontFamily: 'monospace',
    marginBottom: 16,
  },
  upiQrImage: {
    width: 200,
    height: 200,
    borderRadius: 12,
    alignSelf: 'center',
    marginVertical: 10,
  },
  noQrText: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    marginVertical: 20,
  },
  summaryText: {
    fontSize: 16,
    marginTop: 6,
    color: '#475569'
  },

  sectionHeading: {
    fontSize: 20,
    fontWeight: '700',
    marginVertical: 15,
    color: '#1E293B'
  },

  pickCard: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 15,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0'
  },

  numberTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#6C63FF'
  },

  countText: {
    marginTop: 5,
    marginBottom: 10,
    fontWeight: '700'
  },

  userText: {
    fontSize: 14,
    marginVertical: 2
  },

  userPickCard: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0'
  },
});