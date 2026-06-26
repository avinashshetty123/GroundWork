import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { getLocalTaskById, queueOperation, LocalTask } from '../../../database/helpers';

const C = {
  bg: '#050A14',
  card: '#0D1520',
  border: '#1C2B3A',
  accent: '#1D6AFF',
  success: '#10B981',
  text: '#E8EDF5',
  textSub: '#8AA0B6',
  textMuted: '#50657A',
  danger: '#EF4444',
};

function computeDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function CheckInScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [task, setTask] = useState<LocalTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentCoords, setCurrentCoords] = useState<{ latitude: number; longitude: number; accuracy: number | null } | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        if (!id) return;
        const tData = await getLocalTaskById(id);
        setTask(tData);
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Location permission required', 'Enable GPS to check in at the work site.');
          return;
        }

        const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        const coords = {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          accuracy: location.coords.accuracy ?? null,
        };
        setCurrentCoords(coords);
        if (tData) {
          setDistance(computeDistance(coords.latitude, coords.longitude, tData.latitude, tData.longitude));
        }
      } catch (e: any) {
        Alert.alert('Check-in error', e?.message || 'Unable to get location.');
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [id]);

  const handleCheckIn = async () => {
    if (!task) return;
    const GEOFENCE_RADIUS = 50;

    if (distance !== null && distance > GEOFENCE_RADIUS) {
      Alert.alert('Out of range', `You are ${Math.round(distance)}m away. Move within ${GEOFENCE_RADIUS}m to check in.`);
      return;
    }

    setCheckingIn(true);
    try {
      await queueOperation({
        taskId: task.id,
        operationType: 'UPDATE_STATUS',
        payload: {
          status: 'ARRIVED',
          latitude: currentCoords?.latitude || task.latitude,
          longitude: currentCoords?.longitude || task.longitude,
          accuracy: currentCoords?.accuracy || 0,
          timestamp: new Date().toISOString(),
        },
      });
      Alert.alert('Checked in', 'Arrival has been recorded and will sync when online.');
      router.replace({ pathname: '/tasks/[id]', params: { id: task.id } });
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Unable to queue check-in.');
    } finally {
      setCheckingIn(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={C.accent} size="large" />
        <Text style={styles.helper}>Checking your GPS position...</Text>
      </View>
    );
  }

  if (!task) {
    return (
      <View style={styles.center}>
        <Text style={styles.helper}>Task not found.</Text>
      </View>
    );
  }

  const withinRange = distance !== null && distance <= 50;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={() => router.back()}>
        <Text style={styles.back}>{'<'} Back</Text>
      </TouchableOpacity>

      <View style={styles.card}>
        <Text style={styles.title}>Arrive at site</Text>
        <Text style={styles.subtitle}>{task.title}</Text>
        <Text style={styles.helper}>Check-in is allowed only when you are inside the 50m geofence.</Text>
      </View>

      <View style={styles.card}>
        <Row label="Target location" value={`${task.latitude.toFixed(5)}, ${task.longitude.toFixed(5)}`} />
        <Row label="Your location" value={`${currentCoords?.latitude.toFixed(5) || 'Unknown'}, ${currentCoords?.longitude.toFixed(5) || 'Unknown'}`} />
        <Row label="Distance" value={distance !== null ? `${Math.round(distance)} meters` : 'Calculating...'} danger={!withinRange} />
        <Row label="Accuracy" value={currentCoords?.accuracy ? `±${Math.round(currentCoords.accuracy)}m` : 'N/A'} />

        <TouchableOpacity style={[styles.button, !withinRange && styles.buttonDisabled]} onPress={handleCheckIn} disabled={checkingIn}>
          {checkingIn ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Validate and check in</Text>}
        </TouchableOpacity>

        {__DEV__ ? (
          <Text style={styles.devNote}>
            Debugging: if location is unavailable, make sure Expo Go has location access and the device is on the same network as your dev server.
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );
}

function Row({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, danger && styles.rowValueDanger]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg, gap: 10 },
  helper: { color: C.textSub, textAlign: 'center', lineHeight: 18 },
  back: { color: C.accent, fontWeight: '800', marginBottom: 4 },
  card: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  title: { color: C.text, fontSize: 24, fontWeight: '900' },
  subtitle: { color: C.textSub, fontSize: 13 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rowLabel: { color: C.textSub },
  rowValue: { color: C.text, fontWeight: '700', textAlign: 'right', flex: 1 },
  rowValueDanger: { color: C.danger },
  button: {
    backgroundColor: C.success,
    borderRadius: 14,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontWeight: '800' },
  devNote: { color: C.textMuted, fontSize: 11, lineHeight: 16, marginTop: 4 },
});
