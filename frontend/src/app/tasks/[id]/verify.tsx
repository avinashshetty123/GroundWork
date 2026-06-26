import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Location from 'expo-location';
import { documentDirectory, makeDirectoryAsync, moveAsync, getInfoAsync } from 'expo-file-system/legacy';
import { getLocalTaskById, queueMediaUpload, queueOperation, LocalTask } from '../../../database/helpers';

const C = {
  bg: '#050A14',
  card: '#0D1520',
  border: '#1C2B3A',
  accent: '#1D6AFF',
  text: '#E8EDF5',
  textSub: '#8AA0B6',
  textMuted: '#50657A',
};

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
    const load = async () => {
      try {
        if (!id) return;
        const t = await getLocalTaskById(id);
        setTask(t);
        if (t?.checklist) {
          try {
            const parsed = JSON.parse(t.checklist);
            setChecklist(Array.isArray(parsed) ? parsed : []);
          } catch {
            setChecklist([]);
          }
        }
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [id]);

  const label = useMemo(() => (mode === 'BEFORE' ? 'before' : 'after'), [mode]);

  const capturePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Camera permission required', 'Enable camera access to capture evidence.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 1,
    });

    if (result.canceled || !result.assets?.length) return;

    const originalUri = result.assets[0].uri;
    const manipResult = await ImageManipulator.manipulateAsync(
      originalUri,
      [{ resize: { width: 1200 } }],
      { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG },
    );

    const dir = `${documentDirectory}evidence/`;
    const dirInfo = await getInfoAsync(dir);
    if (!dirInfo.exists) {
      await makeDirectoryAsync(dir, { intermediates: true });
    }

    const fileName = `evidence_${label}_${Date.now()}.jpg`;
    const destPath = `${dir}${fileName}`;
    await moveAsync({ from: manipResult.uri, to: destPath });
    setImageUri(destPath);
  };

  const toggleCheck = (index: number) => {
    setCheckedItems((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const submit = async () => {
    if (!task) return;
    if (!imageUri) {
      Alert.alert('Photo required', `Capture a ${label} photo before continuing.`);
      return;
    }

    if (mode === 'AFTER' && checklist.some((_, i) => !checkedItems[i])) {
      Alert.alert('Checklist incomplete', 'Please complete every checklist item before resolving the task.');
      return;
    }

    setSubmitting(true);
    try {
      let gpsLat = task.latitude;
      let gpsLng = task.longitude;
      try {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        gpsLat = loc.coords.latitude;
        gpsLng = loc.coords.longitude;
      } catch {
        // Fallback to task coordinates if GPS is unavailable.
      }

      await queueMediaUpload({
        taskId: task.id,
        localFilePath: imageUri,
        tag: mode,
        latitude: gpsLat,
        longitude: gpsLng,
      });

      await queueOperation({
        taskId: task.id,
        operationType: 'UPDATE_STATUS',
        payload: {
          status: mode === 'BEFORE' ? 'IN_PROGRESS' : 'RESOLVED',
          notes,
          checklist: JSON.stringify(checkedItems),
          timestamp: new Date().toISOString(),
        },
      });

      Alert.alert('Queued', `${mode === 'BEFORE' ? 'Inspection started' : 'Resolution submitted'}. The sync engine will send it when online.`);
      router.replace(`/tasks/${task.id}`);
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Unable to submit evidence.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={C.accent} size="large" />
      </View>
    );
  }

  if (!task) {
    return (
      <View style={styles.center}>
        <Text style={styles.info}>Task not found.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={() => router.back()}>
        <Text style={styles.back}>{'<'} Cancel</Text>
      </TouchableOpacity>

      <View style={styles.card}>
        <Text style={styles.title}>{mode === 'BEFORE' ? 'Start inspection' : 'Submit completion'}</Text>
        <Text style={styles.subtitle}>{task.title}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Evidence photo</Text>
        {imageUri ? (
          <View style={styles.imageWrap}>
            <Image source={{ uri: imageUri }} style={styles.image} />
            <TouchableOpacity style={styles.retake} onPress={capturePhoto}>
              <Text style={styles.retakeText}>Retake</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.capture} onPress={capturePhoto}>
            <Text style={styles.captureIcon}>📷</Text>
            <Text style={styles.captureText}>Capture {mode} photo</Text>
            <Text style={styles.helper}>The photo is compressed locally before upload.</Text>
          </TouchableOpacity>
        )}
      </View>

      {mode === 'AFTER' && checklist.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.section}>Checklist</Text>
          {checklist.map((item, idx) => (
            <TouchableOpacity key={`${item}-${idx}`} style={styles.checkRow} onPress={() => toggleCheck(idx)}>
              <View style={[styles.checkBox, checkedItems[idx] && styles.checkBoxChecked]}>
                {checkedItems[idx] ? <Text style={styles.checkMark}>✓</Text> : null}
              </View>
              <Text style={styles.checkLabel}>{item}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.section}>Notes</Text>
        <TextInput
          style={styles.noteInput}
          placeholder="Describe work completed or issues encountered"
          placeholderTextColor={C.textMuted}
          value={notes}
          onChangeText={setNotes}
          multiline
        />
      </View>

      <TouchableOpacity style={[styles.submit, submitting && styles.submitDisabled]} onPress={submit} disabled={submitting}>
        {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>{mode === 'BEFORE' ? 'Start inspection' : 'Submit resolution'}</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  info: { color: C.textSub },
  back: { color: C.accent, fontWeight: '800', marginBottom: 4 },
  card: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  title: { color: C.text, fontSize: 24, fontWeight: '900' },
  subtitle: { color: C.textSub, fontSize: 13 },
  section: { color: C.text, fontSize: 16, fontWeight: '800' },
  helper: { color: C.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 16 },
  capture: {
    height: 160,
    borderWidth: 1,
    borderColor: C.border,
    borderStyle: 'dashed',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#101826',
  },
  captureIcon: { fontSize: 28 },
  captureText: { color: C.accent, fontWeight: '800' },
  imageWrap: { width: '100%', height: 250, borderRadius: 18, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  retake: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  retakeText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  checkBox: {
    width: 24,
    height: 24,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxChecked: { backgroundColor: C.accent, borderColor: C.accent },
  checkMark: { color: '#fff', fontWeight: '900' },
  checkLabel: { color: C.textSub, flex: 1, lineHeight: 18 },
  noteInput: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    padding: 12,
    color: C.text,
    textAlignVertical: 'top',
  },
  submit: {
    backgroundColor: C.accent,
    borderRadius: 14,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitDisabled: { opacity: 0.6 },
  submitText: { color: '#fff', fontWeight: '800' },
});
