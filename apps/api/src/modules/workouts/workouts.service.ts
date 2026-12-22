import type { CreateWorkoutInput, Workout } from '@endurance/shared';
import { notFound } from '../../errors/app-error';
import { workoutsRepository, type NewWorkout } from './workouts.repository';

type WorkoutRow = Awaited<ReturnType<typeof workoutsRepository.create>>;

/** A calendar day string maps to UTC midnight so it round-trips through a DATE column unchanged. */
const parseDay = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);

const toWorkout = (row: WorkoutRow): Workout => ({
  id: row.id,
  date: toDay(row.date),
  sport: row.sport,
  title: row.title,
  durationMinutes: row.durationMinutes,
  status: row.status,
});

export const workoutsService = {
  /** Always scoped to the caller: only their own workouts are ever returned. */
  async list(userId: string, from: string, to: string): Promise<Workout[]> {
    const rows = await workoutsRepository.listForUserInRange(userId, parseDay(from), parseDay(to));
    return rows.map(toWorkout);
  },

  /** The owner is forced to the caller; a client-supplied user id is impossible by construction. */
  async create(userId: string, input: CreateWorkoutInput): Promise<Workout> {
    const data: NewWorkout = {
      userId,
      date: parseDay(input.date),
      sport: input.sport,
      title: input.title,
      durationMinutes: input.durationMinutes ?? null,
      status: input.status ?? 'PLANNED',
    };
    return toWorkout(await workoutsRepository.create(data));
  },

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await workoutsRepository.deleteOwned(id, userId);
    // Same 404 whether the workout is missing or someone else's: existence is never leaked.
    if (count === 0) throw notFound('WORKOUT_NOT_FOUND', 'Workout not found');
  },
};
