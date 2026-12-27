import { z } from 'zod';

// ---------- Roles ----------

export const ROLES = ['COACH', 'ATHLETE'] as const;
export const roleSchema = z.enum(ROLES);
export type Role = z.infer<typeof roleSchema>;

/** Shared name rule, used at registration and athlete onboarding. */
export const nameSchema = z
  .string()
  .trim()
  .min(2, 'Name is too short')
  .max(100, 'Name is too long');

// ---------- Athlete onboarding ----------

export const TRAINING_EXPERIENCES = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as const;
export const trainingExperienceSchema = z.enum(TRAINING_EXPERIENCES);
export type TrainingExperience = z.infer<typeof trainingExperienceSchema>;

export const PRIMARY_SPORTS = ['RUNNING', 'CYCLING', 'SWIMMING', 'GYM', 'OTHER'] as const;
export const primarySportSchema = z.enum(PRIMARY_SPORTS);
export type PrimarySport = z.infer<typeof primarySportSchema>;

export const OTHER_SPORT_MAX_LENGTH = 60;

export const COACH_ATHLETE_COUNTS = ['NONE', 'FEW', 'MANY'] as const;
export const coachAthleteCountSchema = z.enum(COACH_ATHLETE_COUNTS);
export type CoachAthleteCount = z.infer<typeof coachAthleteCountSchema>;

/** Athlete onboarding answers. */
export const athleteProfileInputSchema = z
  .object({
    experience: trainingExperienceSchema,
    primarySport: primarySportSchema,
    otherSport: z.string().trim().max(OTHER_SPORT_MAX_LENGTH).optional(),
  })
  .refine((input) => input.primarySport !== 'OTHER' || (input.otherSport?.length ?? 0) >= 2, {
    path: ['otherSport'],
    message: 'Tell us which sport',
  });
export type AthleteProfileInput = z.infer<typeof athleteProfileInputSchema>;

/** Coach onboarding answers. */
export const coachProfileInputSchema = z.object({
  athleteCount: coachAthleteCountSchema,
  sportsCoached: z
    .array(primarySportSchema)
    .min(1, 'Pick at least one sport')
    .refine((sports) => new Set(sports).size === sports.length, 'Sports must be unique'),
});
export type CoachProfileInput = z.infer<typeof coachProfileInputSchema>;

/**
 * Asked once, right after first sign-in. Each block is optional here, but the API requires the
 * block for every role the account actually has (athlete and/or coach).
 */
export const onboardingSchema = z.object({
  name: nameSchema,
  athlete: athleteProfileInputSchema.optional(),
  coach: coachProfileInputSchema.optional(),
});
export type OnboardingInput = z.infer<typeof onboardingSchema>;

// ---------- Workouts ----------

/** Workouts use the same sport vocabulary as onboarding. */
export const workoutSportSchema = primarySportSchema;

export const WORKOUT_STATUSES = ['PLANNED', 'DONE'] as const;
export const workoutStatusSchema = z.enum(WORKOUT_STATUSES);
export type WorkoutStatus = z.infer<typeof workoutStatusSchema>;

export const WORKOUT_TITLE_MAX_LENGTH = 80;
export const STEP_LABEL_MAX_LENGTH = 60;
export const COACH_MESSAGE_MAX_LENGTH = 1000;

// ---------- Workout structure (steps and loops) ----------

export const WORKOUT_INTENSITIES = ['EASY', 'MODERATE', 'HARD'] as const;
export const workoutIntensitySchema = z.enum(WORKOUT_INTENSITIES);
export type WorkoutIntensity = z.infer<typeof workoutIntensitySchema>;

/** A step targets either a duration (minutes) or a distance (metres). */
export type WorkoutTarget =
  { type: 'DURATION'; minutes: number } | { type: 'DISTANCE'; meters: number };

export interface WorkoutStep {
  kind: 'STEP';
  label?: string;
  intensity: WorkoutIntensity;
  target: WorkoutTarget;
}

