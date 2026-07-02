import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { getLocalTasks, LocalTask, saveTasksLocal } from "../database/helpers";
import { taskService, TaskDto } from "../services/tasks";
import { useAuthStore } from "../store/authStore";
import { useSyncStore } from "../store/syncStore";
import { C, STATUS_META, gradients } from "../theme/colors";

const { width: SW } = Dimensions.get("window");

// ── Metric card ───────────────────────────────────────────────────────────────

function MetricCard({
  value,
  label,
  color,
  icon,
  index,
}: {
  value: string | number;
  label: string;
  color: string;
  icon: string;
  index: number;
}) {
  const slideAnim = useRef(new Animated.Value(20)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 360,
        delay: index * 80,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 360,
        delay: index * 80,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <Animated.View style={{ opacity: opacityAnim, transform: [{ translateY: slideAnim }], flex: 1 }}>
      <View style={[styles.metricCard, { borderColor: color + "30" }]}>
        <LinearGradient
          colors={[color + "14", "transparent"]}
          style={StyleSheet.absoluteFill}
          start={[0, 0]}
          end={[1, 1]}
        />
        <Text style={[styles.metricIcon]}>{icon}</Text>
        <Text style={[styles.metricValue, { color }]}>{value}</Text>
        <Text style={styles.metricLabel}>{label}</Text>
      </View>
    </Animated.View>
  );
}

// ── Task card ─────────────────────────────────────────────────────────────────

