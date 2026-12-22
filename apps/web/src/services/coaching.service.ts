import type { LinkedPerson } from '@endurance/shared';
import { apiRequest } from './api-client';

export const coachingService = {
  listCoaches: () =>
    apiRequest<{ coaches: LinkedPerson[] }>('/coaching/coaches').then((d) => d.coaches),

  link: (code: string) =>
    apiRequest<{ coach: LinkedPerson }>('/coaching/coaches', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }).then((d) => d.coach),

  unlinkCoach: (coachId: string) =>
    apiRequest<void>(`/coaching/coaches/${coachId}`, { method: 'DELETE' }),

  listAthletes: () =>
    apiRequest<{ athletes: LinkedPerson[] }>('/coaching/athletes').then((d) => d.athletes),

  removeAthlete: (athleteId: string) =>
    apiRequest<void>(`/coaching/athletes/${athleteId}`, { method: 'DELETE' }),
};
