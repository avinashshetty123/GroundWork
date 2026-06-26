import { useEffect } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { useSyncStore } from '../store/syncStore';
import { useAuthStore } from '../store/authStore';
import { syncPending } from '../sync/syncEngine';

/**
 * Registers a global event listener for network changes.
 * Updates the Zustand syncStore and triggers a sync when connectivity is restored.
 */
export function useNetworkListener() {
  const setOnlineStatus = useSyncStore((state) => state.setOnlineStatus);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      // isInternetReachable may be null in some configurations, fallback to isConnected
      const isConnected = state.isConnected ?? false;
      const isReachable = state.isInternetReachable !== false;
      const online = isConnected && isReachable;

      setOnlineStatus(online);

      if (online && isAuthenticated) {
        console.log('[NetworkListener] Connection restored. Running pending syncs...');
        syncPending().catch((err) =>
          console.error('[NetworkListener] Background sync failed:', err)
        );
      }
    });

    return () => {
      unsubscribe();
    };
  }, [isAuthenticated, setOnlineStatus]);
}
