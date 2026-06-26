import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View, TouchableOpacity, ScrollView, ActivityIndicator, Alert, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getLocalTaskById, queueOperation, LocalTask } from '../../../database/helpers';
import { useAuthStore } from '../../../store/authStore';
import { isValidTransition, TaskStatus } from '../../../sync/stateMachine';
import { ThemedText } from '../../../components/themed-text';
import { ThemedView } from '../../../components/themed-view';
import { Spacing } from '../../../constants/theme';

export default function TaskDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuthStore();

  const [task, setTask] = useState<LocalTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [supervisorNotes, setSupervisorNotes] = useState('');

  const loadTask = useCallback(async () => {
    try {
      setLoading(true);
      if (id) {
        const data = await getLocalTaskById(id);
        setTask(data);
      }
    } catch (e) {
      console.warn('Failed to load task details:', e);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTask();
  }, [loadTask]);

  const handleStatusChange = async (nextStatus: TaskStatus, additionalPayload = {}) => {
    if (!task) return;

    const allowed = isValidTransition(task.status, nextStatus, user?.role || 'WORKER');
    if (!allowed) {
      Alert.alert('Invalid Operation', `Cannot transition task from ${task.status} to ${nextStatus} as a ${user?.role}.`);
      return;
    }

    try {
      // Queue the change locally (optimistic update handles SQLite and log writes)
      await queueOperation({
        taskId: task.id,
        operationType: 'UPDATE_STATUS',
        payload: {
          status: nextStatus,
          timestamp: new Date().toISOString(),
          ...additionalPayload,
        },
      });

      Alert.alert('Success', `Task updated to ${nextStatus}. Changes queued for sync.`);
      // Reload task data to reflect UI updates
      await loadTask();
    } catch (e: any) {
      Alert.alert('Error', `Failed to update status: ${e.message}`);
    }
  };

  const handleReportBlocked = () => {
    Alert.prompt(
      'Report Blocked',
      'Please enter the reason why this task is blocked:',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Submit',
          onPress: (reason?: string) => {
            if (reason && reason.trim()) {
              handleStatusChange('BLOCKED', { reason });
            } else {
              Alert.alert('Required', 'A block reason is mandatory.');
            }
          },
        },
      ],
      'plain-text'
    );
  };

  // Supervisor Approvals
  const handleSupervisorReview = async (approve: boolean) => {
    if (!task) return;
    const nextStatus = approve ? 'VERIFIED' : 'REOPENED';
    
    try {
      await queueOperation({
        taskId: task.id,
        operationType: 'UPDATE_STATUS',
        payload: {
          status: nextStatus,
          notes: supervisorNotes,
          timestamp: new Date().toISOString(),
        },
      });

      Alert.alert(
        approve ? 'Verified' : 'Reopened',
        approve ? 'Task successfully verified and closed.' : 'Task reopened for revisions.'
      );
      setSupervisorNotes('');
      await loadTask();
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  if (loading) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ActivityIndicator size="large" />
      </ThemedView>
    );
  }

  if (!task) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText>Task details not found.</ThemedText>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <ThemedText style={{ color: '#fff' }}>Back to Inbox</ThemedText>
        </TouchableOpacity>
      </ThemedView>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backLink} onPress={() => router.back()}>
          <ThemedText style={{ color: '#0070f3', fontWeight: 'bold' }}>← Back to Tasks</ThemedText>
        </TouchableOpacity>
        <ThemedText type="title" style={styles.taskTitle}>{task.title}</ThemedText>
        <View style={[styles.statusBadge, getBadgeStyle(task.status)]}>
          <ThemedText style={styles.badgeText}>{task.status}</ThemedText>
        </View>
      </View>

      <ThemedView style={styles.card}>
        <ThemedText style={styles.sectionHeader}>Task Information</ThemedText>
        <ThemedText style={styles.descText}>{task.description || 'No description provided.'}</ThemedText>
        <View style={styles.metaRow}>
          <ThemedText style={styles.metaLabel}>Category:</ThemedText>
          <ThemedText style={styles.metaVal}>{task.category.toUpperCase().replace('_', ' ')}</ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText style={styles.metaLabel}>Location Coords:</ThemedText>
          <ThemedText style={styles.metaVal}>{task.latitude.toFixed(5)}, {task.longitude.toFixed(5)}</ThemedText>
        </View>
      </ThemedView>

      {/* Field Worker Action Controls */}
      {user?.role === 'WORKER' && (
        <ThemedView style={styles.card}>
          <ThemedText style={styles.sectionHeader}>Worker Controls</ThemedText>
          
          {task.status === 'ASSIGNED' && (
            <TouchableOpacity style={styles.actionBtn} onPress={() => handleStatusChange('ACCEPTED')}>
              <ThemedText style={styles.btnText}>Accept Task Assignment</ThemedText>
            </TouchableOpacity>
          )}

          {task.status === 'ACCEPTED' && (
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#ad1457' }]} onPress={() => handleStatusChange('EN_ROUTE')}>
              <ThemedText style={styles.btnText}>Start Travel (En Route)</ThemedText>
            </TouchableOpacity>
          )}

          {task.status === 'EN_ROUTE' && (
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: '#2e7d32' }]}
              onPress={() => router.push({ pathname: '/tasks/[id]/checkin', params: { id: task.id } })}
            >
              <ThemedText style={styles.btnText}>Check-in at Location</ThemedText>
            </TouchableOpacity>
          )}

          {task.status === 'ARRIVED' && (
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: '#00838f' }]}
              onPress={() => router.push({ pathname: '/tasks/[id]/verify', params: { id: task.id, mode: 'BEFORE' } })}
            >
              <ThemedText style={styles.btnText}>Capture Before Photo (Start Work)</ThemedText>
            </TouchableOpacity>
          )}

          {task.status === 'IN_PROGRESS' && (
            <View style={{ gap: Spacing.two }}>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: '#4527a0' }]}
                onPress={() => router.push({ pathname: '/tasks/[id]/verify', params: { id: task.id, mode: 'AFTER' } })}
              >
                <ThemedText style={styles.btnText}>Submit Proof & Complete Task</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#c62828' }]} onPress={handleReportBlocked}>
                <ThemedText style={styles.btnText}>Report Blocked / Cannot Proceed</ThemedText>
              </TouchableOpacity>
            </View>
          )}

          {task.status === 'BLOCKED' && (
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#00838f' }]} onPress={() => handleStatusChange('IN_PROGRESS')}>
              <ThemedText style={styles.btnText}>Clear Block (Restart Work)</ThemedText>
            </TouchableOpacity>
          )}

          {task.status === 'REOPENED' && (
            <TouchableOpacity style={styles.actionBtn} onPress={() => handleStatusChange('ACCEPTED')}>
              <ThemedText style={styles.btnText}>Re-accept Task</ThemedText>
            </TouchableOpacity>
          )}

          {task.status === 'RESOLVED' && (
            <ThemedText style={styles.infoText}>
              ✓ Completed. Awaiting supervisor review and verification.
            </ThemedText>
          )}

          {task.status === 'VERIFIED' && (
            <ThemedText style={[styles.infoText, { color: '#00e676' }]}>
              ★ Closed. This task has been verified and completed successfully.
            </ThemedText>
          )}
        </ThemedView>
      )}

      {/* Supervisor Action Controls */}
      {user?.role === 'SUPERVISOR' && (
        <ThemedView style={styles.card}>
          <ThemedText style={styles.sectionHeader}>Supervisor Verification</ThemedText>
          {task.status === 'RESOLVED' ? (
            <View style={{ gap: Spacing.two }}>
              <TextInput
                style={[styles.reviewInput, { backgroundColor: '#333', color: '#fff' }]}
                placeholder="Review notes / feedback..."
                placeholderTextColor="#999"
                value={supervisorNotes}
                onChangeText={setSupervisorNotes}
                multiline
              />
              <View style={styles.superButtonRow}>
                <TouchableOpacity
                  style={[styles.superBtn, { backgroundColor: '#2e7d32' }]}
                  onPress={() => handleSupervisorReview(true)}
                >
                  <ThemedText style={styles.btnText}>Approve & Close</ThemedText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.superBtn, { backgroundColor: '#c62828' }]}
                  onPress={() => handleSupervisorReview(false)}
                >
                  <ThemedText style={styles.btnText}>Reject & Reopen</ThemedText>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <ThemedText style={styles.infoText}>
              Current status: {task.status}. Supervisors can review once worker marks task RESOLVED.
            </ThemedText>
          )}
        </ThemedView>
      )}

      <View style={{ height: 100 }} />
    </ScrollView>
  );
}

