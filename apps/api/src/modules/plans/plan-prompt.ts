import {
  createWorkoutSchema,
  PRIMARY_SPORTS,
  totalWorkoutMinutes,
  WEEKDAYS,
  WORKOUT_INTENSITIES,
  weekdaySchema,
  workoutIntensitySchema,
  type PlanRequest,
  type PrimarySport,
  type TrainingExperience,
  type Weekday,
  type WorkoutItem,
} from '@endurance/shared';
import { z } from 'zod';

// ---------- Calendar days (UTC midnight, matching the DATE columns) ----------

const DAY_MS = 86_400_000;
export const toDay = (date: Date) => date.toISOString().slice(0, 10);
export const parseDay = (day: string) => new Date(`${day}T00:00:00Z`);
export const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS);
export const diffDays = (later: Date, earlier: Date) =>
  Math.round((later.getTime() - earlier.getTime()) / DAY_MS);
export const todayUtc = () => parseDay(toDay(new Date()));
const weekdayOf = (date: Date): Weekday => WEEKDAYS[(date.getUTCDay() + 6) % 7]!;

// ---------- What one generation knows ----------

export interface PlanContext {
  answers: PlanRequest;
  level: TrainingExperience;
  cycleStart: Date;
  raceDate: Date;
  blockStart: Date;
  blockEnd: Date;
  blockIndex: number;
  totalBlocks: number;
  /** Only for a continuation block: how the previous block went. */
  adherence: { planned: number; completed: number; averageRpe: number | null } | null;
}

export interface DraftWorkout {
  date: string;
  sport: PrimarySport;
  title: string;
  durationMinutes: number;
  structure: WorkoutItem[] | null;
}

export class PlanOutputError extends Error {}

/** Weeks are written a few at a time so every answer fits comfortably in one response. */
export const CHUNK_WEEKS = 4;
const GYM_MINUTES = 60;

/** No workout on race day: the last trainable day is the day before it. */
const lastTrainingDay = (ctx: PlanContext) =>
  ctx.blockEnd >= ctx.raceDate ? addDays(ctx.raceDate, -1) : ctx.blockEnd;

/** Block weeks are 7-day windows counted from the block's first day. */
export const blockWeekCount = (ctx: PlanContext) =>
  Math.max(0, Math.ceil((diffDays(lastTrainingDay(ctx), ctx.blockStart) + 1) / 7));

function weekDays(ctx: PlanContext, week: number): Date[] {
  const start = addDays(ctx.blockStart, (week - 1) * 7);
  const last = lastTrainingDay(ctx);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((day) => day <= last);
}

function allowedSports(answers: PlanRequest): PrimarySport[] {
  const byRace: Record<PlanRequest['race']['type'], PrimarySport[]> = {
    RUNNING: ['RUNNING'],
    ROAD_CYCLING: ['CYCLING'],
    MTB: ['CYCLING'],
    TRIATHLON: ['SWIMMING', 'CYCLING', 'RUNNING'],
  };
  return [
    ...byRace[answers.race.type],
    ...(answers.gymSessionsPerWeek > 0 ? ['GYM' as const] : []),
  ];
}

// ---------- Prompt (built only from the closed form: no user-written text) ----------

export const PLAN_SYSTEM_PROMPT =
  'You are an experienced endurance coach who writes structured, progressive training plans. ' +
  'Answer only with JSON that follows the given schema. Write every title and label in English.';

const RUN_LABELS = {
  '5K': '5 km run',
  '10K': '10 km run',
  HALF_MARATHON: 'half marathon (21.1 km run)',
  MARATHON: 'marathon (42.2 km run)',
} as const;
const TRIATHLON_LABELS = {
  SPRINT: 'sprint triathlon (750 m swim, 20 km bike, 5 km run)',
  OLYMPIC: 'olympic triathlon (1.5 km swim, 40 km bike, 10 km run)',
  HALF: 'half-distance triathlon 70.3 (1.9 km swim, 90 km bike, 21.1 km run)',
  FULL: 'full-distance triathlon (3.8 km swim, 180 km bike, 42.2 km run)',
} as const;
const LEVEL_LABELS: Record<TrainingExperience, string> = {
  BEGINNER: 'beginner (has never trained in a structured way): keep almost everything EASY',
  INTERMEDIATE: 'intermediate (trains regularly): one or two quality sessions per week',
  ADVANCED: 'advanced (trains and competes seriously): can handle two or three quality sessions',
};

function describeRace(race: PlanRequest['race']): string {
  switch (race.type) {
    case 'RUNNING':
      return RUN_LABELS[race.distance];
    case 'ROAD_CYCLING':
      return `road cycling event of ${race.distanceKm} km`;
    case 'MTB':
      return `mountain bike event of ${race.distanceKm} km`;
    case 'TRIATHLON':
      return TRIATHLON_LABELS[race.distance];
  }
}

