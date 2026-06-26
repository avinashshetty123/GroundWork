import { api } from './api';

export interface TaskDto {
  id: string;
  issueId: string;
  title: string;
  description: string | null;
  category: string;
  status: string;
  latitude: number;
  longitude: number;
  checklist: string | null;
  version: number;
  assignedAt: string | null;
  updatedAt: string | null;
  dueAt: string | null;
}

export interface SyncOperationPayload {
  id: string;
  taskId: string;
  operationType: string;
  payload: any;
  idempotencyKey: string;
  createdAt: string;
}

export const taskService = {
  getTasks: async (): Promise<TaskDto[]> => {
    const response = await api.get<TaskDto[]>('/tasks');
    return response.data;
  },

  getTaskDetails: async (id: string): Promise<TaskDto> => {
    const response = await api.get<TaskDto>(`/tasks/${id}`);
    return response.data;
  },

  /**
   * Upload evidence file directly to backend via multipart/form-data.
   */
  uploadEvidence: async (params: {
    taskId: string;
    localFilePath: string;
    tag: 'BEFORE' | 'AFTER' | 'SUPPORTING';
    latitude?: number;
    longitude?: number;
  }): Promise<{ id: string; fileUrl: string; tag: string }> => {
    const formData = new FormData();

    // React Native FormData accepts URI directly
    formData.append('file', {
      uri: params.localFilePath,
      name: `evidence_${params.tag}_${Date.now()}.jpg`,
      type: 'image/jpeg',
    } as any);
    formData.append('tag', params.tag);
    if (params.latitude != null) formData.append('latitude', String(params.latitude));
    if (params.longitude != null) formData.append('longitude', String(params.longitude));

    const response = await api.post(`/evidence/upload/${params.taskId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  syncOperations: async (
    operations: SyncOperationPayload[]
  ): Promise<{
    success: boolean;
    processedIds: string[];
    conflicts: Array<{ taskId: string; reason: string; action: string }>;
  }> => {
    const response = await api.post('/tasks/sync', { operations });
    return response.data;
  },
};
