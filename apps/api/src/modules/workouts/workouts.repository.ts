import type { WorkoutItem } from '@endurance/shared';
import { prisma } from '../../database/prisma';
import { Prisma, type PrimarySport, type WorkoutStatus } from '../../generated/prisma/client';

export interface NewWorkout {
  userId: string;
  date: Date;
  sport: PrimarySport;
  title: string;
  durationMinutes: number | null;
  status: WorkoutStatus;
  structure: WorkoutItem[] | null;
  coachMessage: string | null;
}

/** Fields a user may change on an existing workout (owner never changes). */
export type WorkoutUpdate = Omit<NewWorkout, 'userId'>;

const toJson = (structure: WorkoutItem[] | null) =>
  structure === null ? Prisma.DbNull : (structure as unknown as Prisma.InputJsonValue);

export const workoutsRepository = {
  listForUserInRange: (userId: string, from: Date, to: Date) =>
    prisma.workout.findMany({
      where: { userId, date: { gte: from, lte: to } },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    }),

  create: ({ structure, ...data }: NewWorkout) =>
    prisma.workout.create({ data: { ...data, structure: toJson(structure) } }),

  /**
   * Owner-scoped update: the userId is in the WHERE, so a user can only ever update their own
   * row. Returns null when the id is missing or owned by someone else.
   */
  updateOwned: async (id: string, userId: string, { structure, ...data }: WorkoutUpdate) => {
    const { count } = await prisma.workout.updateMany({
      where: { id, userId },
      data: { ...data, structure: toJson(structure) },
    });
    return count === 0 ? null : prisma.workout.findUnique({ where: { id } });
  },

  /** Owner-scoped completion: marks DONE and stores the athlete's feedback. */
  completeOwned: async (
    id: string,
    userId: string,
    data: { completedDate: Date; rpe: number; athleteNote: string | null },
  ) => {
    const { count } = await prisma.workout.updateMany({
      where: { id, userId },
      data: { status: 'DONE', ...data },
    });
    return count === 0 ? null : prisma.workout.findUnique({ where: { id } });
  },

  /** Owner-scoped delete; { count: 0 } means missing or someone else's. */
  deleteOwned: (id: string, userId: string) => prisma.workout.deleteMany({ where: { id, userId } }),
};
