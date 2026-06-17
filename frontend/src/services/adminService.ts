import { apiRequest, apiBaseUrl } from '../lib/api';

export type UploadedDoc = {
  id: number;
  name: string;
  icon: string;
};

export type ModerationAlert = {
  id: string;
  coachEmail: string;
  timestamp: string;
  targetAgeGroup: string | null;
  userQuestion: string;
  botReflectionReply: string;
  flagReason: string | null;
  adminValidated?: boolean | null;
};

export const adminService = {
  getDocuments: async (token: string): Promise<string[]> => {
    return apiRequest<string[]>('/api/admin/documents', {
      method: 'GET',
    }, token);
  },

  deleteDocument: async (documentName: string, token: string): Promise<{ message: string }> => {
    return apiRequest<{ message: string }>(`/api/admin/documents/${encodeURIComponent(documentName)}`, {
      method: 'DELETE',
    }, token);
  },

  uploadDocument: async (file: File, token: string): Promise<{ message: string; filename: string }> => {
    const formData = new FormData();
    formData.append('file', file);

    return apiRequest<{ message: string; filename: string }>('/api/admin/upload-document', {
      method: 'POST',
      body: formData,
    }, token);
  },

  getAlerts: async (showResolved: boolean, token: string): Promise<ModerationAlert[]> => {
    return apiRequest<ModerationAlert[]>(`/api/admin/alerts?resolved=${showResolved}`, {
      method: 'GET',
    }, token);
  },

  resolveAlert: async (alertId: string, isValid: boolean, token: string): Promise<{ message: string }> => {
    return apiRequest<{ message: string }>(`/api/admin/alerts/${alertId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ isValid }),
    }, token);
  },

  exportLogs: async (token: string): Promise<void> => {
    // Specialized fetch because we need to handle a blob for download
    const resp = await fetch(`${apiBaseUrl}/api/admin/export-logs`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    
    if (!resp.ok) {
      throw new Error('Export mislukt');
    }
    
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'chat_logs.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
};
