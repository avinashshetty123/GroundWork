import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const C = {
  bg: '#050A14',
  card: '#0D1520',
  card2: '#111C2B',
  border: '#1C2B3A',
  accent: '#1D6AFF',
  accent2: '#22C55E',
  text: '#E8EDF5',
  textSub: '#8AA0B6',
  textMuted: '#50657A',
  danger: '#EF4444',
};

export type AuthRegisterPayload = {
  name: string;
  email: string;
  password: string;
  phone?: string;
  zone?: string;
  role?: string;
  organizationId?: string;
  organizationName?: string;
};

export function AuthScreen({
  onLogin,
  onRegister,
  backendStatus,
}: {
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (payload: AuthRegisterPayload) => Promise<void>;
  backendStatus?: { ok: boolean; message: string };
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('worker1@groundwork.com');
  const [password, setPassword] = useState('password123');
  const [phone, setPhone] = useState('');
  const [zone, setZone] = useState('');
  const [role, setRole] = useState<'WORKER' | 'SUPERVISOR' | 'ADMIN'>('WORKER');
  const [organizationId, setOrganizationId] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [titleAnim] = useState(() => new Animated.Value(0));
  const [formAnim] = useState(() => new Animated.Value(24));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(titleAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(formAnim, { toValue: 0, useNativeDriver: true, tension: 80, friction: 10 }),
    ]).start();
  }, [formAnim, titleAnim]);

  const handleSubmit = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    setError('');

    if (!normalizedEmail || !password) {
      setError('Email and password are required.');
      return;
    }
    if (mode === 'register' && !name.trim()) {
      setError('Name is required.');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        await onLogin(normalizedEmail, password);
      } else {
        if (role === 'ADMIN' && !organizationName.trim()) {
          setError('Organization name is required for Admin registration.');
          setLoading(false);
          return;
        }
        if (role !== 'ADMIN' && !organizationId.trim()) {
          setError('Organization ID is required to register as Worker/Supervisor.');
          setLoading(false);
          return;
        }
        await onRegister({
          name: name.trim(),
          email: normalizedEmail,
          password,
          phone: phone.trim() || undefined,
          zone: zone.trim() || undefined,
          role,
          organizationId: role !== 'ADMIN' ? organizationId.trim() : undefined,
          organizationName: role === 'ADMIN' ? organizationName.trim() : undefined,
        });
      }
    } catch (e: any) {
      const msg = e?.response?.data?.message || e?.message || 'Authentication failed';
      setError(Array.isArray(msg) ? msg.join(', ') : String(msg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.bg}>
      <LinearGradient colors={['#050A14', '#07111F', '#050A14']} style={StyleSheet.absoluteFill} />
      <View style={styles.accentTop} />
      <View style={styles.accentBottom} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.kav}>
        <SafeAreaView style={styles.safe}>
          <Animated.View style={[styles.header, { opacity: titleAnim }]}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>GW</Text>
            </View>
            <Text style={styles.appName}>GroundWork</Text>
            <Text style={styles.tagline}>Field operations, evidence, and verification</Text>
            <View style={[styles.backendPill, backendStatus?.ok ? styles.backendPillOk : styles.backendPillWarn]}>
              <Text style={styles.backendPillText}>
                {backendStatus?.ok ? 'Backend connected' : backendStatus?.message || 'Checking backend...'}
              </Text>
            </View>
          </Animated.View>

          <Animated.View style={[styles.form, { transform: [{ translateY: formAnim }] }]}>
            <View style={styles.switch}>
              {(['login', 'register'] as const).map((item) => (
                <Pressable
                  key={item}
                  style={[styles.switchItem, mode === item && styles.switchItemActive]}
                  onPress={() => { setMode(item); setError(''); }}
                  disabled={loading}
                >
                  <Text style={[styles.switchText, mode === item && styles.switchTextActive]}>
                    {item === 'login' ? 'Login' : 'Register'}
                  </Text>
                </Pressable>
              ))}
            </View>

            {error ? (
              <View style={styles.error}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {mode === 'register' ? (
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Full name</Text>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  placeholderTextColor={C.textMuted}
                  placeholder="Aarav Sharma"
                />
              </View>
            ) : null}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                placeholderTextColor={C.textMuted}
                placeholder="you@company.com"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholderTextColor={C.textMuted}
                placeholder="Minimum 6 characters"
              />
            </View>

            {mode === 'register' ? (
              <>
                <Text style={styles.label}>Register as</Text>
                <View style={styles.roleSelectionRow}>
                  {(['WORKER', 'SUPERVISOR', 'ADMIN'] as const).map((r) => (
                    <TouchableOpacity
                      key={r}
                      style={[styles.roleSelectBtn, role === r && styles.roleSelectBtnActive]}
                      onPress={() => setRole(r)}
                    >
                      <Text style={[styles.roleSelectText, role === r && styles.roleSelectTextActive]}>{r}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {role === 'ADMIN' ? (
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Organization Name (to create)</Text>
                    <TextInput
                      style={styles.input}
                      value={organizationName}
                      onChangeText={setOrganizationName}
                      placeholderTextColor={C.textMuted}
                      placeholder="e.g. City Public Safety Dept"
                    />
                  </View>
                ) : (
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Organization Share ID (to join)</Text>
                    <TextInput
                      style={styles.input}
                      value={organizationId}
                      onChangeText={setOrganizationId}
                      placeholderTextColor={C.textMuted}
                      placeholder="Paste organization ID here"
                    />
                  </View>
                )}

                <View style={styles.grid}>
                  <View style={[styles.inputGroup, styles.gridItem]}>
                    <Text style={styles.label}>Phone</Text>
                    <TextInput
                      style={styles.input}
                      value={phone}
                      onChangeText={setPhone}
                      keyboardType="phone-pad"
                      placeholderTextColor={C.textMuted}
                      placeholder="+91..."
                    />
                  </View>
                  <View style={[styles.inputGroup, styles.gridItem]}>
                    <Text style={styles.label}>Zone</Text>
                    <TextInput
                      style={styles.input}
                      value={zone}
                      onChangeText={setZone}
                      placeholderTextColor={C.textMuted}
                      placeholder="North Ward"
                    />
                  </View>
                </View>
              </>
            ) : null}

            <Pressable style={styles.buttonWrap} onPress={handleSubmit} disabled={loading}>
              <LinearGradient colors={['#1D6AFF', '#12A37F']} style={styles.button} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>
                    {mode === 'login' ? 'Sign in to workspace' : 'Create worker account'}
                  </Text>
                )}
              </LinearGradient>
            </Pressable>

            <Text style={styles.note}>
              Public registration is limited to worker accounts. Supervisors and admins should log in with assigned credentials.
            </Text>
          </Animated.View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: C.bg, overflow: 'hidden' },
  accentTop: {
    position: 'absolute',
    top: -120,
    left: -80,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(29,106,255,0.16)',
  },
  accentBottom: {
    position: 'absolute',
    bottom: -140,
    right: -90,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(16,185,129,0.12)',
  },
  kav: { flex: 1 },
  safe: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  header: { alignItems: 'center', marginBottom: 28 },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 18,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: C.accent,
    shadowOpacity: 0.5,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
  },
  logoText: { fontSize: 22, color: '#fff', fontWeight: '900' },
  appName: { fontSize: 30, fontWeight: '800', color: C.text },
  tagline: { fontSize: 13, color: C.textSub, marginTop: 4, textAlign: 'center' },
  form: { gap: 14 },
  switch: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.card,
    flexDirection: 'row',
    padding: 4,
  },
  switchItem: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  switchItemActive: { backgroundColor: C.card2 },
  switchText: { color: C.textSub, fontWeight: '700', fontSize: 13 },
  switchTextActive: { color: C.text },
  error: {
    backgroundColor: C.danger + '20',
    borderWidth: 1,
    borderColor: C.danger + '40',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorText: { color: C.danger, fontSize: 13, fontWeight: '600' },
  inputGroup: { gap: 6 },
  label: { fontSize: 11, fontWeight: '800', color: C.textMuted },
  input: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    height: 50,
    paddingHorizontal: 16,
    color: C.text,
    fontSize: 15,
  },
  grid: { flexDirection: 'row', gap: 10 },
  gridItem: { flex: 1 },
  buttonWrap: { borderRadius: 14, overflow: 'hidden', marginTop: 2 },
  button: { height: 52, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  note: { textAlign: 'center', color: C.textMuted, fontSize: 12, lineHeight: 18 },
  backendPill: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  backendPillOk: {
    backgroundColor: 'rgba(16,185,129,0.14)',
    borderColor: 'rgba(16,185,129,0.35)',
  },
  backendPillWarn: {
    backgroundColor: 'rgba(245,158,11,0.14)',
    borderColor: 'rgba(245,158,11,0.35)',
  },
  backendPillText: {
    color: C.text,
    fontSize: 12,
    fontWeight: '700',
  },
  roleSelectionRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 4,
  },
  roleSelectBtn: {
    flex: 1,
    height: 40,
    backgroundColor: C.card,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },
  roleSelectBtnActive: {
    borderColor: C.accent,
    backgroundColor: 'rgba(29,106,255,0.12)',
  },
  roleSelectText: {
    color: C.textSub,
    fontWeight: '700',
    fontSize: 12,
  },
  roleSelectTextActive: {
    color: C.text,
  },
});

