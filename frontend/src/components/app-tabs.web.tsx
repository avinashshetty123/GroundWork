import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuthStore } from "../store/authStore";

export default function AppTabs() {
  const user = useAuthStore((s) => s.user);

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: true,
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = "help-circle";

          if (route.name === "index")
            iconName = focused ? "clipboard" : "clipboard-outline";
          else if (route.name === "chat")
            iconName = focused ? "chatbubbles" : "chatbubbles-outline";
          else if (route.name === "profile")
            iconName = focused ? "person" : "person-outline";
          else if (route.name === "dashboard")
            iconName = focused ? "bar-chart" : "bar-chart-outline";

          return <Ionicons name={iconName} size={size - 2} color={color} />;
        },
        tabBarActiveTintColor: "#1D6AFF",
        tabBarInactiveTintColor: "#5E728C",
        tabBarStyle: {
          backgroundColor: "#08101C",
          borderTopColor: "#182334",
          borderTopWidth: 1,
          height: 64,
          paddingBottom: 6,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "700",
        },
      })}
    >
      {/* 4-icon bar; routes not included here won't appear in tab bar */}
      <Tabs.Screen name="index" options={{ title: "Tasks" }} />
      <Tabs.Screen name="chat" options={{ title: "Report" }} />
      <Tabs.Screen
        name="dashboard"
        options={{
          title: "Dashboard",
          href: user?.role === "WORKER" ? null : undefined,
        }}
      />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