/** A loop repeats its ordered items (steps and/or nested loops) `repeat` times. */
export interface WorkoutLoop {
  kind: 'LOOP';
  label?: string;
  repeat: number;
  items: WorkoutItem[];
}

export type WorkoutItem = WorkoutStep | WorkoutLoop;

// Bounds that keep a nested structure cheap to store, validate and render (and guard against
// a maliciously deep or huge tree).
export const WORKOUT_MAX_DEPTH = 4;
export const WORKOUT_MAX_NODES = 200;

const workoutTargetSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('DURATION'), minutes: z.number().int().positive().max(1440) }),
  z.object({ type: z.literal('DISTANCE'), meters: z.number().int().positive().max(1_000_000) }),
]);

const workoutStepSchema = z.object({
  kind: z.literal('STEP'),
  label: z.string().trim().max(STEP_LABEL_MAX_LENGTH).optional(),
  intensity: workoutIntensitySchema,
  target: workoutTargetSchema,
});

const workoutLoopSchema: z.ZodType<WorkoutLoop> = z.lazy(() =>
  z.object({
    kind: z.literal('LOOP'),
    label: z.string().trim().max(STEP_LABEL_MAX_LENGTH).optional(),
    repeat: z.number().int().min(2).max(100),
    items: z.array(workoutItemSchema).min(1).max(50),
  }),
);

const workoutItemSchema: z.ZodType<WorkoutItem> = z.union([workoutStepSchema, workoutLoopSchema]);

const countAndDepth = (items: WorkoutItem[], depth = 1): { nodes: number; maxDepth: number } => {
  let nodes = 0;
  let maxDepth = depth;
  for (const item of items) {
    nodes += 1;
    if (item.kind === 'LOOP') {
      const child = countAndDepth(item.items, depth + 1);
      nodes += child.nodes;
      maxDepth = Math.max(maxDepth, child.maxDepth);
    }
  }
  return { nodes, maxDepth };
};

/** Ordered top-level items; bounded in total size and nesting depth. */
export const workoutStructureSchema = z
  .array(workoutItemSchema)
  .min(1)
  .superRefine((items, ctx) => {
    const { nodes, maxDepth } = countAndDepth(items);
    if (nodes > WORKOUT_MAX_NODES) {
      ctx.addIssue({ code: 'custom', message: `Too many steps (max ${WORKOUT_MAX_NODES})` });
    }
    if (maxDepth > WORKOUT_MAX_DEPTH) {
      ctx.addIssue({ code: 'custom', message: `Loops nested too deep (max ${WORKOUT_MAX_DEPTH})` });
    }
  });

/** Total planned minutes from every duration-based step, loops multiplied by their repeat. */
export function totalWorkoutMinutes(items: WorkoutItem[]): number {
  let sum = 0;
  for (const item of items) {
    if (item.kind === 'STEP') sum += item.target.type === 'DURATION' ? item.target.minutes : 0;
    else sum += item.repeat * totalWorkoutMinutes(item.items);
  }
  return sum;
}

/** A calendar day, 'YYYY-MM-DD'. No time zone: it names the day the workout is on. */
export const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date')
  // Round trip: Date.parse alone accepts '2027-02-31' and silently rolls it into March.
  .refine((value) => {
    const time = Date.parse(`${value}T00:00:00Z`);
    return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
  }, 'Not a real date');

export const createWorkoutSchema = z.object({
  date: dateOnlySchema,
  sport: workoutSportSchema,
  title: z.string().trim().min(1, 'Add a title').max(WORKOUT_TITLE_MAX_LENGTH),
  durationMinutes: z.number().int().positive().max(1440).optional(),
  status: workoutStatusSchema.optional(),
  structure: workoutStructureSchema.optional(),
  // Only honoured when the author is a coach of the athlete; ignored for self-authored workouts.
  coachMessage: z.string().trim().max(COACH_MESSAGE_MAX_LENGTH).optional(),
  // The athlete this workout is for. Defaults to the caller; a coach sets it to one of their athletes.
  athleteId: z.string().uuid().optional(),
});
export type CreateWorkoutInput = z.infer<typeof createWorkoutSchema>;

