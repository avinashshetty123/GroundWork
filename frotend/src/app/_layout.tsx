import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { useColorScheme, Animated, View, StyleSheet } from 'react-native';
import { useEffect, useState } from 'react';
import { initializeDatabase } from '@/database/sqlite';
import { useAuthStore } from '@/store/authStore';
import { useNetworkListener } from '@/hooks/useNetwork';
import AppTabs from '@/components/app-tabs';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [ready, setReady] = useState(false);
  const initializeAuth = useAuthStore((s) => s.initializeAuth);
  const [fadeAnim] = useState(() => new Animated.Value(1));
  const [scaleAnim] = useState(() => new Animated.Value(0.9));

  useNetworkListener();

  useEffect(() => {
    // Entrance animation
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, tension: 100, friction: 8 }),
    ]).start();

    async function boot() {
      await initializeDatabase();
      await initializeAuth();
      // Fade out splash
      Animated.timing(fadeAnim, { toValue: 0, duration: 400, useNativeDriver: true }).start(() => {
        setReady(true);
      });
    }
    boot();
  }, [fadeAnim, initializeAuth, scaleAnim]);

  if (!ready) {
    return (
      <View style={styles.splash}>
        <Animated.View style={[styles.logoWrap, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
          <View style={styles.logoBox}>
            <Animated.Text style={styles.logoText}>⚡</Animated.Text>
          </View>
          <Animated.Text style={styles.appName}>GroundWork</Animated.Text>
          <Animated.Text style={styles.tagline}>Field Operations Platform</Animated.Text>
        </Animated.View>
      </View>
    );
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AppTabs />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: '#050A14',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: { alignItems: 'center', gap: 12 },
  logoBox: {
    width: 80, height: 80, borderRadius: 20,
    backgroundColor: '#1D6AFF',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#1D6AFF', shadowOpacity: 0.6, shadowOffset: { width: 0, height: 8 }, shadowRadius: 20,
  },
  logoText: { fontSize: 36 },
  appName: { fontSize: 32, fontWeight: '800', color: '#fff', letterSpacing: 1 },
  tagline: { fontSize: 13, color: '#5B7FBF', fontWeight: '500' },
});
