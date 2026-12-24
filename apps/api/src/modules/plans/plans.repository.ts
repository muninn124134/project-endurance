import type { PlanRequest } from '@endurance/shared';
import { prisma } from '../../database/prisma';
import type { Prisma } from '../../generated/prisma/client';
import type { DraftWorkout } from './plan-prompt';

const json = (value: unknown) => value as Prisma.InputJsonValue;

export interface NewDraft {
  userId: string;
  cycleId: string | null;
  blockIndex: number;
  totalBlocks: number;
  startDate: Date;
  endDate: Date;
  answers: PlanRequest;
}

export const plansRepository = {
  // ----- drafts (one per generation; also what the 24-hour limit counts) -----

  createDraft: ({ answers, ...draft }: NewDraft) =>
    prisma.planDraft.create({ data: { ...draft, answers: json(answers) } }),

  /**
   * The newest generation inside the limit window. A row stuck in GENERATING (the server
   * died mid-request) stops counting once it is older than `staleBefore`.
   */
  findCountedDraft: (userId: string, since: Date, staleBefore: Date, exceptId?: string) =>
    prisma.planDraft.findFirst({
      where: {
        userId,
        createdAt: { gt: since },
        ...(exceptId ? { id: { not: exceptId } } : {}),
        NOT: { status: 'GENERATING', createdAt: { lt: staleBefore } },
      },
      orderBy: { createdAt: 'desc' },
    }),

  markDraftReady: (id: string, workouts: DraftWorkout[]) =>
    prisma.planDraft.update({
      where: { id },
      data: { status: 'READY', workouts: json(workouts) },
    }),

  deleteDraft: (id: string) => prisma.planDraft.deleteMany({ where: { id } }),

  findReadyDraft: (userId: string, since: Date) =>
    prisma.planDraft.findFirst({
      where: { userId, status: 'READY', createdAt: { gt: since } },
      orderBy: { createdAt: 'desc' },
    }),

  findOwnDraft: (id: string, userId: string) =>
    prisma.planDraft.findFirst({ where: { id, userId } }),

  discardDraft: (id: string, userId: string) =>
    prisma.planDraft.updateMany({
      where: { id, userId, status: 'READY' },
      data: { status: 'DISCARDED' },
    }),

  // ----- cycles and blocks -----

  /** A cycle still running on `fromDate`: its race is that day or later. */
  findCycleEndingOnOrAfter: (userId: string, fromDate: Date) =>
    prisma.trainingCycle.findFirst({
      where: { userId, raceDate: { gte: fromDate } },
      orderBy: { raceDate: 'desc' },
      include: { blocks: { orderBy: { index: 'asc' } } },
    }),

  findOwnCycle: (id: string, userId: string) =>
    prisma.trainingCycle.findFirst({
      where: { id, userId },
      include: { blocks: { orderBy: { index: 'asc' } } },
    }),

  findOwnBlock: (id: string, userId: string) =>
    prisma.trainingBlock.findFirst({ where: { id, cycle: { userId } } }),

  /** Planned/completed counts and average RPE of each block's workouts. */
  async blockStats(blockIds: string[]) {
    const rows = await prisma.workout.groupBy({
      by: ['blockId', 'status'],
      where: { blockId: { in: blockIds } },
      _count: { _all: true },
      _avg: { rpe: true },
    });
    const stats = new Map<
      string,
      { planned: number; completed: number; averageRpe: number | null }
    >();
    for (const row of rows) {
      if (!row.blockId) continue;
      const entry = stats.get(row.blockId) ?? { planned: 0, completed: 0, averageRpe: null };
      entry.planned += row._count._all;
      if (row.status === 'DONE') {
        entry.completed += row._count._all;
        entry.averageRpe = row._avg.rpe;
      }
      stats.set(row.blockId, entry);
    }
    return stats;
  },

  /**
   * Adds a draft to the calendar: the cycle (for a new plan), its block and every workout,
   * all or nothing. Returns null when the draft was already used, or the plan it belongs to
   * changed in the meantime. Only inserts workouts: existing ones are never touched.
   */
  saveDraft: (input: {
    draftId: string;
    userId: string;
    cycleId: string | null;
    blockIndex: number;
    startDate: Date;
    endDate: Date;
    raceDate: Date;
    answers: PlanRequest;
    workouts: DraftWorkout[];
  }) =>
    prisma.$transaction(async (tx) => {
      // Claiming the draft first makes a double click or a replayed request a no-op.
      const claimed = await tx.planDraft.updateMany({
        where: { id: input.draftId, userId: input.userId, status: 'READY' },
        data: { status: 'SAVED' },
      });
      if (claimed.count !== 1) return null;

      let cycleId = input.cycleId;
      if (cycleId) {
        const cycle = await tx.trainingCycle.findFirst({
          where: { id: cycleId, userId: input.userId },
          include: { blocks: { orderBy: { index: 'desc' }, take: 1 } },
        });
        const last = cycle?.blocks[0];
        if (!last || last.index !== input.blockIndex - 1 || last.endDate >= input.startDate) {
          throw new PlanChangedError();
        }
        await tx.trainingCycle.update({
          where: { id: cycleId },
          data: { answers: json(input.answers) },
        });
      } else {
        const overlapping = await tx.trainingCycle.findFirst({
          where: { userId: input.userId, raceDate: { gte: input.startDate } },
        });
        if (overlapping) throw new PlanChangedError();
        const cycle = await tx.trainingCycle.create({
          data: {
            userId: input.userId,
            startDate: input.startDate,
            raceDate: input.raceDate,
            answers: json(input.answers),
          },
        });
        cycleId = cycle.id;
      }

      const block = await tx.trainingBlock.create({
        data: {
          cycleId,
          index: input.blockIndex,
          startDate: input.startDate,
          endDate: input.endDate,
        },
      });
      await tx.workout.createMany({
        data: input.workouts.map((workout) => ({
          userId: input.userId,
          createdById: input.userId,
          cycleId,
          blockId: block.id,
          date: new Date(`${workout.date}T00:00:00Z`),
          sport: workout.sport,
          title: workout.title,
          durationMinutes: workout.durationMinutes,
          ...(workout.structure ? { structure: json(workout.structure) } : {}),
        })),
      });
      await tx.planDraft.update({ where: { id: input.draftId }, data: { cycleId } });
      return cycleId;
    }),

  /** Removes the cycle and its workouts that are not completed; completed ones stay. */
  deleteCycle: (cycleId: string) =>
    prisma.$transaction([
      prisma.workout.deleteMany({ where: { cycleId, status: { not: 'DONE' } } }),
      prisma.trainingCycle.delete({ where: { id: cycleId } }),
    ]),

  /** Same for one block. A cycle left without blocks is removed with it. */
  deleteBlock: (blockId: string, cycleId: string) =>
    prisma.$transaction(async (tx) => {
      await tx.workout.deleteMany({ where: { blockId, status: { not: 'DONE' } } });
      await tx.trainingBlock.delete({ where: { id: blockId } });
      if ((await tx.trainingBlock.count({ where: { cycleId } })) === 0) {
        await tx.trainingCycle.delete({ where: { id: cycleId } });
      }
    }),
};

/** The plan a draft was generated for no longer matches (another block or cycle was saved). */
export class PlanChangedError extends Error {}
