import { Animated, View, StyleSheet, Text } from "react-native";
import { useEffect, useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import { initializeDatabase } from "@/database/sqlite";
import { useAuthStore } from "@/store/authStore";
import { useNetworkListener } from "@/hooks/useNetwork";
import { useAutoSync } from "@/hooks/useAutoSync";
import AppTabs from "@/components/app-tabs";
import { api } from "@/services/api";
import { Slot, useSegments, useRouter } from "expo-router";
import { C, gradients } from "@/theme/colors";

const PUBLIC_SEGMENTS = ["main", "auth", "citizen-portal"];

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const initializeAuth = useAuthStore((s) => s.initializeAuth);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const [fadeAnim] = useState(() => new Animated.Value(1));
  const [scaleAnim] = useState(() => new Animated.Value(0.9));

  const segments = useSegments();
  const first = segments?.[0] as string | undefined;
  const router = useRouter();

  useNetworkListener();
  useAutoSync();

  // Worker location sync on open + every 2 min
  useEffect(() => {
    if (!isAuthenticated || user?.role !== "WORKER") return;
    const push = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        await api.patch("/users/me/location", {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      } catch { /* non-fatal */ }
    };
    void push();
    const interval = setInterval(() => void push(), 2 * 60 * 1000);
    return () => clearInterval(interval);
  }, [isAuthenticated, user?.role]);

  // Boot
  useEffect(() => {
    Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, tension: 100, friction: 8 }).start();
    const boot = async () => {
      await initializeDatabase();
      await initializeAuth();
      Animated.timing(fadeAnim, { toValue: 0, duration: 400, useNativeDriver: true })
        .start(() => setReady(true));
    };
    void boot();
  }, [fadeAnim, initializeAuth, scaleAnim]);

  // Redirect unauthenticated users away from protected routes to /main
  useEffect(() => {
    if (!ready || isAuthenticated) return;
    const isPublic = !first || PUBLIC_SEGMENTS.includes(first);
    if (!isPublic) router.replace("/main");
  }, [ready, isAuthenticated, first, router]);

  if (!ready) {
    return (
      <View style={styles.splash}>
        <LinearGradient colors={["#040C18", "#070F1A", "#040C18"]} style={StyleSheet.absoluteFill} />
        <View style={styles.orb1} />
        <View style={styles.orb2} />
        <Animated.View style={[styles.logoWrap, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
          <View style={styles.logoPulse} />
          <LinearGradient colors={gradients.primary} style={styles.logoBox} start={[0, 0]} end={[1, 1]}>
            <Text style={styles.logoText}>GW</Text>
          </LinearGradient>
          <Text style={styles.appName}>GroundWork</Text>
          <Text style={styles.tagline}>Field operations · Evidence · Verification</Text>
          <View style={styles.loadingRow}>
            <View style={styles.loadingDot} />
            <Text style={styles.loadingText}>Initializing workspace…</Text>
          </View>
        </Animated.View>
      </View>
    );
  }

  return isAuthenticated ? <AppTabs /> : <Slot />;
}

const styles = StyleSheet.create({
  splash: { flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  orb1: { position: "absolute", top: -120, left: -80, width: 280, height: 280, borderRadius: 140, backgroundColor: "rgba(37,99,235,0.18)" },
  orb2: { position: "absolute", bottom: -140, right: -80, width: 320, height: 320, borderRadius: 160, backgroundColor: "rgba(16,185,129,0.12)" },
  logoWrap: { alignItems: "center", gap: 14, position: "relative" },
  logoPulse: { position: "absolute", top: -10, left: -10, right: -10, bottom: -10, borderRadius: 36, borderWidth: 1, borderColor: "rgba(37,99,235,0.35)" },
  logoBox: { width: 88, height: 88, borderRadius: 26, alignItems: "center", justifyContent: "center", shadowColor: C.accent, shadowOpacity: 0.6, shadowOffset: { width: 0, height: 12 }, shadowRadius: 28 },
  logoText: { fontSize: 28, color: "#fff", fontWeight: "900" },
  appName: { fontSize: 36, fontWeight: "900", color: C.text, letterSpacing: 0.5 },
  tagline: { fontSize: 13, color: C.textSub, fontWeight: "500", textAlign: "center" },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  loadingDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.accentMid },
  loadingText: { fontSize: 12, color: C.textMuted, fontWeight: "600" },
});
