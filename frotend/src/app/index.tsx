import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { getLocalTasks, LocalTask, saveTasksLocal } from '../database/helpers';
import { api } from '../services/api';
import { taskService } from '../services/tasks';
import { useAuthStore } from '../store/authStore';
import { useSyncStore } from '../store/syncStore';
import { syncPending } from '../sync/syncEngine';

const C = {
  bg: '#050A14',
  card: '#0D1520',
  card2: '#111C2B',
  border: '#1C2B3A',
  accent: '#1D6AFF',
  accent2: '#22C55E',
  text: '#E8EDF5',
  textSub: '#8AA0B6',
  textMuted: '#50657A',
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
};

const STATUS_META: Record<string, { color: string; label: string }> = {
  CREATED: { color: '#64748B', label: 'Created' },
  ASSIGNED: { color: '#2563EB', label: 'Assigned' },
  ACCEPTED: { color: '#D97706', label: 'Accepted' },
  EN_ROUTE: { color: '#7C3AED', label: 'En Route' },
  ARRIVED: { color: '#059669', label: 'Arrived' },
  IN_PROGRESS: { color: '#0891B2', label: 'In Progress' },
  BLOCKED: { color: '#DC2626', label: 'Blocked' },
  ESCALATED: { color: '#9333EA', label: 'Escalated' },
  RESOLVED: { color: '#6D28D9', label: 'Resolved' },
  VERIFIED: { color: '#047857', label: 'Verified' },
  REOPENED: { color: '#B45309', label: 'Reopened' },
  CANCELLED: { color: '#374151', label: 'Cancelled' },
};

const CATEGORY_LABEL: Record<string, string> = {
  pothole: 'Road',
  water_leakage: 'Water',
  garbage_overflow: 'Waste',
  broken_streetlight: 'Light',
  drainage_blockage: 'Drain',
  road_obstruction: 'Block',
  public_property_damage: 'Asset',
  campus_maintenance: 'Campus',
};

type RegisterPayload = {
  name: string;
  email: string;
  password: string;
  role: 'ADMIN' | 'SUPERVISOR' | 'WORKER';
  phone?: string;
  zone?: string;
};

