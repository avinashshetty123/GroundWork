import { Tabs } from 'expo-router';
import { useColorScheme, View, Text, StyleSheet } from 'react-native';

const TAB_ICON: Record<string, string> = {
  index: '📋',
  map: '🗺️',
  sync: '🔄',
  profile: '👤',
};

const TAB_LABEL: Record<string, string> = {
  index: 'Tasks',
  map: 'Map',
  sync: 'Sync',
  profile: 'Profile',
};

function TabIcon({ name, focused }: { name: string; focused: boolean }) {
  return (
    <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
      <Text style={[styles.icon, focused && styles.iconActive]}>{TAB_ICON[name]}</Text>
    </View>
  );
}

export default function AppTabs() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused }) => <TabIcon name={route.name} focused={focused} />,
        tabBarLabel: TAB_LABEL[route.name] || route.name,
        tabBarActiveTintColor: '#1D6AFF',
        tabBarInactiveTintColor: isDark ? '#555' : '#999',
        tabBarStyle: {
          backgroundColor: isDark ? '#0D1117' : '#fff',
          borderTopColor: isDark ? '#1C2333' : '#E8E8E8',
          borderTopWidth: 1,
          height: 60,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      })}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="map" />
      <Tabs.Screen name="sync" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  iconWrapActive: { backgroundColor: 'rgba(29, 106, 255, 0.12)' },
  icon: { fontSize: 18, opacity: 0.5 },
  iconActive: { opacity: 1 },
});
