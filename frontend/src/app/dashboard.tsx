import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../services/api";
import { C, gradients, STATUS_META } from "../theme/colors";

cdimport { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../services/api";
import { blockchainService, ChainTaskRecord } from "../services/blockchain";
import { C, gradients, STATUS_META } from "../theme/colors";

type LeaderboardEntry = {
  id: string;
  name: string;
  completed: number;
  onTimeRate: number;
  avgTimeHours: number;
};

type Stats = {
  total: number;
  open: number;
  resolved: number;
  overdue: number;
  byStatus: { status: string; count: number }[];
  workerLeaderboard: LeaderboardEntry[];
};

// ── Stat card ─────────────────────────────────────────────────────────────────

function StatCard({
  value,
  label,
  color,
  icon,
  index,
  subtitle,
}: {
  value: number;
  label: string;
  color: string;
  icon: string;
  index: number;
  subtitle?: string;
}) {
  const slideAnim = useRef(new Animated.Value(20)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: 0, duration: 340, delay: index * 70, useNativeDriver: true }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 340, delay: index * 70, useNativeDriver: true }),
    ]).start();
  }, []);
  return (
    <Animated.View style={{ opacity: opacityAnim, transform: [{ translateY: slideAnim }], width: '48%' }}>
      <View style={[styles.statCard, { borderColor: color + '30' }]}>
        <LinearGradient
          colors={[color + '16', 'transparent']}
          style={StyleSheet.absoluteFill}
          start={[0, 0]}
          end={[1, 1]}
        />
        <View style={styles.statCardHeader}>
          <Text style={[styles.statIcon]}>{icon}</Text>
          <Text style={[styles.statVal, { color }]}>{value}</Text>
        </View>
        <Text style={styles.statLabel}>{label}</Text>
        {subtitle ? <Text style={styles.statSubtitle}>{subtitle}</Text> : null}
      </View>
    </Animated.View>
  );
}

// ── Blockchain ledger panel ───────────────────────────────────────────────────

function BlockchainPanel({ records }: { records: ChainTaskRecord[] }) {
  const [expanded, setExpanded] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 500, delay: 200, useNativeDriver: true }).start();
  }, []);

  return (
    <Animated.View style={[styles.chainPanel, { opacity: anim }]}>
      <LinearGradient
        colors={['rgba(245,158,11,0.08)', 'transparent']}
        style={[StyleSheet.absoluteFill, { borderRadius: 20 }]}
      />
      <TouchableOpacity style={styles.chainPanelHeader} onPress={() => setExpanded((e) => !e)}>
        <View style={styles.chainPanelLeft}>
          <View style={styles.chainIconBox}>
            <Text style={styles.chainIconText}>⛓</Text>
          </View>
          <View>
            <Text style={styles.chainPanelTitle}>Blockchain Ledger</Text>
            <Text style={styles.chainPanelSub}>{records.length} tasks recorded on Ethereum Sepolia</Text>
          </View>
        </View>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={C.chain} />
      </TouchableOpacity>

      {expanded && (
        <View style={styles.chainRecords}>
          {records.length === 0 ? (
            <Text style={styles.chainEmpty}>No tasks recorded yet this session.</Text>
          ) : (
            records.slice(0, 8).map((record) => (
              <View key={record.taskId} style={styles.chainRecord}>
                <View style={styles.chainRecordLeft}>
                  <View style={[styles.chainVerifiedDot, { backgroundColor: record.verified ? C.success : C.warning }]} />
                  <View>
                    <Text style={styles.chainRecordId} numberOfLines={1}>
                      {record.taskId.slice(0, 20)}…
                    </Text>
                    <Text style={styles.chainRecordHash} numberOfLines={1}>
                      {record.txHash.slice(0, 22)}…
                    </Text>
                  </View>
                </View>
                <View style={styles.chainRecordRight}>
                  <Text style={styles.chainRecordBlock}>#{record.blockNumber.toLocaleString()}</Text>
                  {record.verified && (
                    <View style={styles.chainVerifiedBadge}>
                      <Text style={styles.chainVerifiedText}>✓ Verified</Text>
                    </View>
                  )}
                </View>
              </View>
            ))
          )}
        </View>
      )}
    </Animated.View>
  );
}

