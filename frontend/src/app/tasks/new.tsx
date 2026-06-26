import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { taskService } from '../../services/tasks';
import { useAuthStore } from '../../store/authStore';

const C = {
  bg: '#050A14',
  card: '#0D1520',
  border: '#1C2B3A',
  accent: '#1D6AFF',
  text: '#E8EDF5',
  textSub: '#8AA0B6',
  textMuted: '#50657A',
  danger: '#EF4444',
};

export default function CreateTaskScreen() {
  const router = useRouter();
  const role = useAuthStore((s) => s.user?.role);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('pothole');
  const [latitude, setLatitude] = useState('12.9716');
  const [longitude, setLongitude] = useState('77.5946');
  const [issueTitle, setIssueTitle] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [issueCategoryId, setIssueCategoryId] = useState('');
  const [issueAddress, setIssueAddress] = useState('');
  const [issueZone, setIssueZone] = useState('');
  const [priority, setPriority] = useState('3');
  const [dueAt, setDueAt] = useState('');
  const [checklist, setChecklist] = useState('Inspect area\nComplete fix\nUpload evidence');
  const [workerId, setWorkerId] = useState('');
  const [categories, setCategories] = useState<{ id: string; name: string; description?: string | null }[]>([]);
  const [workers, setWorkers] = useState<{ id: string; name: string; email: string; zone?: string | null }[]>([]);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const capturePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      return Alert.alert('Permission required', 'Enable camera permissions to capture photo evidence.');
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.length) return;
    setPhotoUri(result.assets[0].uri);
  };

  const selectPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      return Alert.alert('Permission required', 'Enable library permissions to select photo evidence.');
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.length) return;
    setPhotoUri(result.assets[0].uri);
  };

  useEffect(() => {
    const loadMeta = async () => {
      try {
        const [cats, wks] = await Promise.all([taskService.getIssueCategories(), taskService.getWorkers()]);
        setCategories(cats);
        setWorkers(wks);
        setIssueCategoryId(cats[0]?.id || '');
        if (cats[0]?.name) {
          setCategory(slugify(cats[0].name));
        }
      } catch (e: any) {
        Alert.alert('Unable to load creation metadata', e?.message || 'Please try again later.');
      } finally {
        setLoadingMeta(false);
      }
    };
    void loadMeta();
  }, []);

  const canCreate = role === 'ADMIN' || role === 'SUPERVISOR';
  const checklistJson = useMemo(
    () =>
      JSON.stringify(
        checklist
          .split('\n')
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    [checklist],
  );

  if (!canCreate) {
    return (
      <View style={styles.center}>
        <Text style={styles.infoText}>You need supervisor or admin access to create tasks.</Text>
      </View>
    );
  }

  const submit = async () => {
    if (!title.trim()) return Alert.alert('Missing title', 'Please add a task title.');
    if (!issueTitle.trim()) return Alert.alert('Missing issue title', 'Please describe the underlying issue.');
    if (!issueCategoryId) return Alert.alert('Missing category', 'Select an issue category first.');

    const lat = Number(latitude);
    const lng = Number(longitude);
    const prio = Number(priority);

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return Alert.alert('Invalid coordinates', 'Latitude and longitude must be numeric.');
    }

    setSubmitting(true);
    try {
      const createdTask = await taskService.createTask({
        issueTitle: issueTitle.trim(),
        issueDescription: issueDescription.trim() || undefined,
        issueCategoryId,
        issueLatitude: lat,
        issueLongitude: lng,
        issueAddress: issueAddress.trim() || undefined,
        issueZone: issueZone.trim() || undefined,
        issueSeverity: Math.min(5, Math.max(1, prio)),
        title: title.trim(),
        description: description.trim() || undefined,
        category,
        latitude: lat,
        longitude: lng,
        checklist: checklistJson,
        priority: Math.min(5, Math.max(1, prio)),
        dueAt: dueAt.trim() || undefined,
        workerId: workerId || undefined,
      });

      if (photoUri && createdTask?.id) {
        try {
          await taskService.uploadEvidence({
            taskId: createdTask.id,
            localFilePath: photoUri,
            tag: 'BEFORE',
            latitude: lat,
            longitude: lng,
          });
        } catch (uploadErr) {
          console.warn('Task created, but initial photo upload failed', uploadErr);
        }
      }

      Alert.alert('Created', 'Task has been created successfully.');
      router.replace('/');
    } catch (e: any) {
      Alert.alert('Create failed', e?.response?.data?.message || e?.message || 'Unable to create task.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingMeta) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={C.accent} size="large" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Text style={styles.title}>Create task</Text>
        <Text style={styles.subtitle}>Create a work item and the linked issue record in one step.</Text>

        <Field label="Task title" value={title} onChangeText={setTitle} placeholder="Repair streetlight on 8th Avenue" />
        <Field
          label="Task description"
          value={description}
          onChangeText={setDescription}
          placeholder="Short operational instructions"
          multiline
        />
        <Field label="Issue title" value={issueTitle} onChangeText={setIssueTitle} placeholder="Streetlight outage on 8th Avenue" />
        <Field
          label="Issue description"
          value={issueDescription}
          onChangeText={setIssueDescription}
          placeholder="What was reported or observed"
          multiline
        />

        <Text style={styles.label}>Issue category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillsRow}>
          {categories.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.pill, issueCategoryId === item.id && styles.pillActive]}
              onPress={() => {
                setIssueCategoryId(item.id);
                setCategory(slugify(item.name));
              }}
            >
              <Text style={[styles.pillText, issueCategoryId === item.id && styles.pillTextActive]}>{item.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.row}>
          <View style={styles.flexOne}>
            <Field label="Latitude" value={latitude} onChangeText={setLatitude} keyboardType="numeric" />
          </View>
          <View style={styles.flexOne}>
            <Field label="Longitude" value={longitude} onChangeText={setLongitude} keyboardType="numeric" />
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.flexOne}>
            <Field label="Priority" value={priority} onChangeText={setPriority} keyboardType="numeric" />
          </View>
          <View style={styles.flexOne}>
            <Field label="Due date" value={dueAt} onChangeText={setDueAt} placeholder="2026-06-30T10:00:00Z" />
          </View>
        </View>

        <Field label="Issue address" value={issueAddress} onChangeText={setIssueAddress} placeholder="Optional address" />
        <Field label="Issue zone" value={issueZone} onChangeText={setIssueZone} placeholder="Central Ward" />

        <Text style={styles.label}>Assign worker</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillsRow}>
          <TouchableOpacity style={[styles.pill, !workerId && styles.pillActive]} onPress={() => setWorkerId('')}>
            <Text style={[styles.pillText, !workerId && styles.pillTextActive]}>Unassigned</Text>
          </TouchableOpacity>
          {workers.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.pill, workerId === item.id && styles.pillActive]}
              onPress={() => setWorkerId(item.id)}
            >
              <Text style={[styles.pillText, workerId === item.id && styles.pillTextActive]}>{item.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Field
          label="Checklist"
          value={checklist}
          onChangeText={setChecklist}
          placeholder="One item per line"
          multiline
        />

        <Text style={styles.label}>Initial Photo Evidence (Optional)</Text>
        {photoUri ? (
          <View style={styles.imageWrap}>
            <Image source={{ uri: photoUri }} style={styles.image} />
            <TouchableOpacity style={styles.retakeBtn} onPress={() => setPhotoUri(null)}>
              <Text style={styles.retakeBtnText}>Remove Photo</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.photoActions}>
            <TouchableOpacity style={styles.photoBtn} onPress={capturePhoto}>
              <Text style={styles.photoBtnText}>Capture Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.photoBtn} onPress={selectPhoto}>
              <Text style={styles.photoBtnText}>Choose from Gallery</Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity style={[styles.submit, submitting && styles.submitDisabled]} onPress={submit} disabled={submitting}>
          {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>Create task</Text>}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'email-address' | 'phone-pad';
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        style={[styles.input, props.multiline && styles.inputMultiline]}
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder}
        placeholderTextColor={C.textMuted}
        keyboardType={props.keyboardType}
        multiline={props.multiline}
        textAlignVertical={props.multiline ? 'top' : 'center'}
      />
    </View>
  );
}

