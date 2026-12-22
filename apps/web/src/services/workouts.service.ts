import type { CreateWorkoutInput, Workout } from '@endurance/shared';
import { apiRequest } from './api-client';

export const workoutsService = {
  list: (from: string, to: string) =>
    apiRequest<{ workouts: Workout[] }>(
      `/workouts?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    ).then((data) => data.workouts),

  create: (input: CreateWorkoutInput) =>
    apiRequest<{ workout: Workout }>('/workouts', {
      method: 'POST',
      body: JSON.stringify(input),
    }).then((data) => data.workout),

  remove: (id: string) => apiRequest<void>(`/workouts/${id}`, { method: 'DELETE' }),
};
