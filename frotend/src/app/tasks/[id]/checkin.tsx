import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View, TouchableOpacity, ActivityIndicator, Alert, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { getLocalTaskById, queueOperation, LocalTask } from '../../../database/helpers';
import { ThemedText } from '../../../components/themed-text';
import { ThemedView } from '../../../components/themed-view';
import { Spacing } from '../../../constants/theme';

let MapView: any;
let Marker: any;
let Circle: any;

if (Platform.OS !== 'web') {
  try {
    const Maps = require('react-native-maps');
    MapView = Maps.default;
    Marker = Maps.Marker;
    Circle = Maps.Circle;
  } catch (e) {
    console.warn('react-native-maps not available in check-in:', e);
  }
}

// Haversine formula to compute geodesic distance in meters
function computeDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // Earth radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // in meters
}

export default function CheckInScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [task, setTask] = useState<LocalTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentCoords, setCurrentCoords] = useState<{ latitude: number; longitude: number; accuracy: number | null } | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);

  const GEOFENCE_RADIUS = 50; // 50 meters

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      if (!id) return;

      const tData = await getLocalTaskById(id);
      setTask(tData);

      // Fetch location
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'GPS location permission is required for site check-in.');
        setLoading(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const { latitude, longitude, accuracy } = location.coords;
      setCurrentCoords({ latitude, longitude, accuracy });

      if (tData) {
        const d = computeDistance(latitude, longitude, tData.latitude, tData.longitude);
        setDistance(d);
      }
    } catch (e: any) {
      console.warn('Failed to load GPS coordinates:', e);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCheckIn = async (bypassGeofence = false) => {
    if (!task) return;

    if (!bypassGeofence && distance !== null && distance > GEOFENCE_RADIUS) {
      Alert.alert(
        'Out of Range',
        `You are currently ${Math.round(distance)}m away. You must be within ${GEOFENCE_RADIUS}m to check in.`
      );
      return;
    }

    try {
      setCheckingIn(true);
      const now = new Date().toISOString();

      await queueOperation({
        taskId: task.id,
        operationType: 'UPDATE_STATUS',
        payload: {
          status: 'ARRIVED',
          latitude: currentCoords?.latitude || task.latitude,
          longitude: currentCoords?.longitude || task.longitude,
          accuracy: currentCoords?.accuracy || 0,
          timestamp: now,
        },
      });

      Alert.alert('Checked In', 'Check-in validated successfully. You can now begin work.');
      router.replace({ pathname: '/tasks/[id]', params: { id: task.id } });
    } catch (e: any) {
      Alert.alert('Error', `Check-in failed: ${e.message}`);
    } finally {
      setCheckingIn(false);
    }
  };

  if (loading) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ActivityIndicator size="large" />
        <ThemedText style={{ marginTop: Spacing.two }}>Calculating GPS position...</ThemedText>
      </ThemedView>
    );
  }

  if (!task) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText>Task not found.</ThemedText>
      </ThemedView>
    );
  }

  const isWithinRange = distance !== null && distance <= GEOFENCE_RADIUS;

  return (
    <View style={styles.container}>
      <ThemedView style={styles.headerCard}>
        <TouchableOpacity onPress={() => router.back()}>
          <ThemedText style={{ color: '#0070f3', fontWeight: 'bold' }}>← Back</ThemedText>
        </TouchableOpacity>
        <ThemedText type="title" style={styles.title}>Arrived at Site</ThemedText>
        <ThemedText style={styles.subtitle}>
          Checking location matches task coordinates.
        </ThemedText>
      </ThemedView>

      {/* Map view geofence visualizer */}
      {Platform.OS !== 'web' && MapView && currentCoords ? (
        <MapView
          style={styles.map}
          initialRegion={{
            latitude: task.latitude,
            longitude: task.longitude,
            latitudeDelta: 0.003,
            longitudeDelta: 0.003,
          }}
          showsUserLocation={true}
        >
          {/* Target Issue Coordinate */}
          <Marker
            coordinate={{ latitude: task.latitude, longitude: task.longitude }}
            title="Issue Location"
            pinColor="red"
          />

          {/* 50m geofence circle */}
          <Circle
            center={{ latitude: task.latitude, longitude: task.longitude }}
            radius={GEOFENCE_RADIUS}
            strokeColor="rgba(0, 230, 118, 0.6)"
            fillColor="rgba(0, 230, 118, 0.1)"
          />
        </MapView>
      ) : (
        <ThemedView style={styles.webInfoCard}>
          <ThemedText style={{ fontWeight: 'bold' }}>Geofence Boundaries:</ThemedText>
          <ThemedText>Task Location: {task.latitude.toFixed(5)}, {task.longitude.toFixed(5)}</ThemedText>
          <ThemedText>
            Your Location: {currentCoords?.latitude.toFixed(5) || 'Unknown'}, {currentCoords?.longitude.toFixed(5) || 'Unknown'}
          </ThemedText>
        </ThemedView>
      )}

      <ThemedView style={styles.statusCard}>
        <View style={styles.row}>
          <ThemedText>Distance to Target:</ThemedText>
          <ThemedText style={[styles.val, { color: isWithinRange ? '#00e676' : '#ff1744' }]}>
            {distance !== null ? `${Math.round(distance)} meters` : 'Calculating...'}
          </ThemedText>
        </View>

        <View style={styles.row}>
          <ThemedText>GPS Accuracy:</ThemedText>
          <ThemedText style={styles.val}>
            {currentCoords?.accuracy ? `±${Math.round(currentCoords.accuracy)}m` : 'N/A'}
          </ThemedText>
        </View>

        <View style={styles.divider} />

        <TouchableOpacity
          style={[styles.checkInBtn, !isWithinRange && styles.disabledBtn]}
          onPress={() => handleCheckIn(false)}
          disabled={checkingIn}
        >
          {checkingIn ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <ThemedText style={styles.btnText}>Validate & Check-In</ThemedText>
          )}
        </TouchableOpacity>

        {/* Development Bypass Override */}
        <TouchableOpacity style={styles.overrideBtn} onPress={() => handleCheckIn(true)}>
          <ThemedText style={styles.overrideText}>[DEV] Simulate Site Arrival</ThemedText>
        </TouchableOpacity>
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCard: {
    padding: Spacing.three,
    backgroundColor: '#222',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    gap: Spacing.one,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#aaa',
    fontSize: 12,
  },
  map: {
    flex: 1,
  },
  webInfoCard: {
    flex: 1,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  statusCard: {
    backgroundColor: '#222',
    padding: Spacing.three,
    borderTopWidth: 1,
    borderTopColor: '#333',
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  val: {
    fontWeight: 'bold',
  },
  divider: {
    height: 1,
    backgroundColor: '#444',
    marginVertical: Spacing.one,
  },
  checkInBtn: {
    backgroundColor: '#2e7d32',
    height: 50,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    backgroundColor: '#555',
  },
  btnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  overrideBtn: {
    alignItems: 'center',
    paddingVertical: Spacing.one,
    marginTop: Spacing.one,
  },
  overrideText: {
    color: '#ff8f00',
    fontSize: 12,
    fontWeight: 'bold',
  },
});