function TaskCard({ item, index, onPress }: { item: LocalTask; index: number; onPress: () => void }) {
  const [slideAnim] = useState(() => new Animated.Value(28));
  const [opacityAnim] = useState(() => new Animated.Value(0));
  const [scaleAnim] = useState(() => new Animated.Value(1));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: 0, duration: 260, delay: index * 45, useNativeDriver: true }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 260, delay: index * 45, useNativeDriver: true }),
    ]).start();
  }, [index, opacityAnim, slideAnim]);

  const meta = STATUS_META[item.status] || { color: C.textMuted, label: item.status };
  const category = CATEGORY_LABEL[item.category] || item.category.replace(/_/g, ' ');

  return (
    <Animated.View style={{ opacity: opacityAnim, transform: [{ translateY: slideAnim }, { scale: scaleAnim }] }}>
      <TouchableOpacity
        style={styles.taskCard}
        onPress={onPress}
        onPressIn={() => Animated.spring(scaleAnim, { toValue: 0.985, useNativeDriver: true }).start()}
        onPressOut={() => Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start()}
        activeOpacity={0.92}
      >
        <View style={[styles.categoryDot, { backgroundColor: meta.color + '22' }]}>
          <Text style={[styles.categoryDotText, { color: meta.color }]}>{category.slice(0, 2).toUpperCase()}</Text>
        </View>
        <View style={styles.taskCardBody}>
          <View style={styles.taskCardTop}>
            <Text style={styles.taskTitle} numberOfLines={1}>{item.title}</Text>
            <View style={[styles.statusPill, { backgroundColor: meta.color + '22' }]}>
              <Text style={[styles.statusPillText, { color: meta.color }]}>{meta.label}</Text>
            </View>
          </View>
          <Text style={styles.taskDesc} numberOfLines={1}>{item.description || 'No description provided.'}</Text>
          <View style={styles.taskMeta}>
            <Text style={styles.taskMetaText}>{category.toUpperCase()}</Text>
            <Text style={styles.taskMetaDot}>-</Text>
            <Text style={styles.taskMetaText}>{item.latitude.toFixed(3)}, {item.longitude.toFixed(3)}</Text>
          </View>
        </View>
        <Text style={styles.taskChevron}>{'>'}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

function LoginScreen({
  onLogin,
  onRegister,
}: {
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (payload: RegisterPayload) => Promise<void>;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('worker1@groundwork.com');
  const [password, setPassword] = useState('password123');
  const [phone, setPhone] = useState('');
  const [zone, setZone] = useState('');
  const [role, setRole] = useState<RegisterPayload['role']>('WORKER');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [titleAnim] = useState(() => new Animated.Value(0));
  const [formAnim] = useState(() => new Animated.Value(24));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(titleAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(formAnim, { toValue: 0, useNativeDriver: true, tension: 80, friction: 10 }),
    ]).start();
  }, [formAnim, titleAnim]);

  const handleSubmit = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    setError('');

    if (!normalizedEmail || !password) {
      setError('Email and password are required.');
      return;
    }
    if (mode === 'register' && !name.trim()) {
      setError('Name is required for new users.');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await onLogin(normalizedEmail, password);
      } else {
        await onRegister({
          name: name.trim(),
          email: normalizedEmail,
          password,
          role,
          phone: phone.trim() || undefined,
          zone: zone.trim() || undefined,
        });
      }
    } catch (e: any) {
      const msg = e.response?.data?.message || e.message || 'Authentication failed';
      setError(Array.isArray(msg) ? msg.join(', ') : String(msg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.loginBg}>
      <LinearGradient colors={['#050A14', '#07111F', '#050A14']} style={StyleSheet.absoluteFill} />
      <View style={styles.loginAccentTop} />
      <View style={styles.loginAccentBottom} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.loginKAV}>
        <SafeAreaView style={styles.loginSafe}>
          <Animated.View style={[styles.loginHeader, { opacity: titleAnim }]}>
            <View style={styles.loginLogo}>
              <Text style={styles.loginLogoIcon}>GW</Text>
            </View>
            <Text style={styles.loginAppName}>GroundWork</Text>
            <Text style={styles.loginTagline}>Field Operations & Verification</Text>
          </Animated.View>

          <Animated.View style={[styles.loginForm, { transform: [{ translateY: formAnim }] }]}>
            <View style={styles.authSwitch}>
              {(['login', 'register'] as const).map((item) => (
                <TouchableOpacity
                  key={item}
                  style={[styles.authSwitchItem, mode === item && styles.authSwitchItemActive]}
                  onPress={() => { setMode(item); setError(''); }}
                  disabled={loading}
                >
                  <Text style={[styles.authSwitchText, mode === item && styles.authSwitchTextActive]}>
                    {item === 'login' ? 'Login' : 'Register'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {error ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{error}</Text>
              </View>
            ) : null}

            {mode === 'register' ? (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>FULL NAME</Text>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  placeholderTextColor={C.textMuted}
                  placeholder="Aarav Sharma"
                />
              </View>
            ) : null}

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>EMAIL ADDRESS</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                placeholderTextColor={C.textMuted}
                placeholder="you@company.com"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>PASSWORD</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholderTextColor={C.textMuted}
                placeholder="Minimum 6 characters"
              />
            </View>

            {mode === 'register' ? (
              <>
                <View style={styles.roleRow}>
                  {(['WORKER', 'SUPERVISOR', 'ADMIN'] as const).map((item) => (
                    <TouchableOpacity
                      key={item}
                      style={[styles.roleChoice, role === item && styles.roleChoiceActive]}
                      onPress={() => setRole(item)}
                      disabled={loading}
                    >
                      <Text style={[styles.roleChoiceText, role === item && styles.roleChoiceTextActive]}>{item}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.formRow}>
                  <View style={[styles.inputGroup, styles.formRowItem]}>
                    <Text style={styles.inputLabel}>PHONE</Text>
                    <TextInput
                      style={styles.input}
                      value={phone}
                      onChangeText={setPhone}
                      keyboardType="phone-pad"
                      placeholderTextColor={C.textMuted}
                      placeholder="+91..."
                    />
                  </View>
                  <View style={[styles.inputGroup, styles.formRowItem]}>
                    <Text style={styles.inputLabel}>ZONE</Text>
                    <TextInput
                      style={styles.input}
                      value={zone}
                      onChangeText={setZone}
                      placeholderTextColor={C.textMuted}
                      placeholder="North"
                    />
                  </View>
                </View>
              </>
            ) : null}

            <TouchableOpacity style={styles.loginBtn} onPress={handleSubmit} disabled={loading} activeOpacity={0.88}>
              <LinearGradient colors={['#1D6AFF', '#12A37F']} style={styles.loginBtnGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.loginBtnText}>{mode === 'login' ? 'Sign In to Workspace' : 'Create User and Enter'}</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <Text style={styles.loginHint}>Demo: worker1@groundwork.com - password123</Text>
          </Animated.View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const { user, isAuthenticated, login } = useAuthStore();
  const { isOnline, pendingOpsCount, isSyncing } = useSyncStore();
  const [tasks, setTasks] = useState<LocalTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [headerAnim] = useState(() => new Animated.Value(0));

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const cached = await getLocalTasks();
      setTasks(cached);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      Animated.timing(headerAnim, { toValue: 1, duration: 360, useNativeDriver: true }).start();
      loadTasks();
    }
  }, [headerAnim, isAuthenticated, loadTasks]);

  const refreshFromServer = async () => {
    if (isOnline) {
      await syncPending();
      const remote = await taskService.getTasks();
      await saveTasksLocal(remote);
    }
    const cached = await getLocalTasks();
    setTasks(cached);
  };

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshFromServer();
    } catch {
      const cached = await getLocalTasks();
      setTasks(cached);
    } finally {
      setRefreshing(false);
    }
  }, [isOnline]);

  const completeAuth = async (data: any) => {
    const { accessToken, refreshToken, user: authUser } = data;
    await login(authUser, accessToken, refreshToken);
    try {
      await refreshFromServer();
    } catch {
      const cached = await getLocalTasks();
      setTasks(cached);
    }
  };

  const handleLogin = async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password });
    await completeAuth(res.data);
  };

  const handleRegister = async (payload: RegisterPayload) => {
    const res = await api.post('/auth/register', payload);
    await completeAuth(res.data);
  };

  if (!isAuthenticated) return <LoginScreen onLogin={handleLogin} onRegister={handleRegister} />;

  const roleColor = user?.role === 'ADMIN' ? C.danger : user?.role === 'SUPERVISOR' ? C.warning : C.accent;

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safe}>
        <Animated.View style={[styles.header, { opacity: headerAnim }]}>
          <View>
            <Text style={styles.headerGreeting}>Good {getTimeOfDay()},</Text>
            <Text style={styles.headerName}>{user?.name}</Text>
          </View>
          <View style={[styles.roleBadge, { borderColor: roleColor + '44', backgroundColor: roleColor + '15' }]}>
            <Text style={[styles.roleBadgeText, { color: roleColor }]}>{user?.role}</Text>
          </View>
        </Animated.View>

        <View style={styles.metricsRow}>
          <View style={styles.metricBox}>
            <Text style={styles.metricValue}>{tasks.length}</Text>
            <Text style={styles.metricLabel}>Assigned</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricValue}>{pendingOpsCount}</Text>
            <Text style={styles.metricLabel}>Pending sync</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={[styles.metricValue, { color: isOnline ? C.success : C.danger }]}>{isOnline ? 'On' : 'Off'}</Text>
            <Text style={styles.metricLabel}>{isSyncing ? 'Syncing' : 'Network'}</Text>
          </View>
        </View>

        <View style={styles.inboxHeader}>
          <Text style={styles.inboxTitle}>Task Inbox</Text>
          <TouchableOpacity style={styles.mapShortcut} onPress={() => router.push('/map')}>
            <Text style={styles.mapShortcutText}>Map</Text>
          </TouchableOpacity>
        </View>

        {loading && !refreshing ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={C.accent} size="large" />
          </View>
        ) : (
          <FlatList
            data={tasks}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={C.accent} />}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={<EmptyState />}
            renderItem={({ item, index }) => (
              <TaskCard item={item} index={index} onPress={() => router.push(`/tasks/${item.id}`)} />
            )}
          />
        )}
      </SafeAreaView>
    </View>
  );
}

