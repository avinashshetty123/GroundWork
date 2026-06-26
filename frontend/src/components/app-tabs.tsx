import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store/authStore';

const TAB_LABEL: Record<string, string> = {
  index: 'Tasks',
  map: 'Map',
  chat: 'Reporting',
  dashboard: 'Stats',
  organization: 'Org',
  profile: 'Profile',
};

export default function AppTabs() {
  const user = useAuthStore((s) => s.user);
  const isAdminOrSupervisor = user?.role === 'ADMIN' || user?.role === 'SUPERVISOR';

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: true,
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'help-circle';

          if (route.name === 'index') {
            iconName = focused ? 'clipboard' : 'clipboard-outline';
          } else if (route.name === 'map') {
            iconName = focused ? 'map' : 'map-outline';
          } else if (route.name === 'chat') {
            iconName = focused ? 'chatbubbles' : 'chatbubbles-outline';
          } else if (route.name === 'dashboard') {
            iconName = focused ? 'bar-chart' : 'bar-chart-outline';
          } else if (route.name === 'organization') {
            iconName = focused ? 'business' : 'business-outline';
          } else if (route.name === 'profile') {
            iconName = focused ? 'person' : 'person-outline';
          }

          return <Ionicons name={iconName} size={size - 2} color={color} />;
        },
        tabBarActiveTintColor: '#1D6AFF',
        tabBarInactiveTintColor: '#5E728C',
        tabBarStyle: {
          backgroundColor: '#08101C',
          borderTopColor: '#182334',
          borderTopWidth: 1,
          height: 64,
          paddingBottom: 6,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
        },
      })}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="map" />
      <Tabs.Screen name="chat" />
      {isAdminOrSupervisor ? <Tabs.Screen name="dashboard" /> : <Tabs.Screen name="dashboard" options={{ href: null }} />}
      <Tabs.Screen name="organization" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