function getBadgeStyle(status: string) {
  switch (status) {
    case 'ASSIGNED':
      return { backgroundColor: '#1565c0' };
    case 'ACCEPTED':
      return { backgroundColor: '#ff8f00' };
    case 'EN_ROUTE':
      return { backgroundColor: '#ad1457' };
    case 'ARRIVED':
      return { backgroundColor: '#2e7d32' };
    case 'IN_PROGRESS':
      return { backgroundColor: '#00838f' };
    case 'RESOLVED':
      return { backgroundColor: '#4527a0' };
    case 'VERIFIED':
      return { backgroundColor: '#00695c' };
    case 'REOPENED':
      return { backgroundColor: '#d84315' };
    case 'BLOCKED':
      return { backgroundColor: '#c62828' };
    default:
      return { backgroundColor: '#37474f' };
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: Spacing.three,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  backBtn: {
    backgroundColor: '#0070f3',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.one,
    marginTop: Spacing.three,
  },
  header: {
    marginBottom: Spacing.three,
    gap: Spacing.one,
  },
  backLink: {
    marginBottom: Spacing.two,
  },
  taskTitle: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.half,
    borderRadius: Spacing.one,
    marginTop: Spacing.one,
  },
  badgeText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  card: {
    backgroundColor: '#222',
    padding: Spacing.three,
    borderRadius: Spacing.two,
    marginBottom: Spacing.three,
    gap: Spacing.two,
  },
  sectionHeader: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  descText: {
    color: '#ccc',
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: Spacing.one,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  metaLabel: {
    color: '#888',
  },
  metaVal: {
    fontWeight: 'bold',
  },
  actionBtn: {
    backgroundColor: '#0070f3',
    height: 50,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  infoText: {
    color: '#aaa',
    textAlign: 'center',
    fontStyle: 'italic',
    padding: Spacing.two,
  },
  reviewInput: {
    minHeight: 80,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  superButtonRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  superBtn: {
    flex: 1,
    height: 48,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
