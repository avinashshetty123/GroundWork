import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { citizenService, IssueCategory, CitizenIssueStatus } from "@/services/citizen";

const C = {
  bg: "#050A14", card: "#0D1520", border: "#1C2B3A",
  accent: "#1D6AFF", success: "#10B981", warning: "#F59E0B",
  text: "#E8EDF5", textSub: "#8AA0B6", textMuted: "#50657A",
  danger: "#EF4444",
};

const STATUS_COLOR: Record<string, string> = {
  CREATED: "#64748B", ASSIGNED: "#2563EB", ACCEPTED: "#D97706",
  IN_PROGRESS: "#0891B2", RESOLVED: "#6D28D9", VERIFIED: "#047857",
  CANCELLED: "#374151",
};

function CategoryList() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<IssueCategory[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    citizenService.getCategories()
      .then(setCategories)
      .catch((e) => setError(e?.response?.data?.message || e?.message || "Unable to load categories"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <View style={s.center}>
      <ActivityIndicator color={C.accent} />
      <Text style={s.helper}>Loading categories...</Text>
    </View>
  );

  if (error) return (
    <View style={s.center}>
      <Text style={s.errorText}>{error}</Text>
      <TouchableOpacity onPress={() => { setError(null); setLoading(true); citizenService.getCategories().then(setCategories).catch((e) => setError(e?.message)).finally(() => setLoading(false)); }}>
        <Text style={[s.helper, { color: C.accent, marginTop: 8 }]}>Retry</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <FlatList
      data={categories}
      keyExtractor={(item) => item.id}
      contentContainerStyle={s.list}
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      renderItem={({ item }) => (
        <Pressable
          onPress={() => router.push({ pathname: "/citizen-portal/submit", params: { categoryId: item.id, categoryName: item.name } })}
          style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }]}
        >
          <View style={s.cardInner}>
            <View style={s.iconCircle}>
              <Text style={s.iconText}>{(item.name || "?").slice(0, 1).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.cardTitle}>{item.name}</Text>
              {item.description ? <Text style={s.cardDesc}>{item.description}</Text> : null}
            </View>
            <Text style={s.arrow}>›</Text>
          </View>
        </Pressable>
      )}
    />
  );
}

