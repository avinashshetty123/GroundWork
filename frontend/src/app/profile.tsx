import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../store/authStore';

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

export default function ProfileScreen() {
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuthStore();

  if (!isAuthenticated) {
    return (
      <View style={styles.center}>
        <Text style={styles.info}>Sign in to view your profile.</Text>
      </View>
    );
  }

  const canCreate = user?.role === 'ADMIN' || user?.role === 'SUPERVISOR';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.title}>Profile</Text>
        <Row label="Name" value={user?.name || ''} />
        <Row label="Email" value={user?.email || ''} />
        <Row label="Role" value={user?.role || ''} />
        <Row label="Zone" value={user?.zone || 'Not set'} />
        <Row label="Phone" value={user?.phone || 'Not set'} />

        {canCreate ? (
          <TouchableOpacity style={styles.primaryBtn} onPress={() => router.push('/tasks/new')}>
            <Text style={styles.primaryBtnText}>Create task</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
          <Text style={styles.logoutText}>Log out</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>How it works</Text>
        <Text style={styles.body}>
          Workers sign in, accept assigned tasks, check in on site, upload evidence, and resolve work offline when needed.
        </Text>
        <Text style={styles.body}>
          Supervisors and admins can create tasks from the app, assign workers, and verify completed work from the task detail screen.
        </Text>
      </View>
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  info: { color: C.textSub },
  card: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  title: { color: C.text, fontSize: 24, fontWeight: '900' },
  section: { color: C.text, fontSize: 16, fontWeight: '800' },
  body: { color: C.textSub, lineHeight: 18, fontSize: 13 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rowLabel: { color: C.textSub },
  rowValue: { color: C.text, fontWeight: '700', textAlign: 'right', flex: 1 },
  primaryBtn: {
    backgroundColor: C.accent,
    borderRadius: 14,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: { color: '#fff', fontWeight: '800' },
  logoutBtn: {
    backgroundColor: C.danger,
    borderRadius: 14,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  logoutText: { color: '#fff', fontWeight: '800' },
});
