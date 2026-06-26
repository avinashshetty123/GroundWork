import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { WebView } from 'react-native-webview';
import { getLocalTasks, LocalTask, saveTasksLocal } from '../database/helpers';
import { taskService, TaskDto } from '../services/tasks';
import { useAuthStore } from '../store/authStore';
import { useSyncStore } from '../store/syncStore';

const C = {
  bg: '#050A14',
  card: '#0D1520',
  border: '#1C2B3A',
  accent: '#1D6AFF',
  text: '#E8EDF5',
  textSub: '#8AA0B6',
  textMuted: '#50657A',
  success: '#10B981',
};

const STATUS_COLOR: Record<string, string> = {
  CREATED: '#64748B',
  ASSIGNED: '#2563EB',
  ACCEPTED: '#D97706',
  EN_ROUTE: '#7C3AED',
  ARRIVED: '#059669',
  IN_PROGRESS: '#0891B2',
  RESOLVED: '#6D28D9',
  VERIFIED: '#047857',
  REOPENED: '#B45309',
  BLOCKED: '#DC2626',
  ESCALATED: '#9333EA',
  CANCELLED: '#374151',
};

function esc(value: string | null | undefined) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, ' ');
}

function buildOSMHtml(tasks: LocalTask[], userLat?: number, userLng?: number) {
  const centerLat = userLat || tasks[0]?.latitude || 12.9716;
  const centerLng = userLng || tasks[0]?.longitude || 77.5946;

  const markersJS = tasks.map((task) => {
    const color = STATUS_COLOR[task.status] || '#888888';
    const title = esc(task.title);
    const desc = esc(task.description);
    const category = esc(task.category.replace(/_/g, ' '));

    return `
      L.circleMarker([${task.latitude}, ${task.longitude}], {
        radius: 11,
        fillColor: '${color}',
        color: '#ffffff',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.92
      })
      .addTo(map)
      .bindPopup('<strong>${title}</strong><br/>${task.status}<br/>${category}<br/><small>${desc}</small>')
      .on('click', function () {
        window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'task', id: '${task.id}' }));
      });
    `;
  }).join('\n');

  const userMarker = userLat && userLng
    ? `L.circleMarker([${userLat}, ${userLng}], { radius: 8, fillColor: '#10B981', color: '#ffffff', weight: 2, opacity: 1, fillOpacity: 1 }).addTo(map).bindPopup('Your location');`
    : '';

  const bounds = tasks.length
    ? `var group = L.featureGroup(Object.values(map._layers).filter(function (l) { return l instanceof L.CircleMarker; })); map.fitBounds(group.getBounds().pad(0.2));`
    : '';

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { width: 100%; height: 100%; margin: 0; background: #050A14; }
    .leaflet-container { background: #050A14; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    .leaflet-popup-content-wrapper { background: #0D1520; color: #E8EDF5; border: 1px solid #1C2B3A; border-radius: 10px; }
    .leaflet-popup-tip { background: #0D1520; }
    .leaflet-control-attribution { background: rgba(13,21,32,0.8); color: #8AA0B6; }
    .leaflet-tile { filter: brightness(0.68) saturate(0.82) contrast(1.08); }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: true }).setView([${centerLat}, ${centerLng}], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: 'OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);
    ${markersJS}
    ${userMarker}
    setTimeout(function () { ${bounds} }, 250);
  </script>
</body>
</html>`;
}

export default function MapScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const [tasks, setTasks] = useState<LocalTask[]>([]);
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTask, setSelectedTask] = useState<LocalTask | null>(null);
  const [slideAnim] = useState(() => new Animated.Value(180));

  useEffect(() => {
    if (!isAuthenticated) return;

    const load = async () => {
      try {
        if (useAuthStore.getState().isAuthenticated && useSyncStore.getState().isOnline) {
          const remote = await taskService.getTasks();
          if (remote?.length) {
            await saveTasksLocal(remote);
            setTasks(remote.map(mapTaskDtoToLocal));
            return;
          }
        }

        {
          const cached = await getLocalTasks();
          setTasks(cached);
        }
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          setUserLoc({ lat: loc.coords.latitude, lng: loc.coords.longitude });
        }
      } catch {
        const cached = await getLocalTasks();
        setTasks(cached);
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [isAuthenticated]);

  const html = useMemo(() => buildOSMHtml(tasks, userLoc?.lat, userLoc?.lng), [tasks, userLoc]);

  const selectTask = (task: LocalTask | null) => {
    setSelectedTask(task);
    Animated.spring(slideAnim, {
      toValue: task ? 0 : 180,
      useNativeDriver: true,
      tension: 100,
      friction: 12,
    }).start();
  };

  if (!isAuthenticated) {
    return (
      <View style={styles.center}>
        <Text style={styles.gateText}>Sign in to view the field map.</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={C.accent} size="large" />
        <Text style={[styles.gateText, { marginTop: 12 }]}>Loading field data...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <WebView
        source={{ html }}
        style={StyleSheet.absoluteFill}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        onMessage={(event) => {
          try {
            const message = JSON.parse(event.nativeEvent.data);
            if (message.type === 'task') {
              const task = tasks.find((item) => item.id === message.id);
              if (task) selectTask(task);
            }
          } catch {
            // Ignore non-JSON messages.
          }
        }}
      />

      <View style={styles.legend}>
        <Text style={styles.legendText}>{tasks.length} active tasks</Text>
      </View>

      {userLoc ? (
        <View style={styles.gpsPill}>
          <View style={styles.gpsDot} />
          <Text style={styles.gpsText}>GPS verified</Text>
        </View>
      ) : null}

      {selectedTask ? (
        <Animated.View style={[styles.drawer, { transform: [{ translateY: slideAnim }] }]}>
          <View style={styles.drawerHandle} />
          <View style={styles.drawerTop}>
            <Text style={styles.drawerTitle} numberOfLines={2}>{selectedTask.title}</Text>
            <TouchableOpacity onPress={() => selectTask(null)}>
              <Text style={styles.drawerClose}>Close</Text>
            </TouchableOpacity>
          </View>
          <View style={[styles.drawerStatus, { backgroundColor: (STATUS_COLOR[selectedTask.status] || '#888') + '22' }]}>
            <Text style={[styles.drawerStatusText, { color: STATUS_COLOR[selectedTask.status] || '#888' }]}>
              {selectedTask.status}
            </Text>
          </View>
          <Text style={styles.drawerDesc} numberOfLines={2}>{selectedTask.description || 'No description provided.'}</Text>
          <TouchableOpacity
            style={styles.drawerBtn}
            onPress={() => {
              const taskId = selectedTask.id;
              selectTask(null);
              router.push(`/tasks/${taskId}`);
            }}
          >
            <Text style={styles.drawerBtnText}>Open Task Details</Text>
          </TouchableOpacity>
        </Animated.View>
      ) : null}
    </View>
  );
}

function mapTaskDtoToLocal(task: TaskDto): LocalTask {
  return {
    id: task.id,
    issue_id: task.issueId,
    title: task.title,
    description: task.description,
    category: task.category,
    status: task.status as any,
    latitude: task.latitude,
    longitude: task.longitude,
    checklist: task.checklist,
    version: task.version,
    assigned_at: task.assignedAt,
    updated_at: task.updatedAt,
  };
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  gateText: { color: C.textSub, fontSize: 15 },
  legend: {
    position: 'absolute',
    top: 58,
    left: 16,
    backgroundColor: 'rgba(13,21,32,0.92)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  legendText: { color: C.text, fontSize: 12, fontWeight: '700' },
  gpsPill: {
    position: 'absolute',
    top: 58,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(13,21,32,0.92)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  gpsDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.success },
  gpsText: { color: C.text, fontSize: 12, fontWeight: '700' },
  drawer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: C.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    padding: 20,
    gap: 12,
  },
  drawerHandle: { width: 40, height: 4, backgroundColor: C.border, borderRadius: 2, alignSelf: 'center', marginBottom: 4 },
  drawerTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  drawerTitle: { flex: 1, fontSize: 17, fontWeight: '800', color: C.text },
  drawerClose: { color: C.textSub, fontSize: 13, fontWeight: '800' },
  drawerStatus: { alignSelf: 'flex-start', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  drawerStatusText: { fontSize: 12, fontWeight: '800' },
  drawerDesc: { fontSize: 13, color: C.textSub, lineHeight: 18 },
  drawerBtn: {
    backgroundColor: C.accent,
    borderRadius: 12,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
