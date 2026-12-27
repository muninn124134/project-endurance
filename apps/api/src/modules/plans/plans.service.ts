import {
  PLAN_BLOCK_WEEKS,
  PLAN_MAX_WEEKS,
  planRequestSchema,
  type NextBlockRequest,
  type PlanCycleSummary,
  type PlanDraftSummary,
  type PlanRequest,
  type PlanState,
} from '@endurance/shared';
import { logger } from '../../config/logger';
import { AppError, badRequest, conflict, forbidden, notFound } from '../../errors/app-error';
import { usersRepository } from '../users/users.repository';
import { AiProviderError, type PlanAiProvider } from './ai/provider';
import {
  addDays,
  blockWeekCount,
  buildChunkPrompt,
  diffDays,
  parseChunk,
  parseDay,
  PLAN_SYSTEM_PROMPT,
  PlanOutputError,
  planResponseJsonSchema,
  toDay,
  todayUtc,
  type DraftWorkout,
  type PlanContext,
} from './plan-prompt';
import { PlanChangedError, plansRepository, type NewDraft } from './plans.repository';

const BLOCK_DAYS = PLAN_BLOCK_WEEKS * 7;
const LIMIT_MS = 24 * 60 * 60 * 1000;
/** A generation still "running" after this long is a crashed request, not a slow one. */
const STALE_GENERATION_MS = 15 * 60 * 1000;

type DraftRow = NonNullable<Awaited<ReturnType<typeof plansRepository.findOwnDraft>>>;
type CycleRow = NonNullable<Awaited<ReturnType<typeof plansRepository.findOwnCycle>>>;

const limitWindow = () => ({
  since: new Date(Date.now() - LIMIT_MS),
  staleBefore: new Date(Date.now() - STALE_GENERATION_MS),
});

const earlier = (a: Date, b: Date) => (a < b ? a : b);
const blocksFor = (from: Date, raceDate: Date) =>
  Math.ceil((diffDays(raceDate, from) + 1) / BLOCK_DAYS);

function toDraftSummary(draft: DraftRow): PlanDraftSummary {
  const workouts = (draft.workouts ?? []) as unknown as DraftWorkout[];
  const weeks = Math.max(1, Math.ceil((diffDays(draft.endDate, draft.startDate) + 1) / 7));
  const minutes = workouts.reduce((sum, workout) => sum + workout.durationMinutes, 0);
  return {
    id: draft.id,
    kind: draft.cycleId ? 'NEXT_BLOCK' : 'NEW',
    blockIndex: draft.blockIndex,
    totalBlocks: draft.totalBlocks,
    startDate: toDay(draft.startDate),
    endDate: toDay(draft.endDate),
    weeks,
    workouts: workouts.length,
    averageHoursPerWeek: Math.round((minutes / 60 / weeks) * 10) / 10,
    schedule: workouts,
    expiresAt: new Date(draft.createdAt.getTime() + LIMIT_MS).toISOString(),
  };
}

/** Where the block after `last` would start, or null when the plan already reaches the race. */
function nextBlockOf(cycle: CycleRow, today: Date) {
  const last = cycle.blocks.at(-1);
  if (!last) return null;
  const afterLast = addDays(last.endDate, 1);
  if (afterLast >= cycle.raceDate) return null;
  const availableFrom = addDays(last.endDate, -6);
  return {
    last,
    // A late athlete does not get workouts in the past.
    start: afterLast < today ? today : afterLast,
    availableFrom,
    available: today >= availableFrom,
  };
}