function TrackReport() {
  const [contact, setContact] = useState("");
  const [issueId, setIssueId] = useState("");
  const [results, setResults] = useState<CitizenIssueStatus[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const searchByContact = async () => {
    if (!contact.trim()) return;
    setLoading(true); setError(null); setSearched(true);
    try {
      const data = await citizenService.trackByContact(contact.trim());
      setResults(data);
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Search failed");
    } finally { setLoading(false); }
  };

  const searchById = async () => {
    if (!issueId.trim()) return;
    setLoading(true); setError(null); setSearched(true);
    try {
      const data = await citizenService.trackById(issueId.trim());
      setResults([data]);
    } catch (e: any) {
      setError(e?.response?.data?.message || e?.message || "Report not found");
    } finally { setLoading(false); }
  };

  return (
    <ScrollView contentContainerStyle={s.trackWrap}>
      <View style={s.card}>
        <Text style={s.cardTitle}>Track by contact</Text>
        <Text style={s.cardDesc}>Enter the phone or email you used when reporting</Text>
        <View style={s.inputRow}>
          <TextInput
            style={s.input}
            value={contact}
            onChangeText={setContact}
            placeholder="Phone or email"
            placeholderTextColor={C.textMuted}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <TouchableOpacity style={s.searchBtn} onPress={searchByContact}>
            <Text style={s.searchBtnText}>Search</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>Track by Report ID</Text>
        <Text style={s.cardDesc}>Paste the Track ID shown after submission</Text>
        <View style={s.inputRow}>
          <TextInput
            style={s.input}
            value={issueId}
            onChangeText={setIssueId}
            placeholder="Report ID"
            placeholderTextColor={C.textMuted}
            autoCapitalize="none"
          />
          <TouchableOpacity style={s.searchBtn} onPress={searchById}>
            <Text style={s.searchBtnText}>Track</Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading && <ActivityIndicator color={C.accent} style={{ marginTop: 20 }} />}
      {error && <Text style={[s.errorText, { textAlign: "center", marginTop: 16 }]}>{error}</Text>}

      {searched && !loading && !error && results.length === 0 && (
        <Text style={[s.helper, { textAlign: "center", marginTop: 20 }]}>No reports found.</Text>
      )}

      {results.map((issue) => {
        const task = issue.tasks?.[0];
        const status = task?.status ?? "SUBMITTED";
        const color = STATUS_COLOR[status] ?? C.textMuted;
        return (
          <View key={issue.id} style={s.resultCard}>
            <View style={s.resultHeader}>
              <Text style={s.resultTitle} numberOfLines={2}>{issue.title}</Text>
              <View style={[s.statusBadge, { backgroundColor: color + "22" }]}>
                <Text style={[s.statusBadgeText, { color }]}>{status}</Text>
              </View>
            </View>
            <Text style={s.resultMeta}>{issue.category.name}</Text>
            {issue.address ? <Text style={s.resultMeta}>📍 {issue.address}</Text> : null}
            {issue.zone ? <Text style={s.resultMeta}>🗺 {issue.zone}</Text> : null}
            <Text style={s.resultMeta}>Submitted: {new Date(issue.createdAt).toLocaleDateString()}</Text>
            {task?.resolvedAt && <Text style={[s.resultMeta, { color: C.success }]}>✓ Resolved: {new Date(task.resolvedAt).toLocaleDateString()}</Text>}
            {task?.verifiedAt && <Text style={[s.resultMeta, { color: C.success }]}>✓ Verified: {new Date(task.verifiedAt).toLocaleDateString()}</Text>}
            <Text style={[s.resultId]}>ID: {issue.id}</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

export default function CitizenPortalHome() {
  const router = useRouter();
  const [tab, setTab] = useState<"report" | "track">("report");

  return (
    <View style={s.screen}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.push("/main")} style={s.backBtn}>
          <Text style={s.backText}>‹ Home</Text>
        </TouchableOpacity>
        <Text style={s.title}>Citizen Portal</Text>
        <Text style={s.subtitle}>Report issues or track your existing reports</Text>
      </View>

      {/* Tabs */}
      <View style={s.tabs}>
        {(["report", "track"] as const).map((t) => (
          <TouchableOpacity key={t} style={[s.tab, tab === t && s.tabActive]} onPress={() => setTab(t)}>
            <Text style={[s.tabText, tab === t && s.tabTextActive]}>
              {t === "report" ? "📋  Report Issue" : "🔍  Track Report"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === "report" ? <CategoryList /> : <TrackReport />}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 },
  backBtn: { marginBottom: 8 },
  backText: { color: C.accent, fontWeight: "800", fontSize: 14 },
  title: { color: C.text, fontSize: 24, fontWeight: "900" },
  subtitle: { color: C.textSub, fontSize: 13, marginTop: 4, lineHeight: 18 },
  tabs: { flexDirection: "row", marginHorizontal: 16, marginBottom: 14, backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 4, gap: 4 },
  tab: { flex: 1, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 10 },
  tabActive: { backgroundColor: C.accent },
  tabText: { color: C.textSub, fontWeight: "700", fontSize: 13 },
  tabTextActive: { color: "#fff", fontWeight: "900" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  helper: { color: C.textSub, fontSize: 12 },
  errorText: { color: C.danger, fontSize: 13, fontWeight: "700" },
  list: { paddingHorizontal: 16, paddingBottom: 24 },
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 18, overflow: "hidden", padding: 14, gap: 8 },
  cardInner: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconCircle: { width: 44, height: 44, borderRadius: 14, backgroundColor: "rgba(29,106,255,0.18)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(29,106,255,0.35)" },
  iconText: { color: C.accent, fontWeight: "900", fontSize: 16 },
  cardTitle: { color: C.text, fontWeight: "900", fontSize: 15 },
  cardDesc: { color: C.textSub, marginTop: 2, fontSize: 12, lineHeight: 16 },
  arrow: { color: C.textSub, fontWeight: "900", fontSize: 22 },
  trackWrap: { padding: 16, gap: 14 },
  inputRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  input: { flex: 1, backgroundColor: "#111C2B", borderWidth: 1, borderColor: C.border, color: C.text, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  searchBtn: { backgroundColor: C.accent, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10 },
  searchBtnText: { color: "#fff", fontWeight: "900", fontSize: 13 },
  resultCard: { backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 16, padding: 14, gap: 6 },
  resultHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  resultTitle: { flex: 1, color: C.text, fontWeight: "900", fontSize: 15 },
  statusBadge: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 },
  statusBadgeText: { fontSize: 11, fontWeight: "800" },
  resultMeta: { color: C.textSub, fontSize: 12 },
  resultId: { color: C.textMuted, fontSize: 10, marginTop: 4 },
});
