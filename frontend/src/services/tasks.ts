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
  workerId: string | null;
  supervisorId: string | null;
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

  createTask: async (payload: {
    issueId?: string;
    issueTitle?: string;
    issueDescription?: string;
    issueCategoryId?: string;
    issueLatitude?: number;
    issueLongitude?: number;
    issueAddress?: string;
    issueZone?: string;
    issueSeverity?: number;
    title: string;
    description?: string;
    category: string;
    latitude: number;
    longitude: number;
    checklist?: string;
    priority?: number;
    dueAt?: string;
    workerId?: string;
  }): Promise<TaskDto> => {
    const response = await api.post<TaskDto>('/tasks', payload);
    return response.data;
  },

  assignTask: async (taskId: string, workerId: string): Promise<TaskDto> => {
    const response = await api.patch<TaskDto>(`/tasks/${taskId}/assign`, { workerId });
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

  syncOperations: async (operations: SyncOperationPayload[]): Promise<{
    success: boolean;
    processedIds: string[];
    conflicts: { taskId: string; reason: string; action: string }[];
  }> => {
    const response = await api.post('/tasks/sync', { operations });
    return response.data;
  },

  getWorkers: async (): Promise<{ id: string; name: string; email: string; phone?: string | null; zone?: string | null }[]> => {
    const response = await api.get('/users/workers');
    return response.data;
  },

  getIssueCategories: async (): Promise<{ id: string; name: string; description?: string | null }[]> => {
    const response = await api.get('/issues/categories');
    return response.data;
  },

  createIssue: async (payload: {
    title: string;
    description?: string;
    categoryId: string;
    latitude: number;
    longitude: number;
    address?: string;
    zone?: string;
    severity?: number;
  }): Promise<{ id: string }> => {
    const response = await api.post('/issues', payload);
    return response.data;
  },
};
