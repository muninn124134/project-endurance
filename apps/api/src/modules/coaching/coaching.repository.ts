import { prisma } from '../../database/prisma';

const personSelect = { id: true, name: true, email: true } as const;

export const coachingRepository = {
  createLink: (coachId: string, athleteId: string) =>
    prisma.coachAthlete.create({ data: { coachId, athleteId } }),

  findLink: (coachId: string, athleteId: string) =>
    prisma.coachAthlete.findUnique({ where: { coachId_athleteId: { coachId, athleteId } } }),

  deleteLink: (coachId: string, athleteId: string) =>
    prisma.coachAthlete.deleteMany({ where: { coachId, athleteId } }),

  listCoaches: (athleteId: string) =>
    prisma.coachAthlete.findMany({
      where: { athleteId },
      select: { coach: { select: personSelect } },
      orderBy: { createdAt: 'asc' },
    }),

  listAthletes: (coachId: string) =>
    prisma.coachAthlete.findMany({
      where: { coachId },
      select: { athlete: { select: personSelect } },
      orderBy: { createdAt: 'asc' },
    }),

  /** True when coachId currently coaches athleteId. The core authorization check for phase 2. */
  isCoachOf: async (coachId: string, athleteId: string): Promise<boolean> =>
    (await prisma.coachAthlete.findUnique({
      where: { coachId_athleteId: { coachId, athleteId } },
    })) !== null,
};