function weekStats(workouts: DraftWorkout[], ctx: PlanContext, week: number) {
  const days = new Set(weekDays(ctx, week).map(toDay));
  const minutes = workouts.filter((w) => days.has(w.date)).map((w) => w.durationMinutes);
  return { total: minutes.reduce((sum, m) => sum + m, 0), longest: Math.max(0, ...minutes) };
}

export function buildChunkPrompt(
  ctx: PlanContext,
  fromWeek: number,
  toWeek: number,
  written: DraftWorkout[],
): string {
  const { answers } = ctx;
  const chosen = answers.trainingDays;
  const planWeekOffset = Math.floor(diffDays(ctx.blockStart, ctx.cycleStart) / 7);
  const totalPlanWeeks = Math.ceil((diffDays(ctx.raceDate, ctx.cycleStart) + 1) / 7);
  const blockWeeks = blockWeekCount(ctx);
  const reachesRace = ctx.blockEnd >= ctx.raceDate;

  const lines = [
    'ATHLETE',
    `- Level: ${LEVEL_LABELS[ctx.level]}.`,
    '',
    'RACE',
    `- Event: ${describeRace(answers.race)}.`,
    `- Goal: ${answers.goal.type === 'FINISH' ? 'just finish' : `finish in ${answers.goal.targetTime} (h:mm)`}.`,
    `- Race date: ${toDay(ctx.raceDate)} (${weekdayOf(ctx.raceDate)}).`,
    '',
    'PLAN',
    `- The whole plan has ${totalPlanWeeks} weeks. This is block ${ctx.blockIndex} of ${ctx.totalBlocks}; it covers plan weeks ${planWeekOffset + 1} to ${planWeekOffset + blockWeeks}.`,
    reachesRace
      ? '- This block ends with the race: taper in the final one or two weeks.'
      : '- The race is after this block: keep building, do not taper yet.',
    `- Weekly training time: about ${answers.hoursPerWeek} hours (${answers.hoursPerWeek * 60} minutes) in total, gym sessions included.`,
    answers.trainingDays.length > 0
      ? `- Training days: ${answers.trainingDays.join(', ')}. Use only these days.`
      : '- Training days: choose the best days yourself and include rest days.',
    `- Long workout day: ${answers.longDay}.`,
    answers.gymSessionsPerWeek > 0
      ? `- Gym: exactly ${answers.gymSessionsPerWeek} session(s) per week.`
      : '- Gym: none.',
  ];

  if (ctx.adherence) {
    const { planned, completed, averageRpe } = ctx.adherence;
    lines.push(
      '',
      'PREVIOUS BLOCK',
      `- The athlete completed ${completed} of ${planned} planned workouts.`,
      averageRpe === null
        ? '- No effort ratings were recorded.'
        : `- Average perceived effort (RPE): ${averageRpe.toFixed(1)} out of 10.`,
      '- Adjust the load: ease off after low adherence or high effort, progress after a good block.',
    );
  }

  if (fromWeek > 1) {
    lines.push('', 'ALREADY WRITTEN IN THIS BLOCK');
    for (let week = 1; week < fromWeek; week += 1) {
      const { total, longest } = weekStats(written, ctx, week);
      lines.push(`- Block week ${week}: ${total} min in total, longest workout ${longest} min.`);
    }
  }

  lines.push('', 'TASK', `Write block weeks ${fromWeek} to ${toWeek}.`, 'Available days:');
  for (let week = fromWeek; week <= toWeek; week += 1) {
    const days = weekDays(ctx, week)
      .filter((day) => chosen.length === 0 || chosen.includes(weekdayOf(day)))
      .map((day) => `${weekdayOf(day)} ${toDay(day)}`);
    lines.push(
      `- Block week ${week} (plan week ${planWeekOffset + week}): ${days.join(', ') || 'no workouts'}.`,
    );
  }

  lines.push(
    '',
    'RULES',
    '- Each workout has: week (the block week number), day (weekday code), sport, title, steps.',
    `- Allowed sports: ${allowedSports(answers).join(', ')}.`,
    '- An entry of "steps" is either a step {intensity, minutes, label} or a loop {repeat, steps, label} whose steps are plain steps. Use loops for intervals.',
    `- Intensity is one of ${WORKOUT_INTENSITIES.join(', ')}. Minutes are whole numbers.`,
    '- Every endurance workout has a warm-up, a main part and a cool-down.',
    `- Add up the minutes of every workout of a week (a loop counts repeat times its steps): a normal week totals ${Math.round(answers.hoursPerWeek * 51)} to ${answers.hoursPerWeek * 60} minutes. Add workouts or lengthen them until it does. Only easier weeks (every third or fourth week) and the taper may go lower.`,
    '- The longest workout of each week is on the long workout day.',
    '- A gym workout has sport GYM, title "Gym" and no steps; it counts as 60 minutes.',
    '- Schedule workouts only on the available days listed above, never on the race day, and at most one workout per sport per day.',
    '- Titles are short (under 60 characters).',
  );
  return lines.join('\n');
}

