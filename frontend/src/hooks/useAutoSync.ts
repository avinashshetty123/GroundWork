import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useSyncStore } from '../store/syncStore';
import { useAuthStore } from '../store/authStore';
import { syncPending } from '../sync/syncEngine';

/**
 * Auto-sync engine:
 * - When network comes back online
 * - When app returns to foreground
 * - Only runs when authenticated + not already syncing
 * - Debounced to prevent sync loops
 */
export function useAutoSync() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isOnline = useSyncStore((s) => s.isOnline);
  const isSyncing = useSyncStore((s) => s.isSyncing);
  const pendingOpsCount = useSyncStore((s) => s.pendingOpsCount);
  const pendingMediaCount = useSyncStore((s) => s.pendingMediaCount);

  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const prevPendingRef = useRef<{ ops: number; media: number }>({ ops: 0, media: 0 });

  const scheduleSync = () => {
    if (!isAuthenticated) return;
    if (!isOnline) return;
    if (isSyncing) return;

    // Nothing to do
    if (pendingOpsCount === 0 && pendingMediaCount === 0) return;

    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    debounceTimer.current = setTimeout(() => {
      debounceTimer.current = null;
      void syncPending();
    }, 600);
  };

  // Trigger sync when we become online
  useEffect(() => {
    scheduleSync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  // Trigger sync when new items are queued (pending increases) while online
  useEffect(() => {
    const prev = prevPendingRef.current;
    const pendingIncreased =
      pendingOpsCount > prev.ops || pendingMediaCount > prev.media;

    prevPendingRef.current = { ops: pendingOpsCount, media: pendingMediaCount };

    if (pendingIncreased) {
      scheduleSync();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingOpsCount, pendingMediaCount, isOnline, isAuthenticated, isSyncing]);

  // Trigger sync when returning to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        scheduleSync();
      }
    });

    return () => {
      sub.remove();
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isOnline, isSyncing, pendingOpsCount, pendingMediaCount]);
}

