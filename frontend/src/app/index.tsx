import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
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
import { taskService, TaskDto } from '../services/tasks';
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
  EN_ROUTE: { color: '#7C3AED', label: 'En route' },
  ARRIVED: { color: '#059669', label: 'Arrived' },
  IN_PROGRESS: { color: '#0891B2', label: 'In progress' },
  BLOCKED: { color: '#DC2626', label: 'Blocked' },
  ESCALATED: { color: '#9333EA', label: 'Escalated' },
  RESOLVED: { color: '#6D28D9', label: 'Resolved' },
  VERIFIED: { color: '#047857', label: 'Verified' },
  REOPENED: { color: '#B45309', label: 'Reopened' },
  CANCELLED: { color: '#374151', label: 'Cancelled' },
};

function TaskCard({ item, index, onPress }: { item: LocalTask; index: number; onPress: () => void }) {
  const [slideAnim] = useState(() => new Animated.Value(24));
  const [opacityAnim] = useState(() => new Animated.Value(0));
  const [scaleAnim] = useState(() => new Animated.Value(1));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: 0, duration: 240, delay: index * 45, useNativeDriver: true }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 240, delay: index * 45, useNativeDriver: true }),
    ]).start();
  }, [index, opacityAnim, slideAnim]);

  const meta = STATUS_META[item.status] || { color: C.textMuted, label: item.status };

  return (
    <Animated.View style={{ opacity: opacityAnim, transform: [{ translateY: slideAnim }, { scale: scaleAnim }] }}>
      <TouchableOpacity
        style={styles.taskCard}
        onPress={onPress}
        onPressIn={() => Animated.spring(scaleAnim, { toValue: 0.985, useNativeDriver: true }).start()}
        onPressOut={() => Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start()}
        activeOpacity={0.92}
      >
        <View style={[styles.taskGlyph, { backgroundColor: meta.color + '22' }]}>
          <Text style={[styles.taskGlyphText, { color: meta.color }]}>
            {item.category.slice(0, 2).toUpperCase()}
          </Text>
        </View>
        <View style={styles.taskBody}>
          <View style={styles.taskTopRow}>
            <Text style={styles.taskTitle} numberOfLines={1}>{item.title}</Text>
            <View style={[styles.statusPill, { backgroundColor: meta.color + '20' }]}>
              <Text style={[styles.statusPillText, { color: meta.color }]}>{meta.label}</Text>
            </View>
          </View>
          <Text style={styles.taskDesc} numberOfLines={1}>{item.description || 'No description provided.'}</Text>
          <Text style={styles.taskMeta}>
            {item.latitude.toFixed(3)}, {item.longitude.toFixed(3)}
          </Text>
        </View>
        <Text style={styles.chevron}>{'>'}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { isOnline, pendingOpsCount, isSyncing } = useSyncStore();
  const [tasks, setTasks] = useState<LocalTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [headerAnim] = useState(() => new Animated.Value(0));

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      if (isOnline) {
        await syncPending();
        const remote = await taskService.getTasks();
        if (remote?.length) {
          await saveTasksLocal(remote);
          setTasks(remote.map(mapTaskDtoToLocal));
          return;
        }
      }

      {
        const cached = await getLocalTasks();
        setTasks(cached);
      }
    } catch {
      const cached = await getLocalTasks();
      setTasks(cached);
    } finally {
      setLoading(false);
    }
  }, [isOnline]);

  useEffect(() => {
    Animated.timing(headerAnim, { toValue: 1, duration: 320, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      void loadTasks();
    }, 0);
    return () => clearTimeout(timer);
  }, [headerAnim, loadTasks]);

  const filteredTasks = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return tasks;
    return tasks.filter((task) => {
      return (
        task.title.toLowerCase().includes(needle) ||
        (task.description || '').toLowerCase().includes(needle) ||
        task.status.toLowerCase().includes(needle) ||
        task.category.toLowerCase().includes(needle)
      );
    });
  }, [query, tasks]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadTasks();
    } finally {
      setRefreshing(false);
    }
  }, [loadTasks]);

  const canCreate = user?.role === 'ADMIN' || user?.role === 'SUPERVISOR';

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safe}>
        <Animated.View style={[styles.header, { opacity: headerAnim }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerGreeting}>Good {getTimeOfDay()},</Text>
            <Text style={styles.headerName}>{user?.name}</Text>
            <Text style={styles.headerSub}>
              {user?.role} workspace · {isOnline ? 'Online' : 'Offline'}
            </Text>
          </View>
          <View style={[styles.roleBadge, { borderColor: C.accent + '44', backgroundColor: C.accent + '16' }]}>
            <Text style={styles.roleBadgeText}>{user?.role}</Text>
          </View>
        </Animated.View>

        <View style={styles.metricsRow}>
          <View style={styles.metricBox}>
            <Text style={styles.metricValue}>{tasks.length}</Text>
            <Text style={styles.metricLabel}>Active tasks</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricValue}>{pendingOpsCount}</Text>
            <Text style={styles.metricLabel}>Pending sync</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={[styles.metricValue, { color: isOnline ? C.success : C.danger }]}>
              {isOnline ? 'On' : 'Off'}
            </Text>
            <Text style={styles.metricLabel}>{isSyncing ? 'Syncing' : 'Network'}</Text>
          </View>
        </View>

        <View style={styles.hero}>
          <LinearGradient colors={['rgba(29,106,255,0.26)', 'rgba(13,21,32,0.85)']} style={styles.heroCard}>
            <Text style={styles.heroTitle}>Task inbox</Text>
            <Text style={styles.heroText}>
              Review assignments, check in on site, upload evidence, and close work with a proper audit trail.
            </Text>
            <View style={styles.heroActions}>
              {canCreate ? (
                <TouchableOpacity style={styles.primaryBtn} onPress={() => router.push('/tasks/new')}>
                  <Text style={styles.primaryBtnText}>New task</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => router.push('/map')}>
                <Text style={styles.secondaryBtnText}>Open map</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </View>

        <View style={styles.searchWrap}>
          <TextInput
            style={styles.search}
            placeholder="Search tasks"
            placeholderTextColor={C.textMuted}
            value={query}
            onChangeText={setQuery}
          />
        </View>

        <View style={styles.inboxHeader}>
          <Text style={styles.sectionTitle}>Assigned work</Text>
          <View style={styles.syncStatusPill}>
            <Text style={styles.syncStatusText}>{isOnline ? 'Live' : 'Offline'}</Text>
          </View>
        </View>

        {loading && !refreshing ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={C.accent} size="large" />
          </View>
        ) : (
          <FlatList
            data={filteredTasks}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.accent} />}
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
    Animated.timing(anim, { toValue: 1, duration: 320, useNativeDriver: true }).start();
  }, [anim]);

  return (
    <Animated.View style={[styles.emptyWrap, { opacity: anim }]}>
      <Text style={styles.emptyIcon}>0</Text>
      <Text style={styles.emptyTitle}>No tasks yet</Text>
      <Text style={styles.emptySub}>Pull to refresh or create a new task if you have supervisor access.</Text>
    </Animated.View>
  );
}

