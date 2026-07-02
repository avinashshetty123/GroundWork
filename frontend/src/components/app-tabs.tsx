import { Slot, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAuthStore } from "../store/authStore";

type NavKey = "tasks" | "map" | "chat" | "dashboard" | "sync" | "profile";

export default function AppTabs() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  const isAdminOrSupervisor =
    user?.role === "ADMIN" || user?.role === "SUPERVISOR";

  const navItems = useMemo(
    () =>
      [
        {
          key: "tasks" as const,
          label: "Tasks",
          route: "/",
          icon: "clipboard" as const,
        },
        {
          key: "map" as const,
          label: "Map",
          route: "/map",
          icon: "map" as const,
        },
        {
          key: "chat" as const,
          label: "Chat",
          route: "/chat",
          icon: "chatbubbles" as const,
        },
        {
          key: "dashboard" as const,
          label: "Analytics",
          route: "/dashboard",
          icon: "bar-chart" as const,
          hidden: !isAdminOrSupervisor,
        },
        {
          key: "sync" as const,
          label: "Sync",
          route: "/sync",
          icon: "sync" as const,
        },
        {
          key: "profile" as const,
          label: "Profile",
          route: "/profile",
          icon: "person" as const,
        },
      ].filter((i) => !i.hidden),
    [isAdminOrSupervisor],
  );

  return (
    <View style={styles.shell}>
      <View style={styles.contentWrap}>
        <Slot />
      </View>

      <View style={styles.bottomBar} pointerEvents="box-none">
        {navItems.map((item) => (
          <Pressable
            key={item.key}
            style={styles.navItem}
            onPress={() => router.push(item.route as any)}
          >
            <Ionicons name={item.icon as any} size={22} color="#E8EDF5" />
            <Text style={styles.navLabel}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: "#050A14" },
  contentWrap: { flex: 1, paddingBottom: 72 },
  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 64,
    backgroundColor: "#08101C",
    borderTopColor: "#182334",
    borderTopWidth: 1,
    paddingBottom: 6,
    paddingTop: 6,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
  },
  navItem: {
    alignItems: "center",
    gap: 4,
    flex: 1,
  },
  navLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#E8EDF5",
  },
});