/** Full replacement of an existing workout (same shape as create). */
export const updateWorkoutSchema = createWorkoutSchema;
export type UpdateWorkoutInput = z.infer<typeof updateWorkoutSchema>;

export const RPE_MIN = 0;
export const RPE_MAX = 10;

/** The athlete marks a workout done: the day they did it, how hard it felt, an optional note. */
export const completeWorkoutSchema = z.object({
  completedDate: dateOnlySchema,
  rpe: z.number().int().min(RPE_MIN).max(RPE_MAX),
  athleteNote: z.string().trim().max(COACH_MESSAGE_MAX_LENGTH).optional(),
});
export type CompleteWorkoutInput = z.infer<typeof completeWorkoutSchema>;

/** A coach's reusable workout template: no date, no athlete, no completion. */
export const workoutTemplateSchema = z.object({
  title: z.string().trim().min(1, 'Add a title').max(WORKOUT_TITLE_MAX_LENGTH),
  sport: workoutSportSchema,
  durationMinutes: z.number().int().positive().max(1440).optional(),
  structure: workoutStructureSchema.optional(),
  coachMessage: z.string().trim().max(COACH_MESSAGE_MAX_LENGTH).optional(),
});
export type WorkoutTemplateInput = z.infer<typeof workoutTemplateSchema>;

export interface WorkoutTemplate {
  id: string;
  title: string;
  sport: PrimarySport;
  durationMinutes: number | null;
  structure: WorkoutItem[] | null;
  coachMessage: string | null;
}

/** Inclusive date range for listing a week, optionally for a specific athlete (coach view). */
export const workoutRangeSchema = z
  .object({
    from: dateOnlySchema,
    to: dateOnlySchema,
    athleteId: z.string().uuid().optional(),
  })
  .refine((range) => range.from <= range.to, { path: ['to'], message: 'Range is backwards' });

export interface Workout {
  id: string;
  date: string;
  sport: PrimarySport;
  title: string;
  durationMinutes: number | null;
  status: WorkoutStatus;
  /** True when a coach (not the athlete) created this workout. */
  createdByCoach: boolean;
  /** Ordered steps and loops; null for a plain workout with no structure. */
  structure: WorkoutItem[] | null;
  /** A note from the athlete's coach about this workout; null when there is none. */
  coachMessage: string | null;
  /** Completion feedback from the athlete, all null until the workout is marked done. */
  completedDate: string | null;
  /** Rate of perceived exertion, 0–10 (PSE). */
  rpe: number | null;
  /** The athlete's note to their coach left on completion. */
  athleteNote: string | null;
}

// ---------- Time per intensity zone (metrics) ----------

export type ZoneMinutes = Record<WorkoutIntensity, number>;

export const emptyZones = (): ZoneMinutes => ({ EASY: 0, MODERATE: 0, HARD: 0 });

function walk(items: WorkoutItem[], multiplier: number, acc: ZoneMinutes) {
  for (const item of items) {
    if (item.kind === 'STEP') {
      if (item.target.type === 'DURATION') acc[item.intensity] += item.target.minutes * multiplier;
    } else {
      walk(item.items, multiplier * item.repeat, acc);
    }
  }
}

/** Minutes per intensity from a workout's duration-based steps (loops multiplied). */
export function zoneMinutes(workout: Workout): ZoneMinutes {
  const acc = emptyZones();
  if (workout.structure) walk(workout.structure, 1, acc);
  return acc;
}

function hasDistance(items: WorkoutItem[]): boolean {
  return items.some((item) =>
    item.kind === 'STEP' ? item.target.type === 'DISTANCE' : hasDistance(item.items),
  );
}

/** True when some of the workout isn't reflected in the zone-time chart (distance or no steps). */
export function hasUncountedTime(workout: Workout): boolean {
  if (!workout.structure || workout.structure.length === 0) return true;
  return hasDistance(workout.structure);
}

