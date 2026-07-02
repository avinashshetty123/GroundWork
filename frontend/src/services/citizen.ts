import { api } from "./api";

export type IssueCategory = {
  id: string;
  name: string;
  description?: string | null;
  icon?: string | null;
};

export type SubmitIssuePayload = {
  title: string;
  description?: string;
  categoryId: string;
  latitude: number;
  longitude: number;
  severity: number;
  reportedBy?: string;
};

export type CitizenIssueStatus = {
  id: string;
  title: string;
  zone?: string | null;
  address?: string | null;
  createdAt: string;
  category: { name: string };
  tasks: Array<{
    id: string;
    status: string;
    assignedAt?: string | null;
    resolvedAt?: string | null;
    verifiedAt?: string | null;
  }>;
};

export const citizenService = {
  getCategories: async (): Promise<IssueCategory[]> => {
    const res = await api.get("/citizen/categories");
    return res.data ?? [];
  },

  submitIssue: async (payload: SubmitIssuePayload): Promise<{ id: string }> => {
    const res = await api.post("/citizen", payload);
    return res.data;
  },

  uploadPhoto: async (issueId: string, uri: string, mimeType: string): Promise<void> => {
    const form = new FormData();
    const filename = uri.split("/").pop() ?? "photo.jpg";
    form.append("file", { uri, name: filename, type: mimeType } as any);
    form.append("issueId", issueId);
    await api.post("/citizen/photos", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  trackByContact: async (contact: string): Promise<CitizenIssueStatus[]> => {
    const res = await api.get("/citizen/status", {
      params: contact.includes("@") ? { email: contact } : { phone: contact },
    });
    return res.data ?? [];
  },

  trackById: async (id: string): Promise<CitizenIssueStatus> => {
    const res = await api.get(`/citizen/track/${id}`);
    return res.data;
  },
};
