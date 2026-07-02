import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";

const C = {
  bg: "#050A14",
  card: "#0D1520",
  cardAlt: "#0A1628",
  border: "#1C2B3A",
  accent: "#1D6AFF",
  accentGreen: "#10B981",
  accentAmber: "#F59E0B",
  text: "#E8EDF5",
  textSub: "#8AA0B6",
  textMuted: "#50657A",
};

const FEATURES = [
  {
    icon: "📋",
    title: "Task Management",
    desc: "Admins & supervisors assign field tasks. Workers accept, travel, check-in, and complete with evidence.",
  },
  {
    icon: "📸",
    title: "Evidence Capture",
    desc: "Workers attach geo-tagged photos and notes. Every action is timestamped for full audit trail.",
  },
  {
    icon: "📡",
    title: "Offline-First Sync",
    desc: "Work without internet. Operations queue locally and auto-sync when connectivity returns.",
  },
  {
    icon: "🗺️",
    title: "Geofence Check-In",
    desc: "GPS-verified check-ins ensure workers are physically on-site before marking tasks complete.",
  },
  {
    icon: "✅",
    title: "Supervisor Verification",
    desc: "Supervisors review evidence and close tasks. Nothing slips through without sign-off.",
  },
  {
    icon: "🏛️",
    title: "Citizen Reporting",
    desc: "Anyone can report local issues anonymously. Track your report status with just your contact info.",
  },
];

const ROLES = [
  { role: "Admin", color: C.accentAmber, desc: "Full oversight, user management, analytics" },
  { role: "Supervisor", color: C.accent, desc: "Assign tasks, verify completions, manage zones" },
  { role: "Worker", color: C.accentGreen, desc: "Accept tasks, check-in on-site, capture evidence" },
];

export default function MainPage() {
  const router = useRouter();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Hero */}
      <View style={styles.hero}>
        <View style={styles.logoCircle}>
          <Text style={styles.logoText}>GW</Text>
        </View>
        <Text style={styles.title}>GroundWork</Text>
        <Text style={styles.subtitle}>
          End-to-end field operations platform — task assignment, on-site
          check-in, evidence capture, and verified completion with a full audit
          trail.
        </Text>
        <View style={styles.badgeRow}>
          <View style={styles.badge}><Text style={styles.badgeText}>Offline-first</Text></View>
          <View style={styles.badge}><Text style={styles.badgeText}>Geo-verified</Text></View>
          <View style={styles.badge}><Text style={styles.badgeText}>Audit trail</Text></View>
        </View>
      </View>

      {/* CTA */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Get started</Text>
        <Pressable style={styles.primaryBtn} onPress={() => router.push("/citizen-portal")}>
          <Text style={styles.primaryBtnText}>🏛️  Report an issue (Citizen)</Text>
        </Pressable>
        <Pressable style={styles.secondaryBtn} onPress={() => router.push("/auth")}>
          <Text style={styles.secondaryBtnText}>Login / Register →</Text>
        </Pressable>
      </View>

      {/* How it works */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>How it works</Text>
        <View style={styles.stepList}>
          {[
            "Admin or Supervisor creates and assigns a task",
            "Worker accepts, travels to site, and GPS check-in",
            "Worker captures photo evidence and notes",
            "Supervisor reviews evidence and verifies completion",
            "Full audit trail stored — every action traceable",
          ].map((step, i) => (
            <View key={i} style={styles.stepRow}>
              <View style={styles.stepNum}><Text style={styles.stepNumText}>{i + 1}</Text></View>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Features */}
      <Text style={styles.sectionHeader}>Core features</Text>
      <View style={styles.featureGrid}>
        {FEATURES.map((f) => (
          <View key={f.title} style={styles.featureCard}>
            <Text style={styles.featureIcon}>{f.icon}</Text>
            <Text style={styles.featureTitle}>{f.title}</Text>
            <Text style={styles.featureDesc}>{f.desc}</Text>
          </View>
        ))}
      </View>

      {/* Roles */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Role-based access</Text>
        {ROLES.map((r) => (
          <View key={r.role} style={styles.roleRow}>
            <View style={[styles.roleDot, { backgroundColor: r.color }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.roleTitle}>{r.role}</Text>
              <Text style={styles.roleDesc}>{r.desc}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* Footer CTA */}
      <Pressable style={styles.primaryBtn} onPress={() => router.push("/auth")}>
        <Text style={styles.primaryBtnText}>Sign in to your workspace →</Text>
      </Pressable>

      <Text style={styles.footer}>GroundWork · Field operations made accountable</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 14, paddingBottom: 40 },

  hero: {
    backgroundColor: C.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    padding: 20,
    gap: 10,
    alignItems: "flex-start",
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: "rgba(29,106,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(29,106,255,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: { color: C.accent, fontWeight: "900", fontSize: 20 },
  title: { color: C.text, fontSize: 30, fontWeight: "900" },
  subtitle: { color: C.textSub, fontSize: 13, lineHeight: 20 },
  badgeRow: { flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 4 },
  badge: {
    backgroundColor: "rgba(29,106,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(29,106,255,0.3)",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { color: C.accent, fontSize: 11, fontWeight: "800" },

  card: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  sectionTitle: { color: C.text, fontWeight: "900", fontSize: 16 },
  sectionHeader: { color: C.text, fontWeight: "900", fontSize: 16, marginBottom: -4 },

  primaryBtn: {
    backgroundColor: C.accent,
    borderRadius: 14,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: { color: "#fff", fontWeight: "900", fontSize: 15 },
  secondaryBtn: {
    backgroundColor: "transparent",
    borderRadius: 14,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: C.border,
  },
  secondaryBtnText: { color: C.text, fontWeight: "800", fontSize: 15 },

  stepList: { gap: 10 },
  stepRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  stepNum: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: "rgba(29,106,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(29,106,255,0.35)",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  stepNumText: { color: C.accent, fontWeight: "900", fontSize: 12 },
  stepText: { color: C.textSub, fontSize: 13, lineHeight: 20, flex: 1 },

  featureGrid: { gap: 10 },
  featureCard: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  featureIcon: { fontSize: 22 },
  featureTitle: { color: C.text, fontWeight: "900", fontSize: 14 },
  featureDesc: { color: C.textSub, fontSize: 12, lineHeight: 18 },

  roleRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  roleDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  roleTitle: { color: C.text, fontWeight: "900", fontSize: 14 },
  roleDesc: { color: C.textSub, fontSize: 12, lineHeight: 18, marginTop: 2 },

  footer: { color: C.textMuted, fontSize: 11, textAlign: "center", marginTop: 4 },
});
