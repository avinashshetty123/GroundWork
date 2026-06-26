import React, { useEffect, useState } from 'react';
import { StyleSheet, View, TouchableOpacity, ScrollView, ActivityIndicator, Alert, Image, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { documentDirectory, makeDirectoryAsync, moveAsync, getInfoAsync } from 'expo-file-system/legacy';
import * as Location from 'expo-location';
import { getLocalTaskById, queueOperation, queueMediaUpload, LocalTask } from '../../../database/helpers';
import { ThemedText } from '../../../components/themed-text';
import { ThemedView } from '../../../components/themed-view';
import { Spacing } from '../../../constants/theme';
import { syncPending } from '../../../sync/syncEngine';

export default function VerifyScreen() {
  const router = useRouter();
  const { id, mode } = useLocalSearchParams<{ id: string; mode: 'BEFORE' | 'AFTER' }>();

  const [task, setTask] = useState<LocalTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [checklist, setChecklist] = useState<string[]>([]);
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      setLoading(true);
      if (!id) return;
      const t = await getLocalTaskById(id);
      setTask(t);
      if (t && t.checklist) {
        try {
          const list = JSON.parse(t.checklist);
          setChecklist(list);
        } catch (e) {
          console.warn('Failed to parse checklist JSON:', e);
        }
      }
    } catch (e) {
      console.warn('Failed to load task details:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleCapturePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Camera permission is required to capture evidence.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const originalUri = result.assets[0].uri;

        // Perform compression locally on device
        const manipResult = await ImageManipulator.manipulateAsync(
          originalUri,
          [{ resize: { width: 1200 } }],
          { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
        );

        // Move to permanent cache directory
        const dir = `${documentDirectory}evidence/`;
        // Ensure evidence folder exists
        const dirInfo = await getInfoAsync(dir);
        if (!dirInfo.exists) {
          await makeDirectoryAsync(dir, { intermediates: true });
        }

        const fileName = `evidence_${mode}_${Date.now()}.jpg`;
        const destPath = `${dir}${fileName}`;
        await moveAsync({
          from: manipResult.uri,
          to: destPath,
        });

        setImageUri(destPath);
      }
    } catch (e: any) {
      Alert.alert('Error', `Failed to capture photo: ${e.message}`);
    }
  };

  const handleToggleCheck = (index: number) => {
    setCheckedItems((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  const handleSubmit = async () => {
    if (!task) return;

    if (!imageUri) {
      Alert.alert('Photo Required', `Please capture a "${mode}" state photo to proceed.`);
      return;
    }

    // Verify all items are checked for completion
    if (mode === 'AFTER') {
      const unchecked = checklist.some((_, i) => !checkedItems[i]);
      if (unchecked) {
        Alert.alert('Compliance Check', 'All checklist inspection tasks must be completed before resolving the issue.');
        return;
      }
    }

    try {
      setSubmitting(true);

      // Get current coordinates for geotagged EXIF verification
      let gpsLat = task.latitude;
      let gpsLng = task.longitude;
      try {
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        gpsLat = loc.coords.latitude;
        gpsLng = loc.coords.longitude;
      } catch (locErr) {
        console.warn('Could not extract active GPS coordinate for EXIF geotagging, falling back:', locErr);
      }

      // 1. Queue the Media Upload
      await queueMediaUpload({
        taskId: task.id,
        localFilePath: imageUri,
        tag: mode,
        latitude: gpsLat,
        longitude: gpsLng,
      });

      // 2. Queue the Task Status Transition
      const nextStatus = mode === 'BEFORE' ? 'IN_PROGRESS' : 'RESOLVED';
      await queueOperation({
        taskId: task.id,
        operationType: 'UPDATE_STATUS',
        payload: {
          status: nextStatus,
          notes,
          checklist: JSON.stringify(checkedItems),
          timestamp: new Date().toISOString(),
        },
      });

      // Try background syncing immediately if online
      syncPending().catch((e) => console.warn('Background sync trigger failed:', e));

      Alert.alert('Success', `${mode === 'BEFORE' ? 'Inspection started' : 'Resolution submitted'}. Offline queue updated.`);
      router.replace(`/tasks/${task.id}`);
    } catch (e: any) {
      Alert.alert('Error', `Failed to log evidence: ${e.message}`);
    } finally {
      setSubmitting(false);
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
        <ThemedText>Task not found.</ThemedText>
      </ThemedView>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <ThemedView style={styles.headerCard}>
        <TouchableOpacity onPress={() => router.back()}>
          <ThemedText style={{ color: '#0070f3', fontWeight: 'bold' }}>← Cancel</ThemedText>
        </TouchableOpacity>
        <ThemedText type="title" style={styles.title}>
          {mode === 'BEFORE' ? 'Begin Site Inspection' : 'Submit Completion Evidence'}
        </ThemedText>
        <ThemedText style={styles.subtitle}>{task.title}</ThemedText>
      </ThemedView>

      {/* Photo Capture Section */}
      <ThemedView style={styles.card}>
        <ThemedText style={styles.sectionHeader}>Evidence Photo ({mode})</ThemedText>
        {imageUri ? (
          <View style={styles.imageContainer}>
            <Image source={{ uri: imageUri }} style={styles.image} />
            <TouchableOpacity style={styles.retakeBtn} onPress={handleCapturePhoto}>
              <ThemedText style={styles.retakeText}>Retake Photo</ThemedText>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.captureCard} onPress={handleCapturePhoto}>
            <ThemedText style={styles.captureIcon}>📷</ThemedText>
            <ThemedText style={styles.captureLabel}>Capture {mode} Photo</ThemedText>
            <ThemedText type="small" style={{ color: '#888' }}>Geotagged & compressed automatically</ThemedText>
          </TouchableOpacity>
        )}
      </ThemedView>

      {/* Checklist (Only relevant for Completion RESOLVED flow) */}
      {mode === 'AFTER' && checklist.length > 0 && (
        <ThemedView style={styles.card}>
          <ThemedText style={styles.sectionHeader}>Inspection Checklist</ThemedText>
          {checklist.map((item, idx) => (
            <TouchableOpacity key={idx} style={styles.checkRow} onPress={() => handleToggleCheck(idx)}>
              <View style={[styles.checkBox, checkedItems[idx] && styles.checkBoxChecked]}>
                {checkedItems[idx] && <ThemedText style={styles.checkMark}>✓</ThemedText>}
              </View>
              <ThemedText style={styles.checkLabel}>{item}</ThemedText>
            </TouchableOpacity>
          ))}
        </ThemedView>
      )}

      {/* Verification Notes */}
      <ThemedView style={styles.card}>
        <ThemedText style={styles.sectionHeader}>Action Logs / Notes</ThemedText>
        <TextInput
          style={[styles.noteInput, { backgroundColor: '#333', color: '#fff' }]}
          placeholder="Describe work completed, issues encountered, or materials used..."
          placeholderTextColor="#999"
          value={notes}
          onChangeText={setNotes}
          multiline
        />
      </ThemedView>

      <TouchableOpacity
        style={[styles.submitBtn, submitting && styles.disabledBtn]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <ThemedText style={styles.btnText}>
            {mode === 'BEFORE' ? 'Start Inspection' : 'Submit Resolution'}
          </ThemedText>
        )}
      </TouchableOpacity>

      <View style={{ height: 100 }} />
    </ScrollView>
  );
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
  },
  headerCard: {
    padding: Spacing.three,
    backgroundColor: '#222',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    gap: Spacing.one,
    marginBottom: Spacing.three,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#aaa',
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
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: Spacing.one,
  },
  captureCard: {
    height: 150,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#555',
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    backgroundColor: '#151515',
  },
  captureIcon: {
    fontSize: 32,
  },
  captureLabel: {
    fontWeight: 'bold',
    color: '#0070f3',
  },
  imageContainer: {
    width: '100%',
    height: 250,
    borderRadius: Spacing.two,
    overflow: 'hidden',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  retakeBtn: {
    position: 'absolute',
    bottom: Spacing.two,
    right: Spacing.two,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.one,
  },
  retakeText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.two,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  checkBox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: '#555',
    borderRadius: Spacing.one,
    marginRight: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxChecked: {
    backgroundColor: '#00e676',
    borderColor: '#00e676',
  },
  checkMark: {
    color: '#fff',
    fontWeight: 'bold',
  },
  checkLabel: {
    fontSize: 14,
    flex: 1,
  },
  noteInput: {
    minHeight: 100,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  submitBtn: {
    backgroundColor: '#0070f3',
    height: 52,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    backgroundColor: '#555',
  },
  btnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