function EmptyState() {
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
  }, [anim]);

  return (
    <Animated.View style={[styles.emptyWrap, { opacity: anim }]}>
      <Text style={styles.emptyIcon}>0</Text>
      <Text style={styles.emptyTitle}>No tasks assigned</Text>
      <Text style={styles.emptySub}>Pull down to refresh your inbox.</Text>
    </Animated.View>
  );
}

function getTimeOfDay() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  safe: { flex: 1 },

  loginBg: { flex: 1, backgroundColor: C.bg, overflow: 'hidden' },
  loginAccentTop: {
    position: 'absolute',
    top: -120,
    left: -80,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(29,106,255,0.16)',
  },
  loginAccentBottom: {
    position: 'absolute',
    bottom: -140,
    right: -90,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(16,185,129,0.12)',
  },
  loginKAV: { flex: 1 },
  loginSafe: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  loginHeader: { alignItems: 'center', marginBottom: 28 },
  loginLogo: {
    width: 72,
    height: 72,
    borderRadius: 18,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: C.accent,
    shadowOpacity: 0.5,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
  },
  loginLogoIcon: { fontSize: 22, color: '#fff', fontWeight: '900' },
  loginAppName: { fontSize: 30, fontWeight: '800', color: C.text, letterSpacing: 0 },
  loginTagline: { fontSize: 13, color: C.textSub, marginTop: 4 },
  loginForm: { gap: 14 },
  authSwitch: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.card,
    flexDirection: 'row',
    padding: 4,
  },
  authSwitchItem: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  authSwitchItemActive: { backgroundColor: C.card2 },
  authSwitchText: { color: C.textSub, fontWeight: '700', fontSize: 13 },
  authSwitchTextActive: { color: C.text },
  errorBanner: {
    backgroundColor: C.danger + '20',
    borderWidth: 1,
    borderColor: C.danger + '40',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorBannerText: { color: C.danger, fontSize: 13, fontWeight: '600' },
  inputGroup: { gap: 6 },
  inputLabel: { fontSize: 11, fontWeight: '800', color: C.textMuted, letterSpacing: 0 },
  input: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    height: 50,
    paddingHorizontal: 16,
    color: C.text,
    fontSize: 15,
  },
  formRow: { flexDirection: 'row', gap: 10 },
  formRowItem: { flex: 1 },
  roleRow: { flexDirection: 'row', gap: 8 },
  roleChoice: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.card,
  },
  roleChoiceActive: { borderColor: C.accent, backgroundColor: C.accent + '18' },
  roleChoiceText: { color: C.textSub, fontSize: 10, fontWeight: '800' },
  roleChoiceTextActive: { color: C.accent },
  loginBtn: { borderRadius: 14, overflow: 'hidden', marginTop: 2 },
  loginBtnGradient: { height: 52, alignItems: 'center', justifyContent: 'center' },
  loginBtnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  loginHint: { textAlign: 'center', color: C.textMuted, fontSize: 12 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
  headerGreeting: { fontSize: 13, color: C.textSub },
  headerName: { fontSize: 21, fontWeight: '800', color: C.text },
  roleBadge: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5 },
  roleBadgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0 },
  metricsRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 16 },
  metricBox: {
    flex: 1,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    padding: 12,
  },
  metricValue: { color: C.text, fontSize: 20, fontWeight: '900' },
  metricLabel: { color: C.textSub, fontSize: 11, marginTop: 3 },
  inboxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  inboxTitle: { fontSize: 22, fontWeight: '900', color: C.text },
  mapShortcut: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.accent + '18',
    borderWidth: 1,
    borderColor: C.accent + '36',
  },
  mapShortcutText: { color: C.accent, fontWeight: '800', fontSize: 12 },
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  categoryDot: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  categoryDotText: { fontSize: 12, fontWeight: '900' },
  taskCardBody: { flex: 1, gap: 4 },
  taskCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  taskTitle: { flex: 1, fontSize: 14, fontWeight: '800', color: C.text },
  statusPill: { borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  statusPillText: { fontSize: 10, fontWeight: '800', letterSpacing: 0 },
  taskDesc: { fontSize: 12, color: C.textSub },
  taskMeta: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  taskMetaText: { fontSize: 11, color: C.textMuted },
  taskMetaDot: { color: C.textMuted },
  taskChevron: { fontSize: 17, color: C.textMuted, fontWeight: '800' },
  emptyWrap: { alignItems: 'center', paddingTop: 80, gap: 10 },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    color: C.textMuted,
    textAlign: 'center',
    lineHeight: 54,
    fontSize: 24,
    fontWeight: '900',
  },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: C.text },
  emptySub: { fontSize: 13, color: C.textSub },
});
