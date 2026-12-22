import {
  totalWorkoutMinutes,
  type CreateWorkoutInput,
  type UpdateWorkoutInput,
  type Workout,
  type WorkoutItem,
} from '@endurance/shared';
import { notFound } from '../../errors/app-error';
import { workoutsRepository, type WorkoutUpdate } from './workouts.repository';

type WorkoutRow = NonNullable<Awaited<ReturnType<typeof workoutsRepository.updateOwned>>>;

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
  structure: (row.structure as WorkoutItem[] | null) ?? null,
  coachMessage: row.coachMessage,
});

/** When a workout has a structure, its total minutes are the source of truth for the card. */
const resolveDuration = (input: CreateWorkoutInput): number | null => {
  if (input.structure) return totalWorkoutMinutes(input.structure) || null;
  return input.durationMinutes ?? null;
};

const toFields = (input: CreateWorkoutInput): WorkoutUpdate => ({
  date: parseDay(input.date),
  sport: input.sport,
  title: input.title,
  durationMinutes: resolveDuration(input),
  status: input.status ?? 'PLANNED',
  structure: input.structure ?? null,
  coachMessage: input.coachMessage || null,
});

export const workoutsService = {
  async list(userId: string, from: string, to: string): Promise<Workout[]> {
    const rows = await workoutsRepository.listForUserInRange(userId, parseDay(from), parseDay(to));
    return rows.map(toWorkout);
  },

  /** The owner is forced to the caller; a client-supplied user id is impossible by construction. */
  async create(userId: string, input: CreateWorkoutInput): Promise<Workout> {
    return toWorkout(await workoutsRepository.create({ userId, ...toFields(input) }));
  },

  async update(userId: string, id: string, input: UpdateWorkoutInput): Promise<Workout> {
    const row = await workoutsRepository.updateOwned(id, userId, toFields(input));
    if (!row) throw notFound('WORKOUT_NOT_FOUND', 'Workout not found');
    return toWorkout(row);
  },

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await workoutsRepository.deleteOwned(id, userId);
    // Same 404 whether the workout is missing or someone else's: existence is never leaked.
    if (count === 0) throw notFound('WORKOUT_NOT_FOUND', 'Workout not found');
  },
};