function TaskCard({
  item,
  index,
  onPress,
  chainVerified,
}: {
  item: LocalTask;
  index: number;
  onPress: () => void;
  chainVerified?: boolean;
}) {
  const slideAnim = useRef(new Animated.Value(30)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 280,
        delay: index * 50,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 280,
        delay: index * 50,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const meta = STATUS_META[item.status] || { color: C.textMuted, label: item.status, icon: "◎" };

  return (
    <Animated.View
      style={{
        opacity: opacityAnim,
        transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
      }}
    >
      <TouchableOpacity
        style={styles.taskCard}
        onPress={onPress}
        onPressIn={() =>
          Animated.spring(scaleAnim, { toValue: 0.975, useNativeDriver: true }).start()
        }
        onPressOut={() =>
          Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, tension: 200, friction: 12 }).start()
        }
        activeOpacity={1}
      >
        <LinearGradient
          colors={[C.card2, C.card]}
          style={StyleSheet.absoluteFill}
          start={[0, 0]}
          end={[1, 1]}
        />

        {/* Left glyph */}
        <View style={[styles.taskGlyph, { backgroundColor: meta.color + "18" }]}>
          <Text style={[styles.taskGlyphIcon, { color: meta.color }]}>{meta.icon}</Text>
          <Text style={[styles.taskGlyphText, { color: meta.color }]}>
            {item.category.slice(0, 2).toUpperCase()}
          </Text>
        </View>

        {/* Body */}
        <View style={styles.taskBody}>
          <View style={styles.taskTopRow}>
            <Text style={styles.taskTitle} numberOfLines={1}>
              {item.title}
            </Text>
            <View style={[styles.statusPill, { backgroundColor: meta.color + "1A" }]}>
              <Text style={[styles.statusPillText, { color: meta.color }]}>{meta.label}</Text>
            </View>
          </View>

          <Text style={styles.taskDesc} numberOfLines={2}>
            {item.description || "No description provided."}
          </Text>

          <View style={styles.taskFooterRow}>
            <View style={styles.taskCoordBadge}>
              <Ionicons name="location-outline" size={10} color={C.textMuted} />
              <Text style={styles.taskMeta}>
                {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
              </Text>
            </View>

            {chainVerified && (
              <View style={styles.chainBadge}>
                <Text style={styles.chainBadgeText}>⛓ On-chain</Text>
              </View>
            )}
          </View>
        </View>

        <Ionicons name="chevron-forward" size={16} color={C.textMuted} style={{ marginLeft: 4 }} />
      </TouchableOpacity>
    </Animated.View>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────────

function EmptyState() {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View style={[styles.emptyWrap, { opacity: anim }]}>
      <View style={styles.emptyIconBox}>
        <Ionicons name="clipboard-outline" size={36} color={C.textMuted} />
      </View>
      <Text style={styles.emptyTitle}>No tasks yet</Text>
      <Text style={styles.emptySub}>
        Pull to refresh, or create a new task if you have supervisor access.
      </Text>
    </Animated.View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { isOnline, pendingOpsCount, isSyncing } = useSyncStore();
  const [tasks, setTasks] = useState<LocalTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("ALL");

  const headerAnim = useRef(new Animated.Value(0)).current;
  const heroAnim = useRef(new Animated.Value(0)).current;

  const STATUS_FILTERS = ["ALL", "IN_PROGRESS", "ASSIGNED", "RESOLVED", "BLOCKED"];

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      if (isOnline) {
        const remote = await taskService.getTasks();
        if (remote?.length) {
          await saveTasksLocal(remote);
          setTasks(remote.map(mapTaskDtoToLocal));
          return;
        }
      }
      const cached = await getLocalTasks();
      setTasks(cached);
    } catch {
      const cached = await getLocalTasks();
      setTasks(cached);
    } finally {
      setLoading(false);
    }
  }, [isOnline]);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(headerAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.timing(heroAnim, { toValue: 1, duration: 500, delay: 100, useNativeDriver: true }),
    ]).start();
    const t = setTimeout(() => void loadTasks(), 0);
    return () => clearTimeout(t);
  }, []);

  const filteredTasks = useMemo(() => {
    let result = tasks;
    if (activeFilter !== "ALL") {
      result = result.filter((t) => t.status === activeFilter);
    }
    const needle = query.trim().toLowerCase();
    if (!needle) return result;
    return result.filter(
      (t) =>
        t.title.toLowerCase().includes(needle) ||
        (t.description || "").toLowerCase().includes(needle) ||
        t.status.toLowerCase().includes(needle) ||
        t.category.toLowerCase().includes(needle)
    );
  }, [query, tasks, activeFilter]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadTasks();
    } finally {
      setRefreshing(false);
    }
  }, [loadTasks]);

  const canCreate = user?.role === "ADMIN" || user?.role === "SUPERVISOR";

  // Counts
  const inProgress = tasks.filter((t) => t.status === "IN_PROGRESS").length;
  const resolved = tasks.filter((t) => t.status === "RESOLVED" || t.status === "VERIFIED").length;
  const blocked = tasks.filter((t) => t.status === "BLOCKED" || t.status === "ESCALATED").length;

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safe}>
        {/* ── Header ── */}
        <Animated.View style={[styles.header, { opacity: headerAnim }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerGreeting}>
              Good {getTimeOfDay()},{" "}
              <Text style={styles.headerName}>{user?.name?.split(" ")[0]}</Text>
            </Text>
            <View style={styles.headerMeta}>
              <View style={[styles.onlineDot, { backgroundColor: isOnline ? C.success : C.danger }]} />
              <Text style={styles.headerSub}>
                {user?.role} · {isOnline ? (isSyncing ? "Syncing…" : "Live") : "Offline"}
              </Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            {pendingOpsCount > 0 && (
              <View style={styles.pendingBadge}>
                <Text style={styles.pendingBadgeText}>{pendingOpsCount}</Text>
              </View>
            )}
            <View style={styles.avatarBox}>
              <Text style={styles.avatarText}>
                {user?.name?.charAt(0).toUpperCase() || "U"}
              </Text>
            </View>
          </View>
        </Animated.View>

        {/* ── Metrics row ── */}
        <View style={styles.metricsRow}>
          <MetricCard value={tasks.length} label="Total" color={C.accentMid} icon="◎" index={0} />
          <MetricCard value={inProgress} label="Active" color={C.teal} icon="⚙" index={1} />
          <MetricCard value={resolved} label="Done" color={C.success} icon="✓" index={2} />
          <MetricCard value={blocked} label="Blocked" color={C.danger} icon="⊗" index={3} />
        </View>

        {/* ── Hero card ── */}
        <Animated.View style={[styles.heroWrap, { opacity: heroAnim }]}>
          <LinearGradient
            colors={["rgba(37,99,235,0.28)", "rgba(4,12,24,0.92)"]}
            style={styles.heroCard}
            start={[0, 0]}
            end={[1, 1]}
          >
            <View style={styles.heroContent}>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroLabel}>FIELD OPS</Text>
                <Text style={styles.heroTitle}>Task Inbox</Text>
                <Text style={styles.heroText}>
                  Review assignments, check in on site, and close work with a full audit trail.
                </Text>
              </View>
              <View style={styles.heroActions}>
                {canCreate && (
                  <TouchableOpacity
                    style={styles.heroPrimaryBtn}
                    onPress={() => router.push("/tasks/new")}
                  >
                    <LinearGradient
                      colors={gradients.primary}
                      style={styles.heroBtnGradient}
                      start={[0, 0]}
                      end={[1, 0]}
                    >
                      <Ionicons name="add" size={16} color="#fff" />
                      <Text style={styles.heroBtnText}>New task</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.heroSecondaryBtn}
                  onPress={() => router.push("/map")}
                >
                  <Ionicons name="map-outline" size={16} color={C.textSub} />
                  <Text style={styles.heroSecondaryText}>Map</Text>
                </TouchableOpacity>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>

        {/* ── Search ── */}
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={16} color={C.textMuted} style={styles.searchIcon} />
          <TextInput
            style={styles.search}
            placeholder="Search tasks…"
            placeholderTextColor={C.textMuted}
            value={query}
            onChangeText={setQuery}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery("")} style={styles.searchClear}>
              <Ionicons name="close-circle" size={16} color={C.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* ── Status filter pills ── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filtersWrap}
          contentContainerStyle={styles.filtersContent}
        >
          {STATUS_FILTERS.map((f) => (
            <TouchableOpacity
              key={f}
              style={[styles.filterPill, activeFilter === f && styles.filterPillActive]}
              onPress={() => setActiveFilter(f)}
            >
              <Text style={[styles.filterPillText, activeFilter === f && styles.filterPillTextActive]}>
                {f === "ALL" ? "All" : STATUS_META[f]?.label || f}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* ── Section header ── */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {activeFilter === "ALL" ? "Assigned work" : (STATUS_META[activeFilter]?.label || activeFilter)}
          </Text>
          <Text style={styles.sectionCount}>{filteredTasks.length} tasks</Text>
        </View>

        {/* ── Task list ── */}
        {loading && !refreshing ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={C.accent} size="large" />
            <Text style={styles.loadingText}>Loading tasks…</Text>
          </View>
        ) : (
          <FlatList
            data={filteredTasks}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={refresh}
                tintColor={C.accent}
              />
            }
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={<EmptyState />}
            renderItem={({ item, index }) => (
              <TaskCard
                item={item}
                index={index}
                onPress={() => router.push(`/tasks/${item.id}`)}
                chainVerified={false}
              />
            )}
          />
        )}
      </SafeAreaView>
    </View>
  );
}

