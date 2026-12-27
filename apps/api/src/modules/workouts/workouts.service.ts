import {
  totalWorkoutMinutes,
  type CompleteWorkoutInput,
  type CreateWorkoutInput,
  type UpdateWorkoutInput,
  type Workout,
  type WorkoutItem,
} from '@endurance/shared';
import { badRequest, forbidden, notFound } from '../../errors/app-error';
import { coachingRepository } from '../coaching/coaching.repository';
import { workoutsRepository, type WorkoutUpdate } from './workouts.repository';

type WorkoutRow = NonNullable<Awaited<ReturnType<typeof workoutsRepository.findById>>>;

type AccessRole = 'SELF' | 'COACH';

/** Who the caller is to the athlete whose workout this is. null = no access at all. */
async function accessRole(actorId: string, athleteId: string): Promise<AccessRole | null> {
  if (actorId === athleteId) return 'SELF';
  if (await coachingRepository.isCoachOf(actorId, athleteId)) return 'COACH';
  return null;
}

const parseDay = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);

const toWorkout = (row: WorkoutRow): Workout => ({
  id: row.id,
  date: toDay(row.date),
  sport: row.sport,
  title: row.title,
  durationMinutes: row.durationMinutes,
  status: row.status,
  createdByCoach: row.createdById !== null && row.createdById !== row.userId,
  structure: (row.structure as WorkoutItem[] | null) ?? null,
  coachMessage: row.coachMessage,
  completedDate: row.completedDate ? toDay(row.completedDate) : null,
  rpe: row.rpe,
  athleteNote: row.athleteNote,
});

const resolveDuration = (input: CreateWorkoutInput): number | null =>
  input.structure ? totalWorkoutMinutes(input.structure) || null : (input.durationMinutes ?? null);

export const workoutsService = {
  /** Lists an athlete's workouts. The caller must be the athlete or one of their coaches. */
  async list(actorId: string, athleteId: string, from: string, to: string): Promise<Workout[]> {
    if (!(await accessRole(actorId, athleteId))) {
      throw forbidden('NOT_ALLOWED', 'You cannot view these workouts');
    }
    const rows = await workoutsRepository.listForAthleteInRange(
      athleteId,
      parseDay(from),
      parseDay(to),
    );
    return rows.map(toWorkout);
  },

  /** Creates a workout for an athlete (self by default). A coach may target a linked athlete. */
  async create(actorId: string, input: CreateWorkoutInput): Promise<Workout> {
    const athleteId = input.athleteId ?? actorId;
    const role = await accessRole(actorId, athleteId);
    if (!role) throw forbidden('NOT_ALLOWED', 'You cannot add workouts for this athlete');
    return toWorkout(
      await workoutsRepository.create({
        userId: athleteId,
        createdById: actorId,
        date: parseDay(input.date),
        sport: input.sport,
        title: input.title,
        durationMinutes: resolveDuration(input),
        status: input.status ?? 'PLANNED',
        structure: input.structure ?? null,
        // Only a coach can leave the coach message.
        coachMessage: role === 'COACH' ? input.coachMessage || null : null,
      }),
    );
  },

  async update(actorId: string, id: string, input: UpdateWorkoutInput): Promise<Workout> {
    const existing = await workoutsRepository.findById(id);
    if (!existing) throw notFound('WORKOUT_NOT_FOUND', 'Workout not found');
    const role = await accessRole(actorId, existing.userId);
    if (!role) throw notFound('WORKOUT_NOT_FOUND', 'Workout not found');

    const data: WorkoutUpdate = {
      date: parseDay(input.date),
      sport: input.sport,
      title: input.title,
      durationMinutes: resolveDuration(input),
      status: existing.status, // completion status is changed only through the completion flow
      structure: input.structure ?? null,
      // A coach may change the coach message; an athlete's edit leaves it untouched.
      coachMessage: role === 'COACH' ? input.coachMessage || null : undefined,
    };
    return toWorkout(await workoutsRepository.update(id, data));
  },

  /** Only the athlete marks their own workout done. */
  async complete(actorId: string, id: string, input: CompleteWorkoutInput): Promise<Workout> {
    const existing = await workoutsRepository.findById(id);
    if (!existing) throw notFound('WORKOUT_NOT_FOUND', 'Workout not found');
    const role = await accessRole(actorId, existing.userId);
    if (!role) throw notFound('WORKOUT_NOT_FOUND', 'Workout not found');
    if (role !== 'SELF')
      throw forbidden('ONLY_ATHLETE_COMPLETES', 'Only the athlete can complete a workout');

    const completedDate = parseDay(input.completedDate);
    // The apps only offer today or earlier, but that is their choice, not a rule: enforce it
    // here. One day of slack covers athletes whose local day is ahead of the server's (UTC).
    if (completedDate.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
      throw badRequest('COMPLETION_IN_FUTURE', 'A workout cannot be completed in the future');
    }

    const row = await workoutsRepository.complete(id, {
      completedDate,
      rpe: input.rpe,
      athleteNote: input.athleteNote || null,
    });
    return toWorkout(row);
  },

  async remove(actorId: string, id: string): Promise<void> {
    const existing = await workoutsRepository.findById(id);
    if (!existing) throw notFound('WORKOUT_NOT_FOUND', 'Workout not found');
    if (!(await accessRole(actorId, existing.userId))) {
      throw notFound('WORKOUT_NOT_FOUND', 'Workout not found');
    }
    await workoutsRepository.remove(id);
  },
};
