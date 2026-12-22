import type { WorkoutItem } from '@endurance/shared';
import { prisma } from '../../database/prisma';
import { Prisma, type PrimarySport, type WorkoutStatus } from '../../generated/prisma/client';

export interface NewWorkout {
  userId: string;
  createdById: string;
  date: Date;
  sport: PrimarySport;
  title: string;
  durationMinutes: number | null;
  status: WorkoutStatus;
  structure: WorkoutItem[] | null;
  coachMessage: string | null;
}

export interface WorkoutUpdate {
  date: Date;
  sport: PrimarySport;
  title: string;
  durationMinutes: number | null;
  status: WorkoutStatus;
  structure: WorkoutItem[] | null;
  /** undefined leaves it unchanged — so an athlete's edit never wipes the coach's message. */
  coachMessage?: string | null;
}

const toJson = (structure: WorkoutItem[] | null) =>
  structure === null ? Prisma.DbNull : (structure as unknown as Prisma.InputJsonValue);

export const workoutsRepository = {
  findById: (id: string) => prisma.workout.findUnique({ where: { id } }),

  listForAthleteInRange: (athleteId: string, from: Date, to: Date) =>
    prisma.workout.findMany({
      where: { userId: athleteId, date: { gte: from, lte: to } },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    }),

  create: ({ structure, ...data }: NewWorkout) =>
    prisma.workout.create({ data: { ...data, structure: toJson(structure) } }),

  update: (id: string, { structure, coachMessage, ...data }: WorkoutUpdate) =>
    prisma.workout.update({
      where: { id },
      data: {
        ...data,
        structure: toJson(structure),
        ...(coachMessage !== undefined ? { coachMessage } : {}),
      },
    }),

  complete: (id: string, data: { completedDate: Date; rpe: number; athleteNote: string | null }) =>
    prisma.workout.update({ where: { id }, data: { status: 'DONE', ...data } }),

  remove: (id: string) => prisma.workout.delete({ where: { id } }),
};