function getTimeOfDay() {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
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

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 14,
  },
  headerGreeting: { fontSize: 20, color: C.textSub, fontWeight: "500" },
  headerName: { color: C.text, fontWeight: "800" },
  headerMeta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  onlineDot: { width: 7, height: 7, borderRadius: 4 },
  headerSub: { fontSize: 12, color: C.textMuted, fontWeight: "600" },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  pendingBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.warning,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  pendingBadgeText: { fontSize: 10, fontWeight: "900", color: "#000" },
  avatarBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: C.accentLight,
    borderWidth: 1.5,
    borderColor: C.accent + "50",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 16, fontWeight: "800", color: C.accentMid },

  // Metrics
  metricsRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  metricCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    alignItems: "center",
    gap: 4,
    overflow: "hidden",
    backgroundColor: C.card,
  },
  metricIcon: { fontSize: 14, marginBottom: 2 },
  metricValue: { fontSize: 20, fontWeight: "900", color: C.text },
  metricLabel: { fontSize: 10, color: C.textMuted, fontWeight: "700", textTransform: "uppercase" },

  // Hero
  heroWrap: { paddingHorizontal: 16, marginBottom: 14 },
  heroCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "rgba(37,99,235,0.3)",
    overflow: "hidden",
    padding: 20,
  },
  heroContent: { gap: 14 },
  heroLabel: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 2,
    color: C.accentMid,
    marginBottom: 4,
  },
  heroTitle: { fontSize: 26, fontWeight: "900", color: C.text, lineHeight: 30 },
  heroText: { fontSize: 13, color: C.textSub, lineHeight: 19, marginTop: 4 },
  heroActions: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  heroPrimaryBtn: { borderRadius: 12, overflow: "hidden" },
  heroBtnGradient: {
    height: 44,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  heroSecondaryBtn: {
    height: 44,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.glass,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.glassBorder,
  },
  heroSecondaryText: { color: C.textSub, fontWeight: "700", fontSize: 14 },

  // Search
  searchWrap: {
    marginHorizontal: 16,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    height: 50,
    paddingHorizontal: 14,
    gap: 10,
  },
  searchIcon: {},
  search: { flex: 1, color: C.text, fontSize: 15 },
  searchClear: {},

  // Filters
  filtersWrap: { marginBottom: 12 },
  filtersContent: { paddingHorizontal: 16, gap: 8 },
  filterPill: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  filterPillActive: {
    backgroundColor: C.accentLight,
    borderColor: C.accent + "60",
  },
  filterPillText: { fontSize: 12, fontWeight: "700", color: C.textSub },
  filterPillTextActive: { color: C.accentMid },

  // Section header
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 20, fontWeight: "900", color: C.text },
  sectionCount: {
    fontSize: 12,
    color: C.textMuted,
    fontWeight: "700",
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },

  // Task list
  listContent: { paddingHorizontal: 16, paddingBottom: 32 },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, marginTop: 60 },
  loadingText: { color: C.textSub, fontSize: 14 },

  // Task card
  taskCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: 18,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
  },
  taskGlyph: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  taskGlyphIcon: { fontSize: 16 },
  taskGlyphText: { fontSize: 9, fontWeight: "900" },
  taskBody: { flex: 1, gap: 5 },
  taskTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  taskTitle: { flex: 1, fontSize: 15, fontWeight: "800", color: C.text },
  statusPill: {
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusPillText: { fontSize: 10, fontWeight: "800" },
  taskDesc: { fontSize: 12, color: C.textSub, lineHeight: 17 },
  taskFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  taskCoordBadge: { flexDirection: "row", alignItems: "center", gap: 4 },
  taskMeta: { fontSize: 10, color: C.textMuted },
  chainBadge: {
    backgroundColor: C.chainGlow,
    borderWidth: 1,
    borderColor: C.chain + "50",
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  chainBadgeText: { fontSize: 9, color: C.chain, fontWeight: "800" },

  // Empty
  emptyWrap: { alignItems: "center", paddingTop: 80, gap: 12 },
  emptyIconBox: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: { fontSize: 20, fontWeight: "800", color: C.text },
  emptySub: {
    fontSize: 13,
    color: C.textSub,
    textAlign: "center",
    paddingHorizontal: 32,
    lineHeight: 19,
  },
});
