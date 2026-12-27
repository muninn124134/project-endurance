import type { CompleteWorkoutInput, CreateWorkoutInput, Workout } from '@endurance/shared';
import { apiRequest, post } from './api';

export const workoutsApi = {
  list: (from: string, to: string, athleteId?: string) =>
    apiRequest<{ workouts: Workout[] }>(
      `/workouts?from=${from}&to=${to}${athleteId ? `&athleteId=${athleteId}` : ''}`,
    ).then((d) => d.workouts),

  create: (input: CreateWorkoutInput) =>
    post<{ workout: Workout }>('/workouts', input).then((d) => d.workout),

  update: (id: string, input: CreateWorkoutInput) =>
    apiRequest<{ workout: Workout }>(`/workouts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }).then((d) => d.workout),

  remove: (id: string) => apiRequest<void>(`/workouts/${id}`, { method: 'DELETE' }),

  complete: (id: string, input: CompleteWorkoutInput) =>
    post<{ workout: Workout }>(`/workouts/${id}/completion`, input).then((d) => d.workout),
};