// ── Main dashboard screen ─────────────────────────────────────────────────────

export default function DashboardScreen() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [chainRecords, setChainRecords] = useState<ChainTaskRecord[]>([]);

  const headerAnim = useRef(new Animated.Value(0)).current;

  const loadStats = useCallback(async () => {
    try {
      const res = await api.get("/tasks/stats");
      setStats(res.data);
    } catch (e) {
      console.warn("Error loading stats", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    Animated.timing(headerAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    const t = setTimeout(() => void loadStats(), 0);
    return () => clearTimeout(t);
  }, []);

  // Refresh blockchain records
  useEffect(() => {
    setChainRecords(blockchainService.getAllRecords());
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadStats();
    setChainRecords(blockchainService.getAllRecords());
  }, [loadStats]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={C.accent} size="large" />
        <Text style={styles.centerText}>Loading analytics…</Text>
      </View>
    );
  }

  const resolveRate =
    stats && stats.total > 0
      ? Math.round((stats.resolved / stats.total) * 100)
      : 0;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} />
      }
    >
      {/* Header */}
      <Animated.View style={[styles.pageHeader, { opacity: headerAnim }]}>
        <View>
          <Text style={styles.pageTitle}>Analytics</Text>
          <Text style={styles.pageSubtitle}>Real-time performance & blockchain ledger</Text>
        </View>
        <TouchableOpacity style={styles.refreshBtn} onPress={loadStats}>
          <LinearGradient colors={gradients.primary} style={styles.refreshBtnGradient} start={[0,0]} end={[1,1]}>
            <Ionicons name="refresh" size={18} color="#fff" />
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>

      {/* Resolve rate hero bar */}
      <View style={styles.resolveCard}>
        <LinearGradient
          colors={['rgba(37,99,235,0.20)', 'rgba(16,185,129,0.15)']}
          style={[StyleSheet.absoluteFill, { borderRadius: 20 }]}
          start={[0, 0]}
          end={[1, 0]}
        />
        <View style={styles.resolveRow}>
          <View>
            <Text style={styles.resolveLabel}>Resolution rate</Text>
            <Text style={styles.resolveRate}>{resolveRate}%</Text>
          </View>
          <View style={styles.resolveBarWrap}>
            <View style={styles.resolveBar}>
              <LinearGradient
                colors={['#2563EB', '#10B981']}
                style={[styles.resolveBarFill, { width: `${resolveRate}%` }]}
                start={[0, 0]}
                end={[1, 0]}
              />
            </View>
            <Text style={styles.resolveBarLabel}>{stats?.resolved || 0} of {stats?.total || 0} resolved</Text>
          </View>
        </View>
      </View>

      {/* Stats grid */}
      <View style={styles.statsGrid}>
        <StatCard value={stats?.total || 0} label="Total tasks" color={C.accentMid} icon="◎" index={0} />
        <StatCard value={stats?.open || 0} label="Active / Open" color={C.warning} icon="⚙" index={1} subtitle="In progress" />
        <StatCard value={stats?.resolved || 0} label="Resolved" color={C.success} icon="✓" index={2} subtitle="Closed" />
        <StatCard value={stats?.overdue || 0} label="Overdue" color={C.danger} icon="⊗" index={3} subtitle="Past due date" />
      </View>

      {/* Blockchain ledger */}
      <BlockchainPanel records={chainRecords} />

      {/* Leaderboard */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Worker Leaderboard</Text>
          <View style={styles.sectionBadge}>
            <Ionicons name="trophy" size={12} color={C.chain} />
            <Text style={styles.sectionBadgeText}>Top performers</Text>
          </View>
        </View>
        <Text style={styles.sectionDesc}>
          Ranked by task completion with on-time rate and average turnaround.
        </Text>

        {stats?.workerLeaderboard && stats.workerLeaderboard.length > 0 ? (
          <View style={styles.leaderList}>
            {stats.workerLeaderboard.map((item, idx) => (
              <View key={item.id} style={styles.leaderRow}>
                <View style={[
                  styles.rankBadge,
                  idx === 0 && { backgroundColor: '#F59E0B22', borderColor: '#F59E0B50' },
                  idx === 1 && { backgroundColor: '#94A3B822', borderColor: '#94A3B850' },
                  idx === 2 && { backgroundColor: '#B45309' + '22', borderColor: '#B45309' + '50' },
                ]}>
                  <Text style={[
                    styles.rankText,
                    idx === 0 && { color: '#F59E0B' },
                    idx === 1 && { color: '#94A3B8' },
                    idx === 2 && { color: '#B45309' },
                  ]}>#{idx + 1}</Text>
                </View>

                <View style={styles.leaderInfo}>
                  <Text style={styles.leaderName}>{item.name}</Text>
                  <View style={styles.leaderMetaRow}>
                    <View style={styles.metaChip}>
                      <Ionicons name="time-outline" size={10} color={C.textMuted} />
                      <Text style={styles.metaChipText}>{item.onTimeRate}% on-time</Text>
                    </View>
                    <View style={styles.metaChip}>
                      <Ionicons name="hourglass-outline" size={10} color={C.textMuted} />
                      <Text style={styles.metaChipText}>{item.avgTimeHours}h avg</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.leaderScore}>
                  <Text style={styles.scoreNum}>{item.completed}</Text>
                  <Text style={styles.scoreLabel}>done</Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyBox}>
            <Ionicons name="trophy-outline" size={32} color={C.textMuted} />
            <Text style={styles.emptyText}>No worker statistics yet.</Text>
          </View>
        )}
      </View>

      {/* Tasks by status */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Status Breakdown</Text>
        {stats?.byStatus && stats.byStatus.length > 0 ? (
          <View style={styles.statusList}>
            {stats.byStatus.map((item) => {
              const meta = STATUS_META[item.status];
              const max = Math.max(...stats.byStatus.map((s) => s.count), 1);
              const pct = (item.count / max) * 100;
              return (
                <View key={item.status} style={styles.statusRow}>
                  <View style={styles.statusLeft}>
                    <Text style={styles.statusIcon}>{meta?.icon || '◎'}</Text>
                    <Text style={styles.statusName}>{meta?.label || item.status}</Text>
                  </View>
                  <View style={styles.statusBarWrap}>
                    <View style={styles.statusBar}>
                      <View
                        style={[
                          styles.statusBarFill,
                          { width: `${pct}%`, backgroundColor: meta?.color || C.accentMid },
                        ]}
                      />
                    </View>
                  </View>
                  <View style={[styles.statusCount, { backgroundColor: (meta?.color || C.accentMid) + '20' }]}>
                    <Text style={[styles.statusCountText, { color: meta?.color || C.accentMid }]}>
                      {item.count}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          <Text style={styles.emptyText}>No status data available.</Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 16, paddingBottom: 48 },
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 12 },
  centerText: { color: C.textSub, fontSize: 14 },

  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  pageTitle: { fontSize: 28, fontWeight: '900', color: C.text },
  pageSubtitle: { fontSize: 13, color: C.textSub, marginTop: 3 },
  refreshBtn: { borderRadius: 14, overflow: 'hidden' },
  refreshBtnGradient: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  resolveCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(37,99,235,0.25)',
    padding: 18,
    overflow: 'hidden',
  },
  resolveRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  resolveLabel: { fontSize: 11, color: C.textMuted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  resolveRate: { fontSize: 36, fontWeight: '900', color: C.text, marginTop: 2 },
  resolveBarWrap: { flex: 1, gap: 6 },
  resolveBar: { height: 8, borderRadius: 4, backgroundColor: C.border, overflow: 'hidden' },
  resolveBarFill: { height: '100%', borderRadius: 4 },
  resolveBarLabel: { fontSize: 11, color: C.textSub, fontWeight: '600' },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    overflow: 'hidden',
    backgroundColor: C.card,
    gap: 6,
  },
  statCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statIcon: { fontSize: 18 },
  statVal: { fontSize: 32, fontWeight: '900' },
  statLabel: { color: C.textSub, fontSize: 13, fontWeight: '700' },
  statSubtitle: { color: C.textMuted, fontSize: 11 },

  chainPanel: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.chain + '35',
    padding: 16,
    overflow: 'hidden',
    backgroundColor: C.card,
  },
  chainPanelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chainPanelLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chainIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.chainGlow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chainIconText: { fontSize: 18 },
  chainPanelTitle: { fontSize: 15, fontWeight: '800', color: C.text },
  chainPanelSub: { fontSize: 11, color: C.textSub, marginTop: 2 },
  chainRecords: { marginTop: 14, gap: 10 },
  chainEmpty: { color: C.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: 10 },
  chainRecord: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  chainRecordLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  chainVerifiedDot: { width: 8, height: 8, borderRadius: 4 },
  chainRecordId: { fontSize: 12, color: C.text, fontWeight: '700' },
  chainRecordHash: { fontSize: 10, color: C.textMuted, marginTop: 2 },
  chainRecordRight: { alignItems: 'flex-end', gap: 4 },
  chainRecordBlock: { fontSize: 10, color: C.chain, fontWeight: '700' },
  chainVerifiedBadge: {
    backgroundColor: C.successGlow,
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  chainVerifiedText: { fontSize: 9, color: C.success, fontWeight: '800' },

  sectionCard: {
    backgroundColor: C.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    padding: 18,
    gap: 14,
    overflow: 'hidden',
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: C.text },
  sectionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: C.chainGlow,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  sectionBadgeText: { fontSize: 10, color: C.chain, fontWeight: '800' },
  sectionDesc: { fontSize: 12, color: C.textSub, lineHeight: 17, marginTop: -6 },

  leaderList: { gap: 4 },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  rankBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: C.accentLight,
    borderWidth: 1,
    borderColor: C.accent + '40',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: { color: C.accentMid, fontWeight: '900', fontSize: 13 },
  leaderInfo: { flex: 1, gap: 4 },
  leaderName: { fontSize: 14, fontWeight: '800', color: C.text },
  leaderMetaRow: { flexDirection: 'row', gap: 8 },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.card2,
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  metaChipText: { fontSize: 9, color: C.textMuted, fontWeight: '700' },
  leaderScore: { alignItems: 'center' },
  scoreNum: { fontSize: 20, fontWeight: '900', color: C.success },
  scoreLabel: { fontSize: 9, color: C.textMuted, textTransform: 'uppercase', fontWeight: '700' },

  statusList: { gap: 10 },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, width: 110 },
  statusIcon: { fontSize: 14 },
  statusName: { color: C.textSub, fontSize: 12, fontWeight: '700', flex: 1 },
  statusBarWrap: { flex: 1 },
  statusBar: { height: 6, borderRadius: 3, backgroundColor: C.border, overflow: 'hidden' },
  statusBarFill: { height: '100%', borderRadius: 3 },
  statusCount: { minWidth: 34, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 4, alignItems: 'center' },
  statusCountText: { fontSize: 11, fontWeight: '900' },

  emptyBox: { alignItems: 'center', gap: 10, paddingVertical: 20 },
  emptyText: { color: C.textMuted, fontSize: 13, textAlign: 'center' },
});