// ---------- Answer format ----------

const aiStepJsonSchema = {
  type: 'object',
  properties: {
    intensity: { type: 'string', enum: WORKOUT_INTENSITIES },
    minutes: { type: 'integer', minimum: 1 },
    label: { type: 'string' },
  },
  required: ['intensity', 'minutes'],
};

/**
 * Sent to the provider so it answers in this shape. A "steps" entry is a step or a loop.
 * Days and sports are narrowed to what this athlete's answers allow.
 */
export const planResponseJsonSchema = ({ answers }: PlanContext) => ({
  type: 'object',
  properties: {
    workouts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          week: { type: 'integer', minimum: 1 },
          day: {
            type: 'string',
            enum: answers.trainingDays.length > 0 ? answers.trainingDays : WEEKDAYS,
          },
          sport: { type: 'string', enum: allowedSports(answers) },
          title: { type: 'string' },
          steps: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                ...aiStepJsonSchema.properties,
                repeat: { type: 'integer', minimum: 2 },
                steps: { type: 'array', items: aiStepJsonSchema },
              },
            },
          },
        },
        required: ['week', 'day', 'sport', 'title'],
      },
    },
  },
  required: ['workouts'],
});

const aiStepSchema = z.object({
  intensity: workoutIntensitySchema,
  minutes: z.number().int().min(1).max(600),
  label: z.string().optional(),
});
const aiLoopSchema = z.object({
  repeat: z.number().int().min(2).max(100),
  steps: z.array(aiStepSchema).min(1),
  label: z.string().optional(),
});
const aiChunkSchema = z.object({
  workouts: z
    .array(
      z.object({
        week: z.number().int(),
        day: weekdaySchema,
        sport: z.enum(PRIMARY_SPORTS),
        title: z.string(),
        steps: z.array(z.union([aiLoopSchema, aiStepSchema])).optional(),
      }),
    )
    .max(200),
});

/** Models often write `"label": null` for an absent optional value. */
function stripNulls(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripNulls);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== null)
        .map(([k, v]) => [k, stripNulls(v)]),
    );
  }
  return value;
}

const label = (text: string | undefined) => text?.trim().slice(0, 60) || undefined;

/**
 * Turns one AI answer into workouts, or throws: a single invalid workout rejects the whole
 * answer, so nothing half-valid is ever saved. Every workout is checked with the same shared
 * schema the regular "create workout" endpoint uses. The one thing that is dropped instead of
 * rejected is a valid workout placed on a day the block does not have (after its last day, or
 * on race day): models do that in the final, shorter week.
 */
export function parseChunk(
  raw: unknown,
  ctx: PlanContext,
  fromWeek: number,
  toWeek: number,
): DraftWorkout[] {
  const parsed = aiChunkSchema.safeParse(stripNulls(raw));
  if (!parsed.success) throw new PlanOutputError('The answer does not follow the plan format');

  const sports = allowedSports(ctx.answers);
  const chosenDays = ctx.answers.trainingDays;

  const workouts = parsed.data.workouts.flatMap((item): DraftWorkout[] => {
    if (item.week < fromWeek || item.week > toWeek) throw new PlanOutputError('Week out of range');
    if (chosenDays.length > 0 && !chosenDays.includes(item.day)) {
      throw new PlanOutputError('Workout on a day the athlete did not choose');
    }
    if (!sports.includes(item.sport)) throw new PlanOutputError('Sport not allowed for this race');

    const date = weekDays(ctx, item.week).find((day) => weekdayOf(day) === item.day);
    if (!date) return [];

    if (item.sport === 'GYM') {
      return [
        {
          date: toDay(date),
          sport: 'GYM',
          title: 'Gym',
          durationMinutes: GYM_MINUTES,
          structure: null,
        },
      ];
    }

    const structure: WorkoutItem[] = (item.steps ?? []).map((entry) =>
      'repeat' in entry
        ? {
            kind: 'LOOP',
            repeat: entry.repeat,
            label: label(entry.label),
            items: entry.steps.map((step) => ({
              kind: 'STEP',
              intensity: step.intensity,
              target: { type: 'DURATION', minutes: step.minutes },
              label: label(step.label),
            })),
          }
        : {
            kind: 'STEP',
            intensity: entry.intensity,
            target: { type: 'DURATION', minutes: entry.minutes },
            label: label(entry.label),
          },
    );
    const workout = createWorkoutSchema.safeParse({
      date: toDay(date),
      sport: item.sport,
      title: item.title,
      structure,
    });
    if (!workout.success || !workout.data.structure) {
      throw new PlanOutputError('A workout failed validation');
    }
    return [
      {
        date: workout.data.date,
        sport: workout.data.sport,
        title: workout.data.title,
        durationMinutes: totalWorkoutMinutes(workout.data.structure),
        structure: workout.data.structure,
      },
    ];
  });
  return workouts;
}
