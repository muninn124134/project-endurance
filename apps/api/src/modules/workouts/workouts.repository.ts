import { prisma } from '../../database/prisma';
import type { PrimarySport, WorkoutStatus } from '../../generated/prisma/client';

export interface NewWorkout {
  userId: string;
  date: Date;
  sport: PrimarySport;
  title: string;
  durationMinutes: number | null;
  status: WorkoutStatus;
}

export const workoutsRepository = {
  listForUserInRange: (userId: string, from: Date, to: Date) =>
    prisma.workout.findMany({
      where: { userId, date: { gte: from, lte: to } },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    }),

  create: (data: NewWorkout) => prisma.workout.create({ data }),

  /**
   * Scoped delete: the userId is part of the WHERE, so a user can only ever delete their own
   * row. Returns { count: 0 } when the id is missing or owned by someone else — no separate
   * lookup, and another user's workout is never touched.
   */
  deleteOwned: (id: string, userId: string) => prisma.workout.deleteMany({ where: { id, userId } }),
};
