import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import { citizenService } from "@/services/citizen";

const C = {
  bg: "#050A14", card: "#0D1520", border: "#1C2B3A",
  accent: "#1D6AFF", text: "#E8EDF5", textSub: "#8AA0B6",
  textMuted: "#50657A", danger: "#EF4444", success: "#10B981",
};

type Photo = { uri: string; mimeType: string };

const SEVERITY_LABELS: Record<number, { label: string; color: string }> = {
  1: { label: "Low", color: "#10B981" },
  2: { label: "Minor", color: "#6EE7B7" },
  3: { label: "Moderate", color: "#F59E0B" },
  4: { label: "High", color: "#F97316" },
  5: { label: "Critical", color: "#EF4444" },
};

export default function CitizenPortalSubmit() {
  const router = useRouter();
  const { categoryId, categoryName } = useLocalSearchParams<{ categoryId: string; categoryName: string }>();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reportedBy, setReportedBy] = useState("");
  const [severity, setSeverity] = useState(3);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [loadingCoords, setLoadingCoords] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Get GPS on mount
  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          Alert.alert("Location required", "Enable GPS to geo-tag your report.");
          return;
        }
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      } catch (e: any) {
        Alert.alert("Location error", e?.message || "Unable to get GPS position.");
      } finally {
        setLoadingCoords(false);
      }
    })();
  }, []);

  const canSubmit = useMemo(
    () => Boolean(categoryId) && title.trim().length > 3 && coords !== null,
    [categoryId, title, coords]
  );

  const pickPhoto = async () => {
    if (photos.length >= 3) {
      Alert.alert("Limit reached", "You can attach up to 3 photos.");
      return;
    }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission required", "Allow photo access to attach images.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      allowsEditing: true,
      aspect: [4, 3],
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setPhotos((prev) => [...prev, { uri: asset.uri, mimeType: asset.mimeType ?? "image/jpeg" }]);
    }
  };

  const takePhoto = async () => {
    if (photos.length >= 3) {
      Alert.alert("Limit reached", "You can attach up to 3 photos.");
      return;
    }
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission required", "Allow camera access to take photos.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.7,
      allowsEditing: true,
      aspect: [4, 3],
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setPhotos((prev) => [...prev, { uri: asset.uri, mimeType: asset.mimeType ?? "image/jpeg" }]);
    }
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const submit = async () => {
    if (!categoryId || !coords) return;
    setSubmitting(true);
    try {
      const issue = await citizenService.submitIssue({
        title: title.trim(),
        description: description.trim() || undefined,
        categoryId,
        latitude: coords.latitude,
        longitude: coords.longitude,
        severity,
        reportedBy: reportedBy.trim() || undefined,
      });

      // Upload photos sequentially (non-fatal if they fail)
      for (const photo of photos) {
        try {
          await citizenService.uploadPhoto(issue.id, photo.uri, photo.mimeType);
        } catch {
          // photo upload failure is non-fatal
        }
      }

      Alert.alert(
        "Submitted ✓",
        `Your report has been received. Admin will review and assign a worker.\n\nTrack ID: ${issue.id}`,
        [{ text: "OK", onPress: () => router.replace("/citizen-portal") }]
      );
    } catch (e: any) {
      Alert.alert("Submit failed", e?.response?.data?.message || e?.message || "Unable to submit report");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      {/* Back */}
      <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
        <Text style={s.backText}>‹ Back</Text>
      </TouchableOpacity>

      {/* Title card */}
      <View style={s.card}>
        <Text style={s.heading}>Report an Issue</Text>
        {categoryName ? (
          <View style={s.categoryBadge}>
            <Text style={s.categoryBadgeText}>{categoryName}</Text>
          </View>
        ) : null}
        <Text style={s.subtext}>We'll geo-tag it and send it to admins for assignment.</Text>

        <Text style={s.label}>Title *</Text>
        <TextInput
          style={s.input}
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Pothole near main road"
          placeholderTextColor={C.textMuted}
        />

        <Text style={s.label}>Description (optional)</Text>
        <TextInput
          style={[s.input, { minHeight: 90 }]}
          value={description}
          onChangeText={setDescription}
          placeholder="Add any helpful details for resolution"
          placeholderTextColor={C.textMuted}
          multiline
          textAlignVertical="top"
        />

        <Text style={s.label}>Your name / contact (optional)</Text>
        <TextInput
          style={s.input}
          value={reportedBy}
          onChangeText={setReportedBy}
          placeholder="Phone or email — used to track your report"
          placeholderTextColor={C.textMuted}
          autoCapitalize="none"
          keyboardType="email-address"
        />
      </View>

      {/* Severity picker */}
      <View style={s.card}>
        <Text style={s.label}>Severity</Text>
        <View style={s.severityRow}>
          {[1, 2, 3, 4, 5].map((v) => {
            const meta = SEVERITY_LABELS[v];
            const active = severity === v;
            return (
              <TouchableOpacity
                key={v}
                style={[s.severityBtn, active && { backgroundColor: meta.color + "22", borderColor: meta.color }]}
                onPress={() => setSeverity(v)}
              >
                <Text style={[s.severityNum, active && { color: meta.color }]}>{v}</Text>
                <Text style={[s.severityLabel, active && { color: meta.color }]}>{meta.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Photos */}
      <View style={s.card}>
        <Text style={s.label}>Photos ({photos.length}/3)</Text>
        <Text style={s.subtext}>Attach photos to help admins understand the issue.</Text>

        {/* Photo previews */}
        {photos.length > 0 && (
          <View style={s.photoGrid}>
            {photos.map((photo, i) => (
              <View key={i} style={s.photoWrap}>
                <Image source={{ uri: photo.uri }} style={s.photoThumb} />
                <TouchableOpacity style={s.photoRemove} onPress={() => removePhoto(i)}>
                  <Text style={s.photoRemoveText}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <View style={s.photoActions}>
          <TouchableOpacity style={s.photoBtn} onPress={takePhoto} disabled={photos.length >= 3}>
            <Text style={s.photoBtnText}>📷  Camera</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.photoBtn} onPress={pickPhoto} disabled={photos.length >= 3}>
            <Text style={s.photoBtnText}>🖼  Gallery</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Location */}
      <View style={s.card}>
        <Text style={s.label}>Location</Text>
        {loadingCoords ? (
          <View style={s.row}>
            <ActivityIndicator color={C.accent} size="small" />
            <Text style={s.subtext}>Getting GPS…</Text>
          </View>
        ) : coords ? (
          <View style={s.row}>
            <Text style={s.coordText}>📍 {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}</Text>
            <View style={s.gpsBadge}><Text style={s.gpsBadgeText}>GPS ✓</Text></View>
          </View>
        ) : (
          <Text style={s.errorText}>Location unavailable — report may not be geo-tagged</Text>
        )}
        <Text style={s.subtext}>Admin will auto-derive zone and address from coordinates.</Text>
      </View>

      {/* Submit */}
      <TouchableOpacity
        style={[s.submitBtn, (!canSubmit || submitting) && s.submitDisabled]}
        disabled={!canSubmit || submitting}
        onPress={submit}
      >
        {submitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={s.submitText}>Submit Report</Text>
        )}
      </TouchableOpacity>

      <Text style={s.note}>
        Your report is anonymous unless you provide contact info above.
      </Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  backBtn: { marginBottom: 4 },
  backText: { color: C.accent, fontWeight: "800", fontSize: 14 },
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 18, padding: 16, gap: 10 },
  heading: { color: C.text, fontSize: 22, fontWeight: "900" },
  categoryBadge: { alignSelf: "flex-start", backgroundColor: "rgba(29,106,255,0.15)", borderWidth: 1, borderColor: "rgba(29,106,255,0.35)", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  categoryBadgeText: { color: C.accent, fontSize: 12, fontWeight: "800" },
  subtext: { color: C.textSub, fontSize: 12, lineHeight: 18 },
  label: { color: C.textSub, fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.5 },
  input: { backgroundColor: "#111C2B", borderWidth: 1, borderColor: C.border, color: C.text, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, minHeight: 46, fontSize: 14 },
  severityRow: { flexDirection: "row", gap: 8 },
  severityBtn: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: "#111C2B", gap: 2 },
  severityNum: { color: C.textSub, fontWeight: "900", fontSize: 16 },
  severityLabel: { color: C.textMuted, fontSize: 9, fontWeight: "700" },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  photoWrap: { position: "relative" },
  photoThumb: { width: 90, height: 90, borderRadius: 12, borderWidth: 1, borderColor: C.border },
  photoRemove: { position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: C.danger, alignItems: "center", justifyContent: "center" },
  photoRemoveText: { color: "#fff", fontSize: 10, fontWeight: "900" },
  photoActions: { flexDirection: "row", gap: 10 },
  photoBtn: { flex: 1, height: 44, backgroundColor: "#111C2B", borderWidth: 1, borderColor: C.border, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  photoBtnText: { color: C.text, fontWeight: "700", fontSize: 13 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  coordText: { flex: 1, color: C.text, fontWeight: "700", fontSize: 13 },
  gpsBadge: { backgroundColor: "rgba(16,185,129,0.15)", borderWidth: 1, borderColor: "rgba(16,185,129,0.35)", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 },
  gpsBadgeText: { color: C.success, fontSize: 11, fontWeight: "800" },
  errorText: { color: C.danger, fontWeight: "700", fontSize: 13 },
  submitBtn: { backgroundColor: C.accent, borderRadius: 14, height: 54, alignItems: "center", justifyContent: "center" },
  submitDisabled: { opacity: 0.5 },
  submitText: { color: "#fff", fontWeight: "900", fontSize: 16 },
  note: { color: C.textMuted, fontSize: 11, textAlign: "center" },
});
