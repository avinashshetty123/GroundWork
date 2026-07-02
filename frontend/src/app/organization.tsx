import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { api } from "../services/api";
import { useAuthStore } from "../store/authStore";
import { Ionicons } from "@expo/vector-icons";

const C = {
  bg: "#050A14",
  card: "#0D1520",
  border: "#1C2B3A",
  accent: "#1D6AFF",
  text: "#E8EDF5",
  textSub: "#8AA0B6",
  textMuted: "#50657A",
  success: "#10B981",
  danger: "#EF4444",
};

type OrgUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  phone?: string;
  zone?: string;
  isActive: boolean;
};

type Organization = {
  id: string;
  name: string;
  description?: string;
};

export default function OrganizationScreen() {
  const { user } = useAuthStore();
  const [org, setOrg] = useState<Organization | null>(null);
  const [members, setMembers] = useState<OrgUser[]>([]);
  const [loading, setLoading] = useState(true);

  // New Org creation / joining state (if not already in one)
  const [orgName, setOrgName] = useState("");
  const [orgIdInput, setOrgIdInput] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadOrgData = async () => {
    const organizationId = (user as any)?.organizationId as string | undefined;

    if (!organizationId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [orgRes, usersRes] = await Promise.all([
        api.get(`/organizations/${organizationId}`),
        api.get("/users"),
      ]);
      setOrg(orgRes.data);
      setMembers(usersRes.data || []);
    } catch (e) {
      console.warn("Error loading organization details", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Avoid triggering cascading renders from direct async calls in effects.
    const t = setTimeout(() => {
      void loadOrgData();
    }, 0);

    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [(user as any)?.organizationId]);

  const handleCreateOrg = async () => {
    if (!orgName.trim())
      return Alert.alert("Name required", "Please enter an organization name.");
    setSubmitting(true);
    try {
      const res = await api.post("/organizations", { name: orgName.trim() });
      const createdOrg = res.data;
      // Since user is creating, let's update their local organizationId using login store trigger
      // To keep simple, we tell user to log out or we update their profile
      Alert.alert(
        "Created",
        `Organization "${createdOrg.name}" created! Please re-login to activate organization dashboard.`,
      );
    } catch (e: any) {
      Alert.alert(
        "Error",
        e?.response?.data?.message || "Unable to create organization.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handlePromote = async (memberId: string, nextRole: string) => {
    try {
      await api.patch(`/users/${memberId}/role`, { role: nextRole });
      Alert.alert("Promoted", `User promoted to ${nextRole} successfully.`);
      void loadOrgData();
    } catch (e: any) {
      Alert.alert(
        "Error",
        e?.response?.data?.message || "Unable to promote user.",
      );
    }
  };

  const handleDeactivate = async (memberId: string) => {
    Alert.alert(
      "Confirm Deactivation",
      "Are you sure you want to deactivate this member?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Deactivate",
          style: "destructive",
          onPress: async () => {
            try {
              await api.patch(`/users/${memberId}/deactivate`);
              Alert.alert("Deactivated", "Member deactivated successfully.");
              void loadOrgData();
            } catch (e: any) {
              Alert.alert(
                "Error",
                e?.response?.data?.message || "Unable to deactivate user.",
              );
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={C.accent} size="large" />
      </View>
    );
  }

  // Fallback: If user is not associated with an organization yet
  if (!(user as any)?.organizationId) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.centerContent}
      >
        <Ionicons name="business-outline" size={60} color={C.accent} />
        <Text style={styles.noOrgTitle}>No Organization Associated</Text>
        <Text style={styles.noOrgSub}>
          To access tasking and operation workspaces, you must either join or
          create an organization.
        </Text>

        <View style={styles.actionCard}>
          <Text style={styles.cardHeader}>Create a New Organization</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. City Power & Water Corp"
            placeholderTextColor={C.textMuted}
            value={orgName}
            onChangeText={setOrgName}
          />
          <TouchableOpacity
            style={styles.btn}
            onPress={handleCreateOrg}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>Create Organization</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Org Information Header */}
      <View style={styles.orgHeader}>
        <Ionicons name="business" size={32} color={C.accent} />
        <View style={{ flex: 1 }}>
          <Text style={styles.orgName}>{org?.name}</Text>
          <Text style={styles.orgSub}>Active Organization Dashboard</Text>
        </View>
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.infoLabel}>Organization Share ID</Text>
        <Text style={styles.infoVal}>{org?.id}</Text>
        <Text style={styles.infoDesc}>
          Share this ID with other workers or supervisors so they can join your
          organization.
        </Text>
      </View>

      {/* Members Section */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Members ({members.length})</Text>
      </View>

      <View style={styles.membersList}>
        {members.map((member) => {
          const currentUserId = (user as any)?.id as string;
          const currentUserRole = (user as any)?.role as string;

          const isSelf = member.id === currentUserId;
          const isAdmin = currentUserRole === "ADMIN";

          return (
            <View key={member.id} style={styles.memberCard}>
              <View style={styles.memberAvatar}>
                <Text style={styles.memberAvatarText}>
                  {member.name.slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.memberName}>
                    {member.name} {isSelf && "(You)"}
                  </Text>
                  <View
                    style={[
                      styles.roleBadge,
                      member.role === "ADMIN"
                        ? styles.roleAdmin
                        : member.role === "SUPERVISOR"
                          ? styles.roleSupervisor
                          : styles.roleWorker,
                    ]}
                  >
                    <Text style={styles.roleText}>{member.role}</Text>
                  </View>
                </View>
                <Text style={styles.memberEmail}>{member.email}</Text>
                {member.zone ? (
                  <Text style={styles.memberZone}>Zone: {member.zone}</Text>
                ) : null}
              </View>

              {/* Action buttons (only for Admin to promote/demote/deactivate others) */}
              {isAdmin && !isSelf && member.isActive && (
                <View style={styles.actionsRow}>
                  {member.role === "WORKER" && (
                    <TouchableOpacity
                      style={styles.actionIconBtn}
                      onPress={() => handlePromote(member.id, "SUPERVISOR")}
                    >
                      <Ionicons
                        name="arrow-up-circle-outline"
                        size={20}
                        color={C.accent}
                      />
                    </TouchableOpacity>
                  )}
                  {member.role === "SUPERVISOR" && (
                    <TouchableOpacity
                      style={styles.actionIconBtn}
                      onPress={() => handlePromote(member.id, "ADMIN")}
                    >
                      <Ionicons
                        name="ribbon-outline"
                        size={20}
                        color={C.success}
                      />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={styles.actionIconBtn}
                    onPress={() => handleDeactivate(member.id)}
                  >
                    <Ionicons name="trash-outline" size={20} color={C.danger} />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  center: {
    flex: 1,
    backgroundColor: C.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  centerContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 16,
  },
  noOrgTitle: { color: C.text, fontSize: 20, fontWeight: "800", marginTop: 12 },
  noOrgSub: {
    color: C.textSub,
    fontSize: 13,
    textAlign: "center",
    paddingHorizontal: 20,
    lineHeight: 18,
  },
  actionCard: {
    width: "100%",
    backgroundColor: C.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    padding: 20,
    gap: 12,
    marginTop: 12,
  },
  cardHeader: { color: C.text, fontSize: 15, fontWeight: "800" },
  input: {
    backgroundColor: "#111C2B",
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    height: 46,
    paddingHorizontal: 14,
    color: C.text,
  },
  btn: {
    backgroundColor: C.accent,
    borderRadius: 12,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  btnText: { color: "#fff", fontWeight: "800" },

  orgHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 12,
  },
  orgName: { fontSize: 22, fontWeight: "900", color: C.text },
  orgSub: { color: C.textSub, fontSize: 12, marginTop: 2 },
  infoCard: {
    backgroundColor: C.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 8,
  },
  infoLabel: {
    color: C.textMuted,
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  infoVal: { color: C.accent, fontSize: 14, fontWeight: "800" },
  infoDesc: { color: C.textSub, fontSize: 12, lineHeight: 16 },
  sectionHeader: { marginVertical: 4 },
  sectionTitle: { color: C.text, fontSize: 17, fontWeight: "800" },
  membersList: { gap: 10 },
  memberCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    padding: 14,
  },
  memberAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(115,131,153,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  memberAvatarText: { color: C.textSub, fontWeight: "800", fontSize: 12 },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  memberName: { color: C.text, fontWeight: "800", fontSize: 14 },
  memberEmail: { color: C.textSub, fontSize: 12 },
  memberZone: { color: C.textMuted, fontSize: 11, marginTop: 2 },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  roleAdmin: { backgroundColor: "rgba(239,68,68,0.15)" },
  roleSupervisor: { backgroundColor: "rgba(245,158,11,0.15)" },
  roleWorker: { backgroundColor: "rgba(16,185,129,0.15)" },
  roleText: { fontSize: 9, fontWeight: "800", color: C.text },
  actionsRow: { flexDirection: "row", gap: 6, marginLeft: 8 },
  actionIconBtn: { padding: 4 },
});
