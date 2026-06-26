import React from 'react';
import { StyleSheet, View, TouchableOpacity, ScrollView } from 'react-native';
import { useAuthStore } from '../store/authStore';
import { ThemedText } from '../components/themed-text';
import { ThemedView } from '../components/themed-view';
import { Spacing } from '../constants/theme';

export default function ProfileScreen() {
  const { user, isAuthenticated, logout } = useAuthStore();

  if (!isAuthenticated) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText>Please authenticate from the Home tab first.</ThemedText>
      </ThemedView>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <ThemedView style={styles.card}>
        <ThemedText type="title">User Profile</ThemedText>
        <ThemedText style={styles.subtitle}>Current workspace status and options.</ThemedText>

        <View style={styles.divider} />

        <View style={styles.profileRow}>
          <ThemedText style={styles.label}>Full Name:</ThemedText>
          <ThemedText style={styles.value}>{user?.name}</ThemedText>
        </View>

        <View style={styles.profileRow}>
          <ThemedText style={styles.label}>Email Address:</ThemedText>
          <ThemedText style={styles.value}>{user?.email}</ThemedText>
        </View>

        <View style={styles.profileRow}>
          <ThemedText style={styles.label}>Security Role:</ThemedText>
          <View style={styles.roleBadge}>
            <ThemedText style={styles.roleText}>{user?.role}</ThemedText>
          </View>
        </View>

        <View style={styles.divider} />

        <TouchableOpacity style={styles.logoutButton} onPress={logout}>
          <ThemedText style={styles.logoutButtonText}>Log Out from Workspace</ThemedText>
        </TouchableOpacity>
      </ThemedView>

      <ThemedView style={styles.card}>
        <ThemedText style={styles.sectionHeader}>Operational Guidelines</ThemedText>
        <ThemedText style={styles.bodyText}>
          1. Check-In requires arriving within a 50m radius of the coordinate points before beginning inspections.
        </ThemedText>
        <ThemedText style={styles.bodyText}>
          2. Offline status caching supports automatic queuing. Re-establishing network automatically flushes operations.
        </ThemedText>
        <ThemedText style={styles.bodyText}>
          3. Photo evidence uploads are encrypted and verified against device coordinates.
        </ThemedText>
      </ThemedView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: Spacing.three,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.two,
    backgroundColor: '#222',
    marginBottom: Spacing.three,
    gap: Spacing.two,
  },
  subtitle: {
    color: '#aaa',
    fontSize: 14,
  },
  divider: {
    height: 1,
    backgroundColor: '#444',
    marginVertical: Spacing.one,
  },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.one,
  },
  label: {
    color: '#888',
    fontWeight: 'bold',
  },
  value: {
    color: '#fff',
    fontWeight: '500',
  },
  roleBadge: {
    backgroundColor: '#0070f3',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Spacing.one,
  },
  roleText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  logoutButton: {
    backgroundColor: '#c62828',
    height: 50,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.two,
  },
  logoutButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  sectionHeader: {
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: Spacing.one,
  },
  bodyText: {
    color: '#ccc',
    lineHeight: 20,
    fontSize: 13,
  },
});