export const addZones = (into: ZoneMinutes, from: ZoneMinutes) => {
  into.EASY += from.EASY;
  into.MODERATE += from.MODERATE;
  into.HARD += from.HARD;
};

// ---------- Auth input schemas (single source of truth for API and clients) ----------

/** Emails are compared case-insensitively: trim + lowercase before validating and storing. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address').max(254));

export const PASSWORD_MIN_LENGTH = 10;
// Upper bound keeps Argon2 hashing cost bounded (no DoS through huge inputs).
export const PASSWORD_MAX_LENGTH = 128;

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters`)
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[0-9]/, 'Password must contain a digit');

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  roles: z
    .array(roleSchema)
    .min(1, 'Select at least one role')
    .refine((roles) => new Set(roles).size === roles.length, 'Roles must be unique'),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  // No strength rules on login: the policy may change after an account was created.
  password: z.string().min(1, 'Password is required').max(PASSWORD_MAX_LENGTH),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(PASSWORD_MAX_LENGTH),
    newPassword: passwordSchema,
  })
  .refine((input) => input.newPassword !== input.currentPassword, {
    path: ['newPassword'],
    message: 'New password must be different from the current one',
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/** Body used by non-browser clients (mobile). Browsers send the refresh token as a cookie. */
export const refreshTokenBodySchema = z.object({
  refreshToken: z.string().min(1).max(512).optional(),
});

// ---------- Coach ↔ athlete links ----------

export const COACH_CODE_MAX_LENGTH = 16;

/** An athlete links to a coach by entering the coach's code. */
export const linkCoachSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Enter a code')
    .max(COACH_CODE_MAX_LENGTH)
    .transform((code) => code.toUpperCase()),
});
export type LinkCoachInput = z.infer<typeof linkCoachSchema>;

/** A linked coach or athlete, as shown in lists. */
export interface LinkedPerson {
  id: string;
  name: string;
  email: string;
}

// ---------- API contract ----------

/** Header a native client sends so refresh tokens are returned in the body instead of a cookie. */
export const CLIENT_TYPE_HEADER = 'x-client-type';
export const MOBILE_CLIENT_TYPE = 'mobile';

export interface AthleteProfile {
  experience: TrainingExperience;
  primarySport: PrimarySport;
  /** Set only when primarySport is OTHER. */
  otherSport: string | null;
}

export interface CoachProfile {
  athleteCount: CoachAthleteCount;
  sportsCoached: PrimarySport[];
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  roles: Role[];
  createdAt: string;
  /** False while a role the account has still needs its onboarding answers. */
  onboardingComplete: boolean;
  /** Present once an athlete has completed onboarding. */
  athleteProfile: AthleteProfile | null;
  /** Present once a coach has completed onboarding. */
  coachProfile: CoachProfile | null;
  /** The code a coach shares so athletes can link to them; only present for coaches. */
  coachCode: string | null;
}

export interface AuthSession {
  user: UserProfile;
  accessToken: string;
  tokenType: 'Bearer';
  /** Access token lifetime in seconds. */
  expiresIn: number;
  /** Only present for mobile clients. Web clients receive an HttpOnly cookie instead. */
  refreshToken?: string;
}

export interface ApiSuccess<T> {
  data: T;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: { path: string; message: string }[];
  };
}

// ---------- AI training plans ----------

export const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
export const weekdaySchema = z.enum(WEEKDAYS);
export type Weekday = z.infer<typeof weekdaySchema>;

export const RUN_DISTANCES = ['5K', '10K', 'HALF_MARATHON', 'MARATHON'] as const;
export const TRIATHLON_DISTANCES = ['SPRINT', 'OLYMPIC', 'HALF', 'FULL'] as const;

/** One generation writes at most this many weeks; longer plans continue block by block. */
export const PLAN_BLOCK_WEEKS = 12;
export const PLAN_MAX_WEEKS = 104;

const cyclingDistanceKm = z.number().int().min(1).max(1000);

