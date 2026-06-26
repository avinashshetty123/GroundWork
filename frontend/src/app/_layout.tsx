import { useColorScheme, Animated, View, StyleSheet, Text } from "react-native";
import { useEffect, useState } from "react";
import { initializeDatabase } from "@/database/sqlite";
import { useAuthStore } from "@/store/authStore";
import { useNetworkListener } from "@/hooks/useNetwork";
import AppTabs from "@/components/app-tabs";
import { AuthScreen } from "@/components/auth-screen";
import { api } from "@/services/api";
import { getApiBaseUrl } from "@/services/api-base-url";

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [ready, setReady] = useState(false);
  const initializeAuth = useAuthStore((s) => s.initializeAuth);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const login = useAuthStore((s) => s.login);
  const [backendStatus, setBackendStatus] = useState<{
    ok: boolean;
    message: string;
  }>({ ok: false, message: "Checking backend..." });
  const [fadeAnim] = useState(() => new Animated.Value(1));
  const [scaleAnim] = useState(() => new Animated.Value(0.9));

  useNetworkListener();

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }),
    ]).start();

    const boot = async () => {
      await initializeDatabase();
      await initializeAuth();
      try {
        const res = await api.get("/health");
        setBackendStatus({
          ok: true,
          message:
            res.data?.status === "ok"
              ? "Backend connected"
              : "Backend responded",
        });
      } catch {
        setBackendStatus({
          ok: false,
          message: `Backend offline: ${getApiBaseUrl()}`,
        });
      }
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }).start(() => {
        setReady(true);
      });
    };

    void boot();
  }, [fadeAnim, initializeAuth, scaleAnim]);

  const handleLogin = async (email: string, password: string) => {
    const res = await api.post("/auth/login", { email, password });
    const { accessToken, refreshToken, user } = res.data;
    await login(user, accessToken, refreshToken);
  };

  const handleRegister = async (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    zone?: string;
    role?: string;
    organizationId?: string;
    organizationName?: string;
  }) => {
    const res = await api.post("/auth/register", payload);
    const { accessToken, refreshToken, user } = res.data;
    await login(user, accessToken, refreshToken);
  };

  if (!ready) {
    return (
      <View style={styles.splash}>
        <Animated.View
          style={[
            styles.logoWrap,
            { opacity: fadeAnim, transform: [{ scale: scaleAnim }] },
          ]}
        >
          <View style={styles.logoBox}>
            <Text style={styles.logoText}>GW</Text>
          </View>
          <Text style={styles.appName}>GroundWork</Text>
          <Text style={styles.tagline}>Field operations platform</Text>
        </Animated.View>
      </View>
    );
  }

  return (
    // Wrap in a fragment to avoid invalid JSX
    <>
      {isAuthenticated ? (
        <AppTabs />
      ) : (
        <AuthScreen
          backendStatus={backendStatus}
          onLogin={handleLogin}
          onRegister={handleRegister}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: "#050A14",
    alignItems: "center",
    justifyContent: "center",
  },
  logoWrap: { alignItems: "center", gap: 12 },
  logoBox: {
    width: 80,
    height: 80,
    borderRadius: 20,
    backgroundColor: "#1D6AFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#1D6AFF",
    shadowOpacity: 0.6,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
  },
  logoText: { fontSize: 22, color: "#fff", fontWeight: "900" },
  appName: { fontSize: 32, fontWeight: "800", color: "#fff", letterSpacing: 1 },
  tagline: { fontSize: 13, color: "#5B7FBF", fontWeight: "500" },
});
