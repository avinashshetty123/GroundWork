import { create } from 'zustand';

interface SyncState {
  isOnline: boolean;
  isSyncing: boolean;
  pendingOpsCount: number;
  pendingMediaCount: number;
  lastSyncedAt: string | null;
  syncErrors: string[];
  setOnlineStatus: (status: boolean) => void;
  setSyncingStatus: (status: boolean) => void;
  updateQueueCounts: (opsCount: number, mediaCount: number) => void;
  setLastSyncedAt: (timestamp: string) => void;
  addSyncError: (error: string) => void;
  clearSyncErrors: () => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  isOnline: false,
  isSyncing: false,
  pendingOpsCount: 0,
  pendingMediaCount: 0,
  lastSyncedAt: null,
  syncErrors: [],

  setOnlineStatus: (status) => set({ isOnline: status }),
  setSyncingStatus: (status) => set({ isSyncing: status }),
  updateQueueCounts: (opsCount, mediaCount) =>
    set({ pendingOpsCount: opsCount, pendingMediaCount: mediaCount }),
  setLastSyncedAt: (timestamp) => set({ lastSyncedAt: timestamp }),
  addSyncError: (error) =>
    set((state) => ({
      syncErrors: [error, ...state.syncErrors].slice(0, 10), // Keep last 10 logs
    })),
  clearSyncErrors: () => set({ syncErrors: [] }),
}));
