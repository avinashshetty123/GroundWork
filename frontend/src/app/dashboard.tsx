import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { api } from '../services/api';
import { Ionicons } from '@expo/vector-icons';

const C = {
  bg: '#050A14',
  card: '#0D1520',
  border: '#1C2B3A',
  accent: '#1D6AFF',
  text: '#E8EDF5',
  textSub: '#8AA0B6',
  textMuted: '#50657A',
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
};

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

export default function DashboardScreen() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStats = async () => {
    setLoading(true);
    try {
      const res = await api.get('/tasks/stats');
      setStats(res.data);
    } catch (e) {
      console.warn('Error loading stats', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStats();
  }, []);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={C.accent} size="large" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>Performance & Stats</Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={loadStats}>
          <Ionicons name="refresh" size={22} color={C.accent} />
        </TouchableOpacity>
      </View>

      {/* Stats Grid */}
      <View style={styles.grid}>
        <View style={styles.statCard}>
          <Text style={styles.statVal}>{stats?.total || 0}</Text>
          <Text style={styles.statLabel}>Total Tasks</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statVal, { color: C.warning }]}>{stats?.open || 0}</Text>
          <Text style={styles.statLabel}>Active / Open</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statVal, { color: C.success }]}>{stats?.resolved || 0}</Text>
          <Text style={styles.statLabel}>Resolved</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statVal, { color: C.danger }]}>{stats?.overdue || 0}</Text>
          <Text style={styles.statLabel}>Overdue Tasks</Text>
        </View>
      </View>

      {/* Leaderboard Section */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Worker Leaderboard</Text>
        <Text style={styles.sectionDesc}>Who completed the most tasks and met target completion times.</Text>
        
        {stats?.workerLeaderboard && stats.workerLeaderboard.length > 0 ? (
          <View style={styles.leaderboardList}>
            {stats.workerLeaderboard.map((item, index) => (
              <View key={item.id} style={styles.leaderRow}>
                <View style={styles.leaderRank}>
                  <Text style={styles.rankText}>#{index + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.leaderName}>{item.name}</Text>
                  <Text style={styles.leaderMeta}>
                    On-time: {item.onTimeRate}% · Avg: {item.avgTimeHours} hrs
                  </Text>
                </View>
                <View style={styles.leaderScore}>
                  <Text style={styles.scoreText}>{item.completed}</Text>
                  <Text style={styles.scoreLabel}>done</Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.emptyText}>No worker completion statistics yet.</Text>
        )}
      </View>

      {/* Tasks by Status */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Tasks by Status</Text>
        {stats?.byStatus && stats.byStatus.length > 0 ? (
          <View style={styles.statusList}>
            {stats.byStatus.map((item) => (
              <View key={item.status} style={styles.statusRow}>
                <Text style={styles.statusName}>{item.status}</Text>
                <View style={styles.statusCountPill}>
                  <Text style={styles.statusCountText}>{item.count}</Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.emptyText}>No status information available.</Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  title: { fontSize: 24, fontWeight: '900', color: C.text },
  refreshBtn: { padding: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: {
    width: '48%',
    backgroundColor: C.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statVal: { color: C.accent, fontSize: 28, fontWeight: '900' },
  statLabel: { color: C.textSub, fontSize: 12, marginTop: 4, fontWeight: '600' },
  sectionCard: {
    backgroundColor: C.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 12,
  },
  sectionTitle: { color: C.text, fontSize: 18, fontWeight: '800' },
  sectionDesc: { color: C.textSub, fontSize: 13, lineHeight: 18 },
  leaderboardList: { marginTop: 6, gap: 10 },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  leaderRank: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(29,106,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: { color: C.accent, fontWeight: '800', fontSize: 13 },
  leaderName: { color: C.text, fontWeight: '800', fontSize: 14 },
  leaderMeta: { color: C.textSub, fontSize: 11, marginTop: 2 },
  leaderScore: { alignItems: 'center' },
  scoreText: { color: C.success, fontSize: 16, fontWeight: '900' },
  scoreLabel: { color: C.textMuted, fontSize: 9, textTransform: 'uppercase' },
  statusList: { gap: 8 },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  statusName: { color: C.textSub, fontSize: 13, fontWeight: '700' },
  statusCountPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(115,131,153,0.12)',
  },
  statusCountText: { color: C.text, fontWeight: '800', fontSize: 11 },
  emptyText: { color: C.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: 12 },
});