async function toCycleSummary(cycle: CycleRow, today: Date): Promise<PlanCycleSummary> {
  const stats = await plansRepository.blockStats(cycle.blocks.map((block) => block.id));
  const next = nextBlockOf(cycle, today);
  const lastIndex = cycle.blocks.at(-1)?.index ?? 0;
  return {
    ...planRequestSchema.parse(cycle.answers),
    id: cycle.id,
    startDate: toDay(cycle.startDate),
    blocks: cycle.blocks.map((block) => ({
      id: block.id,
      index: block.index,
      startDate: toDay(block.startDate),
      endDate: toDay(block.endDate),
      workouts: stats.get(block.id)?.planned ?? 0,
      completed: stats.get(block.id)?.completed ?? 0,
    })),
    totalBlocks: lastIndex + (next ? blocksFor(next.start, cycle.raceDate) : 0),
    nextBlock: next && {
      startDate: toDay(next.start),
      availableFrom: toDay(next.availableFrom),
      available: next.available,
    },
  };
}

function toUserFacingError(error: unknown): unknown {
  if (
    error instanceof PlanOutputError ||
    (error instanceof AiProviderError &&
      (error.kind === 'INVALID_OUTPUT' || error.kind === 'TRUNCATED'))
  ) {
    return new AppError(
      502,
      'AI_INVALID_PLAN',
      'The AI returned a plan we could not use. Nothing was saved and this attempt was not counted. Try again.',
    );
  }
  if (error instanceof AiProviderError) {
    if (error.kind === 'QUOTA_EXHAUSTED') {
      // Not the per-user 24-hour limit (PLAN_LIMIT_REACHED): this one is the whole app's.
      return new AppError(
        503,
        'AI_QUOTA_EXHAUSTED',
        'AI capacity for today is used up, try again tomorrow. This attempt was not counted.',
      );
    }
    if (error.kind === 'RATE_LIMITED') {
      return new AppError(
        503,
        'AI_RATE_LIMITED',
        'The AI service is receiving too many requests right now. Try again in a minute.',
      );
    }
    if (error.kind === 'OVERLOADED') {
      return new AppError(
        503,
        'AI_OVERLOADED',
        'The AI service is overloaded right now. Try again in a few minutes.',
      );
    }
    return new AppError(502, 'AI_UNAVAILABLE', 'The AI service failed to answer. Try again later.');
  }
  return error;
}

