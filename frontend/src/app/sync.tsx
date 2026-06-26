import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getPendingMediaUploads, getPendingOperations, PendingMediaUpload, PendingOperation } from '../database/helpers';
import { useSyncStore } from '../store/syncStore';
import { syncPending } from '../sync/syncEngine';

const C = {
  bg: '#050A14',
  card: '#0D1520',
  border: '#1C2B3A',
  accent: '#1D6AFF',
  text: '#E8EDF5',
  textSub: '#8AA0B6',
  textMuted: '#50657A',
  danger: '#EF4444',
  success: '#10B981',
};

export default function SyncScreen() {
  const { isOnline, isSyncing, pendingOpsCount, pendingMediaCount, lastSyncedAt, syncErrors, clearSyncErrors, updateQueueCounts } =
    useSyncStore();
  const [opsQueue, setOpsQueue] = useState<PendingOperation[]>([]);
  const [mediaQueue, setMediaQueue] = useState<PendingMediaUpload[]>([]);
  const [loading, setLoading] = useState(true);

  const loadQueues = useCallback(async () => {
    const [ops, media] = await Promise.all([getPendingOperations(), getPendingMediaUploads()]);
    setOpsQueue(ops);
    setMediaQueue(media);
    updateQueueCounts(ops.length, media.length);
    setLoading(false);
  }, [updateQueueCounts]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadQueues();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadQueues, pendingOpsCount, pendingMediaCount, isSyncing]);

  const handleManualSync = async () => {
    await syncPending();
    await loadQueues();
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.title}>Sync center</Text>
        <Text style={styles.subtitle}>Queued operations and photo uploads are replayed here.</Text>
        <Row label="Network" value={isOnline ? 'Online' : 'Offline'} valueColor={isOnline ? C.success : C.danger} />
        <Row label="Engine" value={isSyncing ? 'Syncing' : 'Idle'} />
        <Row label="Last sync" value={lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : 'Never'} />

        <View style={styles.counterRow}>
          <Counter label="Operations" value={pendingOpsCount} />
          <Counter label="Photos" value={pendingMediaCount} />
        </View>

        <TouchableOpacity style={[styles.button, (!isOnline || isSyncing) && styles.buttonDisabled]} onPress={handleManualSync} disabled={!isOnline || isSyncing}>
          {isSyncing ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Sync now</Text>}
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={C.accent} />
        </View>
      ) : null}

      {opsQueue.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.section}>Pending operations</Text>
          {opsQueue.map((op) => (
            <View key={op.id} style={styles.logItem}>
              <Text style={styles.logTitle}>{op.operation_type.replace(/_/g, ' ')}</Text>
              <Text style={styles.logMeta}>Task {op.task_id} · {new Date(op.created_at).toLocaleString()}</Text>
              {op.error_message ? <Text style={styles.errorText}>{op.error_message}</Text> : null}
            </View>
          ))}
        </View>
      ) : null}

      {mediaQueue.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.section}>Pending media</Text>
          {mediaQueue.map((media) => (
            <View key={media.id} style={styles.logItem}>
              <Text style={styles.logTitle}>{media.tag} photo</Text>
              <Text style={styles.logMeta}>{media.local_file_path.split('/').pop()}</Text>
              {media.error_message ? <Text style={styles.errorText}>{media.error_message}</Text> : null}
            </View>
          ))}
        </View>
      ) : null}

      {syncErrors.length > 0 ? (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.section}>Recent errors</Text>
            <TouchableOpacity onPress={clearSyncErrors}>
              <Text style={styles.clear}>Clear</Text>
            </TouchableOpacity>
          </View>
          {syncErrors.map((err, idx) => (
            <Text key={idx} style={styles.errorText}>
              {err}
            </Text>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

function Row({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, valueColor ? { color: valueColor } : null]}>{value}</Text>
    </View>
  );
}

function Counter({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.counterCard}>
      <Text style={styles.counterNumber}>{value}</Text>
      <Text style={styles.counterLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  title: { color: C.text, fontSize: 24, fontWeight: '900' },
  subtitle: { color: C.textSub, fontSize: 13, lineHeight: 18 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rowLabel: { color: C.textSub },
  rowValue: { color: C.text, fontWeight: '700', textAlign: 'right' },
  counterRow: { flexDirection: 'row', gap: 10 },
  counterCard: {
    flex: 1,
    backgroundColor: '#111C2B',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 12,
    alignItems: 'center',
  },
  counterNumber: { color: C.accent, fontSize: 22, fontWeight: '900' },
  counterLabel: { color: C.textSub, fontSize: 11, marginTop: 2 },
  button: {
    backgroundColor: C.accent,
    borderRadius: 14,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontWeight: '800' },
  loading: { alignItems: 'center', paddingVertical: 12 },
  section: { color: C.text, fontWeight: '800', fontSize: 16 },
  logItem: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border, gap: 4 },
  logTitle: { color: C.text, fontWeight: '800' },
  logMeta: { color: C.textMuted, fontSize: 11 },
  errorText: { color: C.danger, fontSize: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  clear: { color: C.accent, fontWeight: '800' },
});
