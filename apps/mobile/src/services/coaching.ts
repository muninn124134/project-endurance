import type { LinkedPerson, WorkoutTemplate, WorkoutTemplateInput } from '@endurance/shared';
import { apiRequest, post } from './api';

const del = (path: string) => apiRequest<void>(path, { method: 'DELETE' });

export const coachingApi = {
  listCoaches: () =>
    apiRequest<{ coaches: LinkedPerson[] }>('/coaching/coaches').then((d) => d.coaches),
  linkCoach: (code: string) => post<{ coach: LinkedPerson }>('/coaching/coaches', { code }),
  unlinkCoach: (coachId: string) => del(`/coaching/coaches/${coachId}`),
  listAthletes: () =>
    apiRequest<{ athletes: LinkedPerson[] }>('/coaching/athletes').then((d) => d.athletes),
  removeAthlete: (athleteId: string) => del(`/coaching/athletes/${athleteId}`),
};

export const templatesApi = {
  list: () => apiRequest<{ templates: WorkoutTemplate[] }>('/templates').then((d) => d.templates),
  create: (input: WorkoutTemplateInput) => post<{ template: WorkoutTemplate }>('/templates', input),
  update: (id: string, input: WorkoutTemplateInput) =>
    apiRequest<{ template: WorkoutTemplate }>(`/templates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  remove: (id: string) => del(`/templates/${id}`),
};
