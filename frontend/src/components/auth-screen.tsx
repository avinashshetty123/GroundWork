import { useEffect, useRef, useState, useMemo } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { validateAuthForm, AuthFormErrors, hasErrors } from '../utils/validation';
import { C, gradients } from '../theme/colors';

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

// ── Field ─────────────────────────────────────────────────────────────────────

function AuthField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  secureTextEntry,
  autoCapitalize,
  error,
  icon,
  onBlur,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'words' | 'sentences';
  error?: string;
  icon?: string;
  onBlur?: () => void;
}) {
  const [showPw, setShowPw] = useState(false);
  const [focused, setFocused] = useState(false);
  const borderColor = error ? C.danger : focused ? C.accent : C.border;

  return (
    <View style={aStyles.wrap}>
      <Text style={aStyles.label}>{label}</Text>
      <View style={[aStyles.inputRow, { borderColor }]}>
        {icon ? <Ionicons name={icon as any} size={16} color={focused ? C.accentMid : C.textMuted} style={aStyles.inputIcon} /> : null}
        <TextInput
          style={aStyles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={C.textMuted}
          keyboardType={keyboardType}
          secureTextEntry={secureTextEntry && !showPw}
          autoCapitalize={autoCapitalize || 'none'}
          autoCorrect={false}
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); onBlur?.(); }}
        />
        {secureTextEntry && (
          <TouchableOpacity onPress={() => setShowPw((p) => !p)} style={aStyles.eyeBtn}>
            <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={16} color={C.textMuted} />
          </TouchableOpacity>
        )}
      </View>
      {error ? (
        <View style={aStyles.errorRow}>
          <Ionicons name="alert-circle" size={12} color={C.danger} />
          <Text style={aStyles.errorText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

const aStyles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontSize: 11, fontWeight: '800', color: C.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.card,
    borderWidth: 1.5,
    borderRadius: 14,
    height: 54,
    paddingHorizontal: 14,
    gap: 10,
  },
  inputIcon: {},
  input: { flex: 1, color: C.text, fontSize: 15 },
  eyeBtn: { padding: 4 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  errorText: { color: C.danger, fontSize: 11, fontWeight: '600' },
});

// ── Main auth screen ──────────────────────────────────────────────────────────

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
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const titleAnim = useRef(new Animated.Value(0)).current;
  const formAnim = useRef(new Animated.Value(40)).current;
  const orbs = useRef([
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
  ]).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(titleAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.spring(formAnim, { toValue: 0, useNativeDriver: true, tension: 70, friction: 11 }),
      ...orbs.map((o, i) =>
        Animated.sequence([
          Animated.delay(i * 200),
          Animated.timing(o, { toValue: 1, duration: 800, useNativeDriver: true }),
        ])
      ),
    ]).start();
  }, []);

  const formData = useMemo(() => ({
    mode,
    name,
    email,
    password,
    role,
    organizationId,
    organizationName,
  }), [mode, name, email, password, role, organizationId, organizationName]);

  const fieldErrors: AuthFormErrors = useMemo(() => validateAuthForm(formData), [formData]);
  const getErr = (field: keyof AuthFormErrors) => touched[field] ? fieldErrors[field] : undefined;
  const touch = (field: string) => setTouched((p) => ({ ...p, [field]: true }));
  const touchAll = () => {
    const fields = ['email', 'password', 'name', 'organizationId', 'organizationName'];
    setTouched(fields.reduce((a, f) => ({ ...a, [f]: true }), {}));
  };

  const handleSubmit = async () => {
    touchAll();
    const errs = validateAuthForm(formData);
    if (hasErrors(errs)) {
      setError('Please fix the form errors before submitting.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await onLogin(email.trim().toLowerCase(), password);
      } else {
        await onRegister({
          name: name.trim(),
          email: email.trim().toLowerCase(),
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

  const ROLES: ('WORKER' | 'SUPERVISOR' | 'ADMIN')[] = ['WORKER', 'SUPERVISOR', 'ADMIN'];

  return (
    <View style={s.bg}>
      {/* Ambient orbs */}
      {[
        { top: -100 as number | undefined, left: -60 as number | undefined, bottom: undefined as number | undefined, right: undefined as number | undefined, size: 240, color: 'rgba(37,99,235,0.18)' },
        { top: undefined as number | undefined, left: undefined as number | undefined, bottom: -120 as number | undefined, right: -80 as number | undefined, size: 280, color: 'rgba(16,185,129,0.12)' },
        { top: undefined as number | undefined, left: undefined as number | undefined, bottom: undefined as number | undefined, right: -40 as number | undefined, size: 180, color: 'rgba(139,92,246,0.10)' },
      ].map((orb, i) => (
        <Animated.View
          key={i}
          style={[
            s.orb,
            {
              width: orb.size,
              height: orb.size,
              borderRadius: orb.size / 2,
              backgroundColor: orb.color,
              top: orb.top,
              bottom: orb.bottom,
              left: orb.left,
              right: orb.right,
              opacity: orbs[i],
            },
          ]}
        />
      ))}

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1 }}>
          <ScrollView
            contentContainerStyle={s.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Logo / branding */}
            <Animated.View style={[s.header, { opacity: titleAnim }]}>
              <View style={s.logoWrap}>
                <LinearGradient colors={gradients.primary} style={s.logo} start={[0, 0]} end={[1, 1]}>
                  <Text style={s.logoText}>GW</Text>
                </LinearGradient>
                <View style={s.logoPulse} />
              </View>
              <Text style={s.appName}>GroundWork</Text>
              <Text style={s.tagline}>Field operations · Evidence · Verification</Text>

              {/* Backend status pill */}
              <View style={[s.backendPill, backendStatus?.ok ? s.pillOk : s.pillWarn]}>
                <View style={[s.backendDot, { backgroundColor: backendStatus?.ok ? C.success : C.warning }]} />
                <Text style={s.backendPillText}>
                  {backendStatus?.ok ? 'Backend connected' : backendStatus?.message || 'Connecting to backend…'}
                </Text>
              </View>
            </Animated.View>

            {/* Form */}
            <Animated.View style={[s.formWrap, { transform: [{ translateY: formAnim }] }]}>
              {/* Mode toggle */}
              <View style={s.toggle}>
                {(['login', 'register'] as const).map((m) => (
                  <Pressable
                    key={m}
                    style={[s.toggleItem, mode === m && s.toggleItemActive]}
                    onPress={() => { setMode(m); setError(''); setTouched({}); }}
                    disabled={loading}
                  >
                    {mode === m && (
                      <LinearGradient
                        colors={['rgba(37,99,235,0.15)', 'transparent']}
                        style={[StyleSheet.absoluteFill, { borderRadius: 10 }]}
                      />
                    )}
                    <Text style={[s.toggleText, mode === m && s.toggleTextActive]}>
                      {m === 'login' ? 'Sign in' : 'Register'}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {/* Global error */}
              {error ? (
                <View style={s.errorBanner}>
                  <Ionicons name="warning-outline" size={16} color={C.danger} />
                  <Text style={s.errorBannerText}>{error}</Text>
                </View>
              ) : null}

              <View style={s.fields}>
                {/* Register-only fields */}
                {mode === 'register' && (
                  <AuthField
                    label="Full name"
                    value={name}
                    onChangeText={setName}
                    placeholder="Aarav Sharma"
                    autoCapitalize="words"
                    icon="person-outline"
                    error={getErr('name')}
                    onBlur={() => touch('name')}
                  />
                )}

                <AuthField
                  label="Email"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@company.com"
                  keyboardType="email-address"
                  icon="mail-outline"
                  error={getErr('email')}
                  onBlur={() => touch('email')}
                />

                <AuthField
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Minimum 6 characters"
                  secureTextEntry
                  icon="lock-closed-outline"
                  error={getErr('password')}
                  onBlur={() => touch('password')}
                />

                {/* Role + org selection for register */}
                {mode === 'register' && (
                  <>
                    <View style={s.roleSection}>
                      <Text style={aStyles.label}>Register as</Text>
                      <View style={s.roleRow}>
                        {ROLES.map((r) => (
                          <TouchableOpacity
                            key={r}
                            style={[s.roleBtn, role === r && s.roleBtnActive]}
                            onPress={() => setRole(r)}
                          >
                            <Ionicons
                              name={r === 'ADMIN' ? 'shield-outline' : r === 'SUPERVISOR' ? 'eye-outline' : 'construct-outline'}
                              size={14}
                              color={role === r ? C.accentMid : C.textMuted}
                            />
                            <Text style={[s.roleBtnText, role === r && s.roleBtnTextActive]}>{r}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>

                    {role === 'ADMIN' ? (
                      <AuthField
                        label="Organization name (to create)"
                        value={organizationName}
                        onChangeText={setOrganizationName}
                        placeholder="e.g. City Public Safety Dept"
                        autoCapitalize="words"
                        icon="business-outline"
                        error={getErr('organizationName')}
                        onBlur={() => touch('organizationName')}
                      />
                    ) : (
                      <AuthField
                        label="Organization Share ID (to join)"
                        value={organizationId}
                        onChangeText={setOrganizationId}
                        placeholder="Paste organization ID here"
                        icon="key-outline"
                        error={getErr('organizationId')}
                        onBlur={() => touch('organizationId')}
                      />
                    )}

                    <View style={s.row}>
                      <View style={{ flex: 1 }}>
                        <AuthField
                          label="Phone"
                          value={phone}
                          onChangeText={setPhone}
                          placeholder="+91..."
                          keyboardType="phone-pad"
                          icon="call-outline"
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <AuthField
                          label="Zone"
                          value={zone}
                          onChangeText={setZone}
                          placeholder="North Ward"
                          autoCapitalize="words"
                          icon="grid-outline"
                        />
                      </View>
                    </View>
                  </>
                )}

                {/* Submit button */}
                <TouchableOpacity
                  style={s.submitBtn}
                  onPress={handleSubmit}
                  disabled={loading}
                >
                  <LinearGradient
                    colors={gradients.primary}
                    style={s.submitGradient}
                    start={[0, 0]}
                    end={[1, 0]}
                  >
                    {loading ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <>
                        <Ionicons
                          name={mode === 'login' ? 'log-in-outline' : 'person-add-outline'}
                          size={18}
                          color="#fff"
                        />
                        <Text style={s.submitText}>
                          {mode === 'login' ? 'Sign in to workspace' : 'Create account'}
                        </Text>
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

                <Text style={s.note}>
                  {mode === 'register'
                    ? 'Supervisors and admins should log in with assigned credentials.'
                    : 'Public access is available for citizen reporting without an account.'}
                </Text>
              </View>
            </Animated.View>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  bg: { flex: 1, backgroundColor: C.bg, overflow: 'hidden' },
  orb: { position: 'absolute' },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 40 },
  header: { alignItems: 'center', marginBottom: 32 },
  logoWrap: { position: 'relative', marginBottom: 18 },
  logo: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: C.accent,
    shadowOpacity: 0.5,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 24,
  },
  logoPulse: {
    position: 'absolute',
    top: -6,
    left: -6,
    right: -6,
    bottom: -6,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: C.accentGlow,
  },
  logoText: { fontSize: 26, color: '#fff', fontWeight: '900' },
  appName: { fontSize: 34, fontWeight: '900', color: C.text, letterSpacing: 0.5 },
  tagline: { fontSize: 13, color: C.textSub, marginTop: 6, textAlign: 'center' },
  backendPill: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillOk: { backgroundColor: 'rgba(16,185,129,0.12)', borderColor: 'rgba(16,185,129,0.35)' },
  pillWarn: { backgroundColor: 'rgba(245,158,11,0.12)', borderColor: 'rgba(245,158,11,0.35)' },
  backendDot: { width: 6, height: 6, borderRadius: 3 },
  backendPillText: { color: C.text, fontSize: 12, fontWeight: '700' },
  formWrap: {
    backgroundColor: C.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
  },
  toggle: {
    flexDirection: 'row',
    padding: 6,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    backgroundColor: C.card2,
  },
  toggleItem: {
    flex: 1,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    overflow: 'hidden',
  },
  toggleItemActive: {},
  toggleText: { color: C.textSub, fontWeight: '700', fontSize: 14 },
  toggleTextActive: { color: C.text },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.dangerGlow,
    borderBottomWidth: 1,
    borderBottomColor: C.danger + '30',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  errorBannerText: { flex: 1, color: C.danger, fontSize: 13, fontWeight: '600' },
  fields: { padding: 20, gap: 16 },
  roleSection: { gap: 10 },
  roleRow: { flexDirection: 'row', gap: 8 },
  roleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 12,
    backgroundColor: C.card2,
    borderWidth: 1,
    borderColor: C.border,
  },
  roleBtnActive: { borderColor: C.accent, backgroundColor: C.accentLight },
  roleBtnText: { color: C.textSub, fontWeight: '700', fontSize: 12 },
  roleBtnTextActive: { color: C.accentMid },
  row: { flexDirection: 'row', gap: 10 },
  submitBtn: { borderRadius: 14, overflow: 'hidden', marginTop: 4 },
  submitGradient: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  submitText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  note: { textAlign: 'center', color: C.textMuted, fontSize: 12, lineHeight: 18 },
});
