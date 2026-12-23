import type { WorkoutItem } from '@endurance/shared';
import { prisma } from '../../database/prisma';
import { Prisma, type PrimarySport } from '../../generated/prisma/client';

export interface NewTemplate {
  coachId: string;
  title: string;
  sport: PrimarySport;
  durationMinutes: number | null;
  structure: WorkoutItem[] | null;
  coachMessage: string | null;
}

export type TemplateUpdate = Omit<NewTemplate, 'coachId'>;

const toJson = (structure: WorkoutItem[] | null) =>
  structure === null ? Prisma.DbNull : (structure as unknown as Prisma.InputJsonValue);

export const templatesRepository = {
  listForCoach: (coachId: string) =>
    prisma.workoutTemplate.findMany({ where: { coachId }, orderBy: [{ title: 'asc' }] }),

  create: ({ structure, ...data }: NewTemplate) =>
    prisma.workoutTemplate.create({ data: { ...data, structure: toJson(structure) } }),

  updateOwned: async (id: string, coachId: string, { structure, ...data }: TemplateUpdate) => {
    const { count } = await prisma.workoutTemplate.updateMany({
      where: { id, coachId },
      data: { ...data, structure: toJson(structure) },
    });
    return count === 0 ? null : prisma.workoutTemplate.findUnique({ where: { id } });
  },

  deleteOwned: (id: string, coachId: string) =>
    prisma.workoutTemplate.deleteMany({ where: { id, coachId } }),
};
