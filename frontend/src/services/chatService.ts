import { apiRequest } from '../lib/api';

export type ChatSessionSummary = {
  id: number;
  title: string;
  createdAt: string;
  isPinned: boolean;
};

export type SessionMessage = {
  id: number;
  coachId: string;
  role: 'user' | 'bot';
  content: string;
  timestamp: string;
};

export const chatService = {
  getSessions: (coachId: string, token: string): Promise<ChatSessionSummary[]> =>
    apiRequest<ChatSessionSummary[]>(`/api/coach/${coachId}/sessions`, {}, token),

  createSession: (coachId: string, token: string): Promise<ChatSessionSummary> =>
    apiRequest<ChatSessionSummary>('/api/chat/sessions', {
      method: 'POST',
      body: JSON.stringify({ coachId }),
    }, token),

  getSessionMessages: (sessionId: number, coachId: string, token: string): Promise<SessionMessage[]> =>
    apiRequest<SessionMessage[]>(
      `/api/chat/sessions/${sessionId}/messages?coachId=${coachId}`,
      {},
      token
    ),

  renameSession: (sessionId: number, title: string, coachId: string, token: string): Promise<ChatSessionSummary> =>
    apiRequest<ChatSessionSummary>(`/api/chat/sessions/${sessionId}`, {
      method: 'PATCH',
      body: JSON.stringify({ coachId, title }),
    }, token),

  sendDocumentMessage: async (
    coachId: string,
    question: string,
    document: File,
    sessionId: number | null,
    token: string,
    signal?: AbortSignal,
  ): Promise<{ reply: string }> => {
    const formData = new FormData();
    formData.append('coachId', coachId);
    formData.append('question', question);
    formData.append('document', document);
    if (sessionId != null) formData.append('sessionId', String(sessionId));
    
    return apiRequest<{ reply: string }>('/api/chat/document', {
      method: 'POST',
      body: formData,
      signal,
    }, token);
  },

  pinSession: (sessionId: number, coachId: string, token: string): Promise<ChatSessionSummary> =>
    apiRequest<ChatSessionSummary>(`/api/chat/sessions/${sessionId}/pin`, {
      method: 'PATCH',
      body: JSON.stringify({ coachId }),
    }, token),

  deleteSession: (sessionId: number, coachId: string, token: string): Promise<void> =>
    apiRequest<void>(`/api/chat/sessions/${sessionId}?coachId=${encodeURIComponent(coachId)}`, {
      method: 'DELETE',
    }, token),

  sendMessage: (
    coachId: string,
    question: string,
    sessionId: number | null,
    token: string,
    signal?: AbortSignal,
  ): Promise<{ reply: string }> =>
    apiRequest<{ reply: string }>('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ coachId, question, sessionId }),
      signal,
    }, token),

  sendGuestMessage: (
    message: string,
    history: Array<{ role: string; content: string }>,
    ageGroup: string,
    guestSessionId: string,
    signal?: AbortSignal,
  ): Promise<{ reply: string }> =>
    apiRequest<{ reply: string }>('/api/chat/guest', {
      method: 'POST',
      body: JSON.stringify({ message, history, ageGroup, guestSessionId }),
      signal,
    }),

  sendGuestImageMessage: async (
    message: string,
    image: File,
    history: Array<{ role: string; content: string }>,
    ageGroup: string,
    guestSessionId: string,
    signal?: AbortSignal,
  ): Promise<{ reply: string }> => {
    const formData = new FormData();
    formData.append('message', message);
    formData.append('image', image);
    formData.append('history', JSON.stringify(history));
    formData.append('ageGroup', ageGroup);
    formData.append('guestSessionId', guestSessionId);
    
    return apiRequest<{ reply: string }>('/api/chat/guest/image', {
      method: 'POST',
      body: formData,
      signal,
    });
  },

  sendGuestDocumentMessage: async (
    message: string,
    document: File,
    history: Array<{ role: string; content: string }>,
    ageGroup: string,
    guestSessionId: string,
    signal?: AbortSignal,
  ): Promise<{ reply: string }> => {
    const formData = new FormData();
    formData.append('message', message);
    formData.append('document', document);
    formData.append('history', JSON.stringify(history));
    formData.append('ageGroup', ageGroup);
    formData.append('guestSessionId', guestSessionId);
    
    return apiRequest<{ reply: string }>('/api/chat/guest/document', {
      method: 'POST',
      body: formData,
      signal,
    });
  },

  transcribeAudio: async (audioBlob: Blob): Promise<{ text: string }> => {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'recording.webm');
    
    return apiRequest<{ text: string }>('/api/speech-to-text', {
      method: 'POST',
      body: formData,
    });
  },

  sendImageMessage: async (
    coachId: string,
    question: string,
    image: File,
    sessionId: number | null,
    token: string,
    signal?: AbortSignal,
  ): Promise<{ reply: string }> => {
    const formData = new FormData();
    formData.append('coachId', coachId);
    formData.append('question', question);
    formData.append('image', image);
    if (sessionId != null) formData.append('sessionId', String(sessionId));

    return apiRequest<{ reply: string }>('/api/chat/image', {
      method: 'POST',
      body: formData,
      signal,
    }, token);
  },
};