export function createPlansService(provider: PlanAiProvider | null) {
  /** Only athletes use plans, and only for themselves: there is no "for another user" input. */
  async function requireAthlete(userId: string) {
    const user = await usersRepository.findById(userId);
    if (!user?.roles.some(({ role }) => role === 'ATHLETE')) {
      throw forbidden('ATHLETES_ONLY', 'Only athletes can use AI training plans');
    }
    return user;
  }

  async function athleteLevel(userId: string) {
    const user = await requireAthlete(userId);
    if (!user.athleteProfile) {
      throw conflict('ONBOARDING_REQUIRED', 'Finish your athlete profile first');
    }
    return user.athleteProfile.experience;
  }

  function requireProvider(): PlanAiProvider {
    if (!provider) {
      throw new AppError(
        503,
        'AI_NOT_CONFIGURED',
        'AI training plans are not configured on this server',
      );
    }
    return provider;
  }

  async function writeBlock(ai: PlanAiProvider, ctx: PlanContext): Promise<DraftWorkout[]> {
    const weeks = blockWeekCount(ctx);
    const workouts: DraftWorkout[] = [];
    const write = async (from: number, to: number) => {
      const answer = await ai.generateJson({
        system: PLAN_SYSTEM_PROMPT,
        prompt: buildChunkPrompt(ctx, from, to, workouts),
        jsonSchema: planResponseJsonSchema(ctx),
      });
      workouts.push(...parseChunk(answer, ctx, from, to));
    };

    // The provider's quota is small and shared by every user, so a block is one request.
    // Only an answer cut off by the output limit is asked again, as two halves: at most
    // three requests. Invalid output is never re-asked; it fails the generation.
    try {
      await write(1, weeks);
    } catch (error) {
      const splittable = error instanceof AiProviderError && error.kind === 'TRUNCATED';
      if (!splittable || weeks < 2) throw error;
      const half = Math.ceil(weeks / 2);
      await write(1, half);
      await write(half + 1, weeks);
    }
    // A short final part may legitimately be empty; a whole block may not.
    if (workouts.length === 0) throw new PlanOutputError('The plan has no workouts');
    return workouts.sort((a, b) => a.date.localeCompare(b.date));
  }

  /** Enforces the 24-hour limit around one AI generation and stores its result as a draft. */
  async function runGeneration(
    ai: PlanAiProvider,
    draft: NewDraft,
    ctx: PlanContext,
  ): Promise<PlanDraftSummary> {
    const limited = () =>
      new AppError(
        429,
        'PLAN_LIMIT_REACHED',
        'You can generate one plan every 24 hours. Try again later.',
      );
    const { since, staleBefore } = limitWindow();
    if (await plansRepository.findCountedDraft(draft.userId, since, staleBefore)) throw limited();

    // The reservation is written before the slow AI call, so two simultaneous requests
    // cannot both get through: each sees the other's row and backs off.
    const reserved = await plansRepository.createDraft(draft);
    if (await plansRepository.findCountedDraft(draft.userId, since, staleBefore, reserved.id)) {
      await plansRepository.deleteDraft(reserved.id);
      throw limited();
    }

    try {
      const workouts = await writeBlock(ai, ctx);
      return toDraftSummary(await plansRepository.markDraftReady(reserved.id, workouts));
    } catch (error) {
      // A failed generation does not consume the limit.
      await plansRepository.deleteDraft(reserved.id);
      if (error instanceof AiProviderError || error instanceof PlanOutputError) {
        logger.warn({ reason: error.message }, 'AI plan generation failed');
      }
      throw toUserFacingError(error);
    }
  }

  const service = {
    async getState(userId: string): Promise<PlanState> {
      await requireAthlete(userId);
      const today = todayUtc();
      const { since, staleBefore } = limitWindow();
      const [cycle, draft, counted] = await Promise.all([
        plansRepository.findCycleEndingOnOrAfter(userId, today),
        plansRepository.findReadyDraft(userId, since),
        plansRepository.findCountedDraft(userId, since, staleBefore),
      ]);
      return {
        configured: provider !== null,
        cycle: cycle && (await toCycleSummary(cycle, today)),
        draft: draft && toDraftSummary(draft),
        nextGenerationAt: counted && new Date(counted.createdAt.getTime() + LIMIT_MS).toISOString(),
      };
    },

    /** Starts a new cycle: generates its first block (at most 12 weeks) as a draft. */
    async generate(userId: string, form: PlanRequest): Promise<PlanDraftSummary> {
      const level = await athleteLevel(userId);
      const ai = requireProvider();

      const start = addDays(todayUtc(), 1);
      const raceDate = parseDay(form.raceDate);
      const daysToRace = diffDays(raceDate, start);
      if (daysToRace < 7) {
        throw badRequest('RACE_TOO_SOON', 'The race must be at least one week away');
      }
      if (daysToRace > PLAN_MAX_WEEKS * 7) {
        throw badRequest('RACE_TOO_FAR', `The race must be within ${PLAN_MAX_WEEKS} weeks`);
      }
      const existing = await plansRepository.findCycleEndingOnOrAfter(userId, start);
      if (existing) {
        throw conflict(
          'CYCLE_OVERLAP',
          `You already have a training plan until ${toDay(existing.raceDate)}. A new one can only start after it ends.`,
        );
      }

      const endDate = earlier(addDays(start, BLOCK_DAYS - 1), raceDate);
      const totalBlocks = blocksFor(start, raceDate);
      return runGeneration(
        ai,
        {
          userId,
          cycleId: null,
          blockIndex: 1,
          totalBlocks,
          startDate: start,
          endDate,
          answers: form,
        },
        {
          answers: form,
          level,
          cycleStart: start,
          raceDate,
          blockStart: start,
          blockEnd: endDate,
          blockIndex: 1,
          totalBlocks,
          adherence: null,
        },
      );
    },

    /** Continues a cycle. Only hours per week and training days may change. */
    async generateNextBlock(
      userId: string,
      cycleId: string,
      change: NextBlockRequest,
    ): Promise<PlanDraftSummary> {
      const level = await athleteLevel(userId);
      const ai = requireProvider();

      const today = todayUtc();
      const cycle = await plansRepository.findOwnCycle(cycleId, userId);
      if (!cycle || cycle.raceDate < today) {
        throw notFound('CYCLE_NOT_FOUND', 'Training plan not found');
      }
      const next = nextBlockOf(cycle, today);
      if (!next) throw conflict('PLAN_COMPLETE', 'This plan already reaches the race date');
      if (!next.available) {
        throw conflict(
          'NEXT_BLOCK_LOCKED',
          `The next block can be generated from ${toDay(next.availableFrom)}, in the last week of the current one`,
        );
      }

      const merged = planRequestSchema.safeParse({ ...(cycle.answers as object), ...change });
      if (!merged.success) {
        throw badRequest(
          'INVALID_PLAN_CHANGE',
          merged.error.issues[0]?.message ?? 'Invalid change',
        );
      }
      const answers = merged.data;
      const endDate = earlier(addDays(next.start, BLOCK_DAYS - 1), cycle.raceDate);
      const blockIndex = next.last.index + 1;
      const totalBlocks = next.last.index + blocksFor(next.start, cycle.raceDate);
      const stats = await plansRepository.blockStats([next.last.id]);

      return runGeneration(
        ai,
        { userId, cycleId, blockIndex, totalBlocks, startDate: next.start, endDate, answers },
        {
          answers,
          level,
          cycleStart: cycle.startDate,
          raceDate: cycle.raceDate,
          blockStart: next.start,
          blockEnd: endDate,
          blockIndex,
          totalBlocks,
          adherence: stats.get(next.last.id) ?? { planned: 0, completed: 0, averageRpe: null },
        },
      );
    },

    /** Adds the draft kept on the server to the calendar. The browser sends only its id. */
    async saveDraft(userId: string, draftId: string): Promise<PlanState> {
      await requireAthlete(userId);
      const gone = () => notFound('DRAFT_NOT_FOUND', 'This generated plan is no longer available');
      const draft = await plansRepository.findOwnDraft(draftId, userId);
      if (!draft || draft.status !== 'READY' || draft.createdAt <= limitWindow().since) {
        throw gone();
      }
      const answers = planRequestSchema.parse(draft.answers);
      try {
        const saved = await plansRepository.saveDraft({
          draftId,
          userId,
          cycleId: draft.cycleId,
          blockIndex: draft.blockIndex,
          startDate: draft.startDate,
          endDate: draft.endDate,
          raceDate: parseDay(answers.raceDate),
          answers,
          workouts: (draft.workouts ?? []) as unknown as DraftWorkout[],
        });
        if (!saved) throw gone();
      } catch (error) {
        if (error instanceof PlanChangedError) {
          throw conflict(
            'PLAN_CHANGED',
            'Your training plan changed after this block was generated, so it cannot be added.',
          );
        }
        throw error;
      }
      return service.getState(userId);
    },

    async discardDraft(userId: string, draftId: string): Promise<void> {
      await requireAthlete(userId);
      const { count } = await plansRepository.discardDraft(draftId, userId);
      if (count === 0)
        throw notFound('DRAFT_NOT_FOUND', 'This generated plan is no longer available');
    },

    async deleteCycle(userId: string, cycleId: string): Promise<void> {
      await requireAthlete(userId);
      const cycle = await plansRepository.findOwnCycle(cycleId, userId);
      if (!cycle) throw notFound('CYCLE_NOT_FOUND', 'Training plan not found');
      await plansRepository.deleteCycle(cycle.id);
    },

    async deleteBlock(userId: string, blockId: string): Promise<void> {
      await requireAthlete(userId);
      const block = await plansRepository.findOwnBlock(blockId, userId);
      if (!block) throw notFound('BLOCK_NOT_FOUND', 'Training block not found');
      await plansRepository.deleteBlock(block.id, block.cycleId);
    },
  };
  return service;
}

export type PlansService = ReturnType<typeof createPlansService>;
