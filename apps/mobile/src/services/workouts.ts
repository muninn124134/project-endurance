import type { CompleteWorkoutInput, Workout } from '@endurance/shared';
import { apiRequest, post } from './api';

export const workoutsApi = {
  list: (from: string, to: string) =>
    apiRequest<{ workouts: Workout[] }>(`/workouts?from=${from}&to=${to}`).then((d) => d.workouts),

  complete: (id: string, input: CompleteWorkoutInput) =>
    post<{ workout: Workout }>(`/workouts/${id}/completion`, input).then((d) => d.workout),
};