export const planRaceSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('RUNNING'), distance: z.enum(RUN_DISTANCES) }),
  z.object({ type: z.literal('ROAD_CYCLING'), distanceKm: cyclingDistanceKm }),
  z.object({ type: z.literal('MTB'), distanceKm: cyclingDistanceKm }),
  z.object({ type: z.literal('TRIATHLON'), distance: z.enum(TRIATHLON_DISTANCES) }),
]);
export type PlanRace = z.infer<typeof planRaceSchema>;

export const planGoalSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('FINISH') }),
  z.object({
    type: z.literal('TARGET_TIME'),
    // H:MM or HH:MM. A strict pattern: this value is placed in the AI prompt.
    targetTime: z.string().regex(/^\d{1,2}:[0-5]\d$/, 'Use H:MM, for example 1:45'),
  }),
]);
export type PlanGoal = z.infer<typeof planGoalSchema>;

const planHoursSchema = z.number().int().min(1).max(40);
const planDaysSchema = z
  .array(weekdaySchema)
  .max(7)
  .refine((days) => new Set(days).size === days.length, 'Days must be unique');

/** The closed form an athlete fills in. There is deliberately no free-text field. */
export const planRequestSchema = z
  .object({
    race: planRaceSchema,
    goal: planGoalSchema,
    raceDate: dateOnlySchema,
    /** Total weekly training time, gym sessions included. */
    hoursPerWeek: planHoursSchema,
    /** Empty means the AI chooses the days. */
    trainingDays: planDaysSchema.default([]),
    longDay: weekdaySchema,
    gymSessionsPerWeek: z.number().int().min(0).max(3).default(0),
  })
  .refine((plan) => plan.trainingDays.length === 0 || plan.trainingDays.includes(plan.longDay), {
    path: ['longDay'],
    message: 'The long workout day must be one of the training days',
  })
  .refine((plan) => plan.gymSessionsPerWeek < plan.hoursPerWeek, {
    path: ['gymSessionsPerWeek'],
    message: 'Gym sessions (1 h each) must leave time for the other workouts',
  });
export type PlanRequest = z.infer<typeof planRequestSchema>;
export type PlanRequestInput = z.input<typeof planRequestSchema>;

/** On a continuation block only these two answers may change. */
export const nextBlockSchema = z.object({
  hoursPerWeek: planHoursSchema,
  trainingDays: planDaysSchema.default([]),
});
export type NextBlockRequest = z.infer<typeof nextBlockSchema>;

/** One generated workout, shown for review. The browser never sends these back. */
export interface PlanDraftWorkout {
  date: string;
  sport: PrimarySport;
  title: string;
  durationMinutes: number;
  structure: WorkoutItem[] | null;
}

export interface PlanDraftSummary {
  id: string;
  kind: 'NEW' | 'NEXT_BLOCK';
  blockIndex: number;
  totalBlocks: number;
  startDate: string;
  endDate: string;
  weeks: number;
  workouts: number;
  averageHoursPerWeek: number;
  /** Every workout of the draft, ordered by date, for the review calendar. */
  schedule: PlanDraftWorkout[];
  /** A draft that is neither saved nor discarded stops being available at this time. */
  expiresAt: string;
}

export interface PlanBlockSummary {
  id: string;
  index: number;
  startDate: string;
  endDate: string;
  workouts: number;
  completed: number;
}

export interface PlanCycleSummary extends PlanRequest {
  id: string;
  startDate: string;
  blocks: PlanBlockSummary[];
  totalBlocks: number;
  /** null once the blocks reach the race date. */
  nextBlock: { startDate: string; availableFrom: string; available: boolean } | null;
}

export interface PlanState {
  /** False when the server has no AI provider key: generation is unavailable. */
  configured: boolean;
  cycle: PlanCycleSummary | null;
  draft: PlanDraftSummary | null;
  /** Set while the one-generation-per-24-hours limit is in effect. */
  nextGenerationAt: string | null;
}
