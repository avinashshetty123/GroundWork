import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useSyncStore } from '../store/syncStore';
import { syncPending } from '../sync/syncEngine';
import { getPendingOperations, getPendingMediaUploads, PendingOperation, PendingMediaUpload } from '../database/helpers';
import { ThemedText } from '../components/themed-text';
import { ThemedView } from '../components/themed-view';
import { Spacing } from '../constants/theme';

export default function SyncScreen() {
  const {
    isOnline,
    isSyncing,
    pendingOpsCount,
    pendingMediaCount,
    lastSyncedAt,
    syncErrors,
    clearSyncErrors,
  } = useSyncStore();

  const [opsQueue, setOpsQueue] = useState<PendingOperation[]>([]);
  const [mediaQueue, setMediaQueue] = useState<PendingMediaUpload[]>([]);

  const loadQueues = useCallback(async () => {
    try {
      const ops = await getPendingOperations();
      const media = await getPendingMediaUploads();
      setOpsQueue(ops);
      setMediaQueue(media);
    } catch (e) {
      console.warn('Failed to load local DB queues:', e);
    }
  }, []);

  useEffect(() => {
    loadQueues();
  }, [loadQueues, pendingOpsCount, pendingMediaCount, isSyncing]);

  const handleManualSync = async () => {
    await syncPending();
    await loadQueues();
  };

  return (
    <ScrollView style={styles.container}>
      <ThemedView style={styles.card}>
        <ThemedText type="title">Sync Center</ThemedText>
        <ThemedText style={styles.subtitle}>
          Manage local databases and background queues.
        </ThemedText>

        <View style={styles.divider} />

        <View style={styles.row}>
          <ThemedText>Network Status:</ThemedText>
          <View style={[styles.pill, { backgroundColor: isOnline ? '#2e7d32' : '#c62828' }]}>
            <ThemedText style={styles.pillText}>{isOnline ? 'Online' : 'Offline'}</ThemedText>
          </View>
        </View>

        <View style={styles.row}>
          <ThemedText>Sync Engine Status:</ThemedText>
          <View style={[styles.pill, { backgroundColor: isSyncing ? '#ad1457' : '#37474f' }]}>
            <ThemedText style={styles.pillText}>{isSyncing ? 'Syncing...' : 'Idle'}</ThemedText>
          </View>
        </View>

        <View style={styles.row}>
          <ThemedText>Last Successful Sync:</ThemedText>
          <ThemedText style={styles.valueText}>
            {lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString() : 'Never'}
          </ThemedText>
        </View>

        <View style={styles.divider} />

        <View style={styles.counterRow}>
          <View style={styles.counterCard}>
            <ThemedText style={styles.counterNumber}>{pendingOpsCount}</ThemedText>
            <ThemedText style={styles.counterLabel}>Operations Queued</ThemedText>
          </View>

          <View style={styles.counterCard}>
            <ThemedText style={styles.counterNumber}>{pendingMediaCount}</ThemedText>
            <ThemedText style={styles.counterLabel}>Photos Queued</ThemedText>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.syncButton, (!isOnline || isSyncing) && styles.disabledButton]}
          disabled={!isOnline || isSyncing}
          onPress={handleManualSync}
        >
          {isSyncing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <ThemedText style={styles.syncButtonText}>Sync Queue Now</ThemedText>
          )}
        </TouchableOpacity>
        {!isOnline && (
          <ThemedText style={styles.warningText}>
            ⚠️ Connect to the internet to enable database syncing.
          </ThemedText>
        )}
      </ThemedView>

      {/* Sync Queue Logs */}
      {opsQueue.length > 0 && (
        <ThemedView style={styles.card}>
          <ThemedText style={styles.sectionHeader}>Pending Changes Log</ThemedText>
          {opsQueue.map((op) => (
            <View key={op.id} style={styles.logItem}>
              <ThemedText style={{ fontWeight: 'bold' }}>
                {op.operation_type.replace('_', ' ')}
              </ThemedText>
              <ThemedText type="small" style={{ color: '#aaa' }}>
                Task: {op.task_id} | Created: {new Date(op.created_at).toLocaleTimeString()}
              </ThemedText>
              {op.error_message && (
                <ThemedText type="small" style={{ color: '#e53935' }}>
                  Error: {op.error_message}
                </ThemedText>
              )}
            </View>
          ))}
        </ThemedView>
      )}

      {/* Media Queue Logs */}
      {mediaQueue.length > 0 && (
        <ThemedView style={styles.card}>
          <ThemedText style={styles.sectionHeader}>Pending Upload Photos</ThemedText>
          {mediaQueue.map((media) => (
            <View key={media.id} style={styles.logItem}>
              <ThemedText style={{ fontWeight: 'bold' }}>
                📷 {media.tag} Photo Evidence
              </ThemedText>
              <ThemedText type="small" style={{ color: '#aaa', fontSize: 10 }}>
                File: .../{media.local_file_path.split('/').pop()}
              </ThemedText>
              {media.error_message && (
                <ThemedText type="small" style={{ color: '#e53935' }}>
                  Error: {media.error_message}
                </ThemedText>
              )}
            </View>
          ))}
        </ThemedView>
      )}

      {/* Sync Errors */}
      {syncErrors.length > 0 && (
        <ThemedView style={styles.card}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <ThemedText style={[styles.sectionHeader, { color: '#e53935' }]}>Recent Sync Warnings</ThemedText>
            <TouchableOpacity onPress={clearSyncErrors}>
              <ThemedText style={{ color: '#0070f3', fontSize: 12 }}>Clear</ThemedText>
            </TouchableOpacity>
          </View>
          {syncErrors.map((err, idx) => (
            <View key={idx} style={styles.errorItem}>
              <ThemedText type="small" style={{ color: '#ffcdd2' }}>
                ⚠️ {err}
              </ThemedText>
            </View>
          ))}
        </ThemedView>
      )}
      <View style={{ height: 100 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.two,
    backgroundColor: '#222',
    marginBottom: Spacing.three,
    gap: Spacing.two,
  },
  subtitle: {
    color: '#aaa',
    fontSize: 14,
  },
  sectionHeader: {
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: Spacing.two,
  },
  divider: {
    height: 1,
    backgroundColor: '#444',
    marginVertical: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  valueText: {
    color: '#ccc',
  },
  pill: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Spacing.one,
  },
  pillText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  counterRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  counterCard: {
    flex: 1,
    backgroundColor: '#111',
    padding: Spacing.two,
    borderRadius: Spacing.one,
    alignItems: 'center',
  },
  counterNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#0070f3',
  },
  counterLabel: {
    fontSize: 10,
    color: '#aaa',
    marginTop: Spacing.half,
  },
  syncButton: {
    backgroundColor: '#0070f3',
    height: 50,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.two,
  },
  disabledButton: {
    backgroundColor: '#555',
  },
  syncButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  warningText: {
    color: '#ffb300',
    fontSize: 12,
    textAlign: 'center',
  },
  logItem: {
    paddingVertical: Spacing.two,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    gap: Spacing.half,
  },
  errorItem: {
    backgroundColor: '#3a1f22',
    padding: Spacing.two,
    borderRadius: Spacing.one,
    marginVertical: Spacing.half,
  },
  errorItemText: {
    color: '#ffebee',
  },
});
