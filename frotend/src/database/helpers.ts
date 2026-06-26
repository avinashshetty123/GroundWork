import { Platform } from 'react-native';
import { getDatabase } from './sqlite';
import { TaskDto, SyncOperationPayload } from '../services/tasks';
import { TaskStatus } from '../sync/stateMachine';

const isNative = Platform.OS !== 'web';

export interface LocalTask {
  id: string;
  issue_id: string;
  title: string;
  description: string | null;
  category: string;
  status: TaskStatus;
  latitude: number;
  longitude: number;
  checklist: string | null;
  version: number;
  assigned_at: string | null;
  updated_at: string | null;
}

export interface LocalTaskEvent {
  id: string;
  task_id: string;
  actor_id: string;
  event_type: string;
  previous_status: TaskStatus | null;
  current_status: TaskStatus;
  notes: string | null;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
}

export interface PendingOperation {
  id: string;
  task_id: string;
  operation_type: string;
  payload: string;
  status: 'PENDING' | 'PROCESSING' | 'FAILED';
  retry_count: number;
  error_message: string | null;
  idempotency_key: string;
  created_at: string;
}

export interface PendingMediaUpload {
  id: string;
  task_id: string;
  local_file_path: string;
  tag: 'BEFORE' | 'AFTER' | 'SUPPORTING';
  latitude: number | null;
  longitude: number | null;
  status: 'PENDING' | 'UPLOADING' | 'FAILED';
  retry_count: number;
  error_message: string | null;
  created_at: string;
}

export async function saveTasksLocal(tasks: TaskDto[]): Promise<void> {
  if (!isNative) return;
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    for (const task of tasks) {
      await db.runAsync(
        `INSERT OR REPLACE INTO local_tasks (
          id, issue_id, title, description, category, status, latitude, longitude, checklist, version, assigned_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          task.id, task.issueId, task.title, task.description, task.category,
          task.status, task.latitude, task.longitude, task.checklist,
          task.version, task.assignedAt, task.updatedAt,
        ]
      );
    }
  });
}

export async function getLocalTasks(): Promise<LocalTask[]> {
  if (!isNative) return [];
  const db = await getDatabase();
  return db.getAllAsync<LocalTask>('SELECT * FROM local_tasks ORDER BY updated_at DESC');
}

export async function getLocalTaskById(id: string): Promise<LocalTask | null> {
  if (!isNative) return null;
  const db = await getDatabase();
  return db.getFirstAsync<LocalTask>('SELECT * FROM local_tasks WHERE id = ?', [id]);
}

export async function queueOperation(params: {
  taskId: string;
  operationType: string;
  payload: any;
}): Promise<void> {
  if (!isNative) return;
  const db = await getDatabase();
  const id = Math.random().toString(36).substring(7);
  const idempotencyKey = `${params.taskId}_${params.operationType}_${Date.now()}`;
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO pending_operations (
        id, task_id, operation_type, payload, status, retry_count, error_message, idempotency_key, created_at
      ) VALUES (?, ?, ?, ?, 'PENDING', 0, NULL, ?, ?)`,
      [id, params.taskId, params.operationType, JSON.stringify(params.payload), idempotencyKey, now]
    );
    if (params.operationType === 'UPDATE_STATUS' && params.payload?.status) {
      await db.runAsync(
        'UPDATE local_tasks SET status = ?, updated_at = ? WHERE id = ?',
        [params.payload.status, now, params.taskId]
      );
    }
  });
}

export async function queueMediaUpload(params: {
  taskId: string;
  localFilePath: string;
  tag: 'BEFORE' | 'AFTER' | 'SUPPORTING';
  latitude?: number;
  longitude?: number;
}): Promise<void> {
  if (!isNative) return;
  const db = await getDatabase();
  const id = Math.random().toString(36).substring(7);
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO pending_media_uploads (
      id, task_id, local_file_path, tag, latitude, longitude, status, retry_count, error_message, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING', 0, NULL, ?)`,
    [id, params.taskId, params.localFilePath, params.tag, params.latitude ?? null, params.longitude ?? null, now]
  );
}

export async function getPendingOperations(): Promise<PendingOperation[]> {
  if (!isNative) return [];
  const db = await getDatabase();
  return db.getAllAsync<PendingOperation>(
    "SELECT * FROM pending_operations WHERE status != 'COMPLETED' ORDER BY created_at ASC"
  );
}

export async function getPendingMediaUploads(): Promise<PendingMediaUpload[]> {
  if (!isNative) return [];
  const db = await getDatabase();
  return db.getAllAsync<PendingMediaUpload>(
    "SELECT * FROM pending_media_uploads WHERE status != 'COMPLETED' ORDER BY created_at ASC"
  );
}

export async function updateOperationStatus(
  id: string,
  status: 'PENDING' | 'PROCESSING' | 'FAILED',
  errorMsg?: string
): Promise<void> {
  if (!isNative) return;
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE pending_operations SET status = ?, retry_count = retry_count + 1, error_message = ? WHERE id = ?',
    [status, errorMsg ?? null, id]
  );
}

export async function deleteOperation(id: string): Promise<void> {
  if (!isNative) return;
  const db = await getDatabase();
  await db.runAsync('DELETE FROM pending_operations WHERE id = ?', [id]);
}

export async function deleteMediaUpload(id: string): Promise<void> {
  if (!isNative) return;
  const db = await getDatabase();
  await db.runAsync('DELETE FROM pending_media_uploads WHERE id = ?', [id]);
}
