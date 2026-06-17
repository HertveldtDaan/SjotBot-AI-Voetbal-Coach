import { apiRequest } from '../lib/api';

export const coachService = {
  updateAgeGroup: (ageGroupPlayers: string, token: string): Promise<void> =>
    apiRequest<void>('/api/coach/agegroup', {
      method: 'PUT',
      body: JSON.stringify({ ageGroupPlayers }),
    }, token),

  updateProfile: (payload: { name: string; ageGroupPlayers: string }, token: string): Promise<any> =>
    apiRequest<any>('/api/coach/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }, token),

  deleteProfile: (token: string): Promise<void> =>
    apiRequest<void>('/api/coach/profile', {
      method: 'DELETE',
    }, token),
};