function getTimeOfDay() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

function mapTaskDtoToLocal(task: TaskDto): LocalTask {
  return {
    id: task.id,
    issue_id: task.issueId,
    title: task.title,
    description: task.description,
    category: task.category,
    status: task.status as any,
    latitude: task.latitude,
    longitude: task.longitude,
    checklist: task.checklist,
    version: task.version,
    assigned_at: task.assignedAt,
    updated_at: task.updatedAt,
  };
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
  headerGreeting: { fontSize: 13, color: C.textSub },
  headerName: { fontSize: 22, fontWeight: '800', color: C.text },
  headerSub: { fontSize: 12, color: C.textMuted, marginTop: 2 },
  roleBadge: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5 },
  roleBadgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0, color: C.text },
  metricsRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginBottom: 12 },
  metricBox: {
    flex: 1,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    padding: 12,
  },
  metricValue: { color: C.text, fontSize: 20, fontWeight: '900' },
  metricLabel: { color: C.textSub, fontSize: 11, marginTop: 3 },
  hero: { paddingHorizontal: 16, marginBottom: 12 },
  heroCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(29,106,255,0.26)',
    padding: 16,
    overflow: 'hidden',
  },
  heroTitle: { color: C.text, fontSize: 20, fontWeight: '900' },
  heroText: { color: C.textSub, fontSize: 13, lineHeight: 18, marginTop: 6 },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  primaryBtn: {
    backgroundColor: C.accent,
    borderRadius: 12,
    height: 42,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  secondaryBtn: {
    backgroundColor: C.card2,
    borderRadius: 12,
    height: 42,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },
  secondaryBtnText: { color: C.text, fontWeight: '800', fontSize: 13 },
  searchWrap: { paddingHorizontal: 16, marginBottom: 10 },
  search: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    height: 46,
    paddingHorizontal: 14,
    color: C.text,
  },
  inboxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 20, fontWeight: '900', color: C.text },
  syncStatusPill: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.card2,
    borderWidth: 1,
    borderColor: C.border,
  },
  syncStatusText: { color: C.textSub, fontWeight: '800', fontSize: 12 },
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  taskGlyph: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  taskGlyphText: { fontSize: 12, fontWeight: '900' },
  taskBody: { flex: 1, gap: 4 },
  taskTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  taskTitle: { flex: 1, fontSize: 14, fontWeight: '800', color: C.text },
  statusPill: { borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  statusPillText: { fontSize: 10, fontWeight: '800', letterSpacing: 0 },
  taskDesc: { fontSize: 12, color: C.textSub },
  taskMeta: { fontSize: 11, color: C.textMuted },
  chevron: { fontSize: 17, color: C.textMuted, fontWeight: '800' },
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
  emptySub: { fontSize: 13, color: C.textSub, textAlign: 'center', paddingHorizontal: 24 },
});
