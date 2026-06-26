import {
  getPendingOperations,
  getPendingMediaUploads,
  deleteOperation,
  deleteMediaUpload,
  updateOperationStatus,
  saveTasksLocal,
} from '../database/helpers';
import { taskService, SyncOperationPayload } from '../services/tasks';
import { useSyncStore } from '../store/syncStore';

export async function syncPending(): Promise<void> {
  const { isOnline, isSyncing, setSyncingStatus, updateQueueCounts, setLastSyncedAt, addSyncError } =
    useSyncStore.getState();

  if (!isOnline || isSyncing) return;

  setSyncingStatus(true);
  console.log('[SyncEngine] Starting sync...');

  try {
    let pendingOps = await getPendingOperations();
    let pendingMedia = await getPendingMediaUploads();
    updateQueueCounts(pendingOps.length, pendingMedia.length);

    // 1. Media uploads first (photos must exist before server verifies resolve)
    for (const media of pendingMedia) {
      try {
        await taskService.uploadEvidence({
          taskId: media.task_id,
          localFilePath: media.local_file_path,
          tag: media.tag,
          latitude: media.latitude ?? undefined,
          longitude: media.longitude ?? undefined,
        });
        await deleteMediaUpload(media.id);
      } catch (err: any) {
        await updateOperationStatus(media.id, 'FAILED', err.message);
        addSyncError(`Photo upload failed (task ${media.task_id}): ${err.message}`);
      }
    }

    // 2. Replay queued operations
    pendingOps = await getPendingOperations();
    if (pendingOps.length > 0) {
      const apiPayload: SyncOperationPayload[] = pendingOps.map((op) => ({
        id: op.id,
        taskId: op.task_id,
        operationType: op.operation_type,
        payload: JSON.parse(op.payload),
        idempotencyKey: op.idempotency_key,
        createdAt: op.created_at,
      }));

      const result = await taskService.syncOperations(apiPayload);

      for (const id of result.processedIds) {
        await deleteOperation(id);
      }

      for (const conflict of result.conflicts || []) {
        addSyncError(`Conflict on task ${conflict.taskId}: ${conflict.reason}`);
        if (conflict.action === 'FORCE_PULL') {
          try {
            const fresh = await taskService.getTaskDetails(conflict.taskId);
            await saveTasksLocal([fresh]);
            const stale = pendingOps.filter((o) => o.task_id === conflict.taskId);
            for (const op of stale) await deleteOperation(op.id);
          } catch (e) {
            console.error('[SyncEngine] FORCE_PULL failed for', conflict.taskId);
          }
        }
      }
    }

    const finalOps = await getPendingOperations();
    const finalMedia = await getPendingMediaUploads();
    updateQueueCounts(finalOps.length, finalMedia.length);
    setLastSyncedAt(new Date().toISOString());
    console.log('[SyncEngine] Sync complete.');
  } catch (err: any) {
    addSyncError(`Sync failed: ${err.message}`);
    console.error('[SyncEngine] Error:', err);
  } finally {
    setSyncingStatus(false);
  }
}
