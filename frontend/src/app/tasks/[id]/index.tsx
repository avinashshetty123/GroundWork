import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  getLocalTaskById,
  queueOperation,
  saveTasksLocal,
  LocalTask,
} from "../../../database/helpers";
import { taskService } from "../../../services/tasks";
import { useAuthStore } from "../../../store/authStore";
import { isValidTransition, TaskStatus } from "../../../sync/stateMachine";

const C = {
  bg: "#050A14",
  card: "#0D1520",
  border: "#1C2B3A",
  accent: "#1D6AFF",
  text: "#E8EDF5",
  textSub: "#8AA0B6",
  textMuted: "#50657A",
};

export default function TaskDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useAuthStore((s) => s.user);
  const [task, setTask] = useState<LocalTask | null>(null);
  const [remoteTask, setRemoteTask] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [blockReason, setBlockReason] = useState("");

  const loadTask = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const cached = await getLocalTaskById(id);
      if (cached) setTask(cached);

      const remote = await taskService.getTaskDetails(id);
      setRemoteTask(remote);
      await saveTasksLocal([remote]);
      const refreshed = await getLocalTaskById(id);
      if (refreshed) setTask(refreshed);
    } catch {
      const cached = await getLocalTaskById(id);
      setTask(cached);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadTask();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadTask]);

  const currentTask = task ?? remoteTask;
  const checklistItems = (() => {
    if (!currentTask?.checklist) return [];
    try {
      const parsed = JSON.parse(currentTask.checklist);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  })();

  const handleStatusChange = async (
    nextStatus: TaskStatus,
    payload: Record<string, any> = {},
  ) => {
    if (!task && !remoteTask) return;
    const currentStatus = (task?.status || remoteTask?.status) as TaskStatus;
    if (!isValidTransition(currentStatus, nextStatus, user?.role || "WORKER")) {
      Alert.alert(
        "Invalid transition",
        `Cannot move from ${currentStatus} to ${nextStatus} as ${user?.role}.`,
      );
      return;
    }

    setBusy(true);
    try {
      await queueOperation({
        taskId: id!,
        operationType: "UPDATE_STATUS",
        payload: {
          status: nextStatus,
          timestamp: new Date().toISOString(),
          ...payload,
        },
      });
      Alert.alert("Queued", `Task will move to ${nextStatus} on sync.`);
      await loadTask();
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Unable to update task.");
    } finally {
      setBusy(false);
    }
  };

  const handleBlocked = () => {
    if (!blockReason.trim()) {
      Alert.alert("Reason required", "Please enter a block reason.");
      return;
    }
    void handleStatusChange("BLOCKED", { reason: blockReason.trim() });
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={C.accent} size="large" />
      </View>
    );
  }

  if (!currentTask) {
    return (
      <View style={styles.center}>
        <Text style={styles.info}>Task details not found.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isWorker = user?.role === "WORKER";
  const isSupervisor = user?.role === "SUPERVISOR" || user?.role === "ADMIN";

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={() => router.back()}>
        <Text style={styles.backLink}>{"<"} Back</Text>
      </TouchableOpacity>

      <View style={styles.headerCard}>
        <Text style={styles.title}>{currentTask.title}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{currentTask.status}</Text>
        </View>
        <Text style={styles.desc}>
          {currentTask.description || "No description provided."}
        </Text>
        <Text style={styles.meta}>
          {currentTask.latitude.toFixed(5)}, {currentTask.longitude.toFixed(5)}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Task summary</Text>
        <Row
          label="Category"
          value={currentTask.category.replace(/_/g, " ").toUpperCase()}
        />
        <Row label="Status" value={currentTask.status} />
        <Row label="Checklist items" value={String(checklistItems.length)} />
        <Row
          label="Evidence"
          value={String(remoteTask?.evidence?.length ?? 0)}
        />
      </View>

      {checklistItems.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Checklist</Text>
          {checklistItems.map((item: string, index: number) => (
            <View key={`${item}-${index}`} style={styles.checkItem}>
              <Text style={styles.checkDot}>•</Text>
              <Text style={styles.checkText}>{item}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {isWorker ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Worker actions</Text>
          {currentTask.status === "ASSIGNED" ? (
            <ActionButton
              label="Accept task"
              onPress={() => void handleStatusChange("ACCEPTED")}
              disabled={busy}
            />
          ) : null}
          {currentTask.status === "ACCEPTED" ? (
            <ActionButton
              label="Start travel"
              onPress={() => void handleStatusChange("EN_ROUTE")}
              disabled={busy}
            />
          ) : null}
          {currentTask.status === "EN_ROUTE" ? (
            <ActionButton
              label="Check in on site"
              onPress={() =>
                router.push({
                  pathname: "/tasks/[id]/checkin",
                  params: { id: currentTask.id },
                })
              }
              disabled={busy}
            />
          ) : null}
          {currentTask.status === "ARRIVED" ? (
            <ActionButton
              label="Capture before photo"
              onPress={() =>
                router.push({
                  pathname: "/tasks/[id]/verify",
                  params: { id: currentTask.id, mode: "BEFORE" },
                })
              }
              disabled={busy}
            />
          ) : null}
          {currentTask.status === "IN_PROGRESS" ? (
            <>
              <View style={styles.inlineField}>
                <Text style={styles.inlineLabel}>Block reason</Text>
                <TextInput
                  style={styles.inlineInput}
                  placeholder="Add a reason if this task must be paused"
                  placeholderTextColor={C.textMuted}
                  value={blockReason}
                  onChangeText={setBlockReason}
                />
              </View>
              <ActionButton
                label="Submit completion evidence"
                onPress={() => {
                  void router.push({
                    pathname: "/tasks/[id]/verify",
                    params: { id: currentTask.id, mode: "AFTER" },
                  });
                }}
                disabled={busy}
              />
              <ActionButton
                label="Mark blocked"
                onPress={handleBlocked}
                disabled={busy}
                danger
              />
            </>
          ) : null}
          {currentTask.status === "BLOCKED" ? (
            <ActionButton
              label="Resume work"
              onPress={() => void handleStatusChange("IN_PROGRESS")}
              disabled={busy}
            />
          ) : null}
          {currentTask.status === "REOPENED" ? (
            <ActionButton
              label="Re-accept task"
              onPress={() => void handleStatusChange("ACCEPTED")}
              disabled={busy}
            />
          ) : null}
        </View>
      ) : null}

      {isSupervisor ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Supervisor review</Text>
          {currentTask.status === "RESOLVED" ? (
            <>
              <ActionButton
                label="Verify and close"
                onPress={() => void handleStatusChange("VERIFIED")}
                disabled={busy}
              />
              <ActionButton
                label="Reopen task"
                onPress={() => void handleStatusChange("REOPENED")}
                disabled={busy}
                danger
              />
            </>
          ) : (
            <Text style={styles.info}>
              Review becomes available once the worker resolves the task.
            </Text>
          )}
        </View>
      ) : null}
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

function ActionButton({
  label,
  onPress,
  disabled,
  danger,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[
        styles.actionBtn,
        danger && styles.actionBtnDanger,
        disabled && styles.actionBtnDisabled,
      ]}
      onPress={onPress}
      disabled={disabled}
    >
      <Text style={styles.actionBtnText}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.bg,
    gap: 12,
  },
  info: { color: C.textSub, textAlign: "center" },
  backBtn: {
    backgroundColor: C.accent,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  backBtnText: { color: "#fff", fontWeight: "800" },
  backLink: { color: C.accent, fontWeight: "800", marginBottom: 4 },
  headerCard: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  title: { color: C.text, fontSize: 24, fontWeight: "900" },
  badge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    backgroundColor: C.accent + "22",
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  badgeText: { color: C.accent, fontWeight: "800", fontSize: 12 },
  desc: { color: C.textSub, lineHeight: 18 },
  meta: { color: C.textMuted, fontSize: 12 },
  card: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  sectionTitle: { color: C.text, fontSize: 17, fontWeight: "800" },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  rowLabel: { color: C.textSub },
  rowValue: { color: C.text, fontWeight: "700", textAlign: "right", flex: 1 },
  checkItem: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  checkDot: { color: C.accent, fontSize: 18, lineHeight: 22 },
  checkText: { color: C.textSub, flex: 1, lineHeight: 20 },
  inlineField: { gap: 6 },
  inlineLabel: {
    color: C.textMuted,
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  inlineInput: {
    backgroundColor: "#111C2B",
    borderWidth: 1,
    borderColor: C.border,
    color: C.text,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
  },
  actionBtn: {
    backgroundColor: C.accent,
    borderRadius: 14,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  actionBtnDanger: { backgroundColor: "#C62828" },
  actionBtnDisabled: { opacity: 0.6 },
  actionBtnText: { color: "#fff", fontWeight: "800", textAlign: "center" },
});