function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  title: { color: C.text, fontSize: 28, fontWeight: '900' },
  subtitle: { color: C.textSub, fontSize: 13, lineHeight: 18 },
  field: { gap: 6 },
  label: { color: C.textMuted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  input: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    color: C.text,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
  },
  inputMultiline: { minHeight: 96, paddingTop: 12 },
  row: { flexDirection: 'row', gap: 10 },
  flexOne: { flex: 1 },
  pillsRow: { flexGrow: 0 },
  pill: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
  },
  pillActive: { borderColor: C.accent, backgroundColor: C.accent + '18' },
  pillText: { color: C.textSub, fontSize: 12, fontWeight: '700' },
  pillTextActive: { color: C.text },
  submit: {
    backgroundColor: C.accent,
    borderRadius: 14,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  submitDisabled: { opacity: 0.6 },
  submitText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  infoText: { color: C.textSub, fontSize: 15, textAlign: 'center' },
  imageWrap: { width: '100%', height: 200, borderRadius: 14, overflow: 'hidden', marginTop: 6, position: 'relative' },
  image: { width: '100%', height: '100%' },
  retakeBtn: { position: 'absolute', right: 10, bottom: 10, backgroundColor: 'rgba(0,0,0,0.75)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  retakeBtnText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  photoActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  photoBtn: { flex: 1, height: 44, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  photoBtnText: { color: C.accent, fontSize: 13, fontWeight: '700' },
});
