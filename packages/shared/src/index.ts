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

export const PRIMARY_SPORTS = ['RUNNING', 'CYCLING', 'SWIMMING', 'OTHER'] as const;
export const primarySportSchema = z.enum(PRIMARY_SPORTS);
export type PrimarySport = z.infer<typeof primarySportSchema>;

export const OTHER_SPORT_MAX_LENGTH = 60;

/** Asked once, right after an athlete's first sign-in. */
export const onboardingSchema = z
  .object({
    name: nameSchema,
    experience: trainingExperienceSchema,
    primarySport: primarySportSchema,
    otherSport: z.string().trim().max(OTHER_SPORT_MAX_LENGTH).optional(),
  })
  .refine((input) => input.primarySport !== 'OTHER' || (input.otherSport?.length ?? 0) >= 2, {
    path: ['otherSport'],
    message: 'Tell us which sport',
  });
export type OnboardingInput = z.infer<typeof onboardingSchema>;

// ---------- Workouts ----------

/** Workouts use the same sport vocabulary as onboarding. */
export const workoutSportSchema = primarySportSchema;

export const WORKOUT_STATUSES = ['PLANNED', 'DONE'] as const;
export const workoutStatusSchema = z.enum(WORKOUT_STATUSES);
export type WorkoutStatus = z.infer<typeof workoutStatusSchema>;

export const WORKOUT_TITLE_MAX_LENGTH = 80;

/** A calendar day, 'YYYY-MM-DD'. No time zone: it names the day the workout is on. */
export const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date')
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Not a real date');

export const createWorkoutSchema = z.object({
  date: dateOnlySchema,
  sport: workoutSportSchema,
  title: z.string().trim().min(1, 'Add a title').max(WORKOUT_TITLE_MAX_LENGTH),
  durationMinutes: z.number().int().positive().max(1440).optional(),
  status: workoutStatusSchema.optional(),
});
export type CreateWorkoutInput = z.infer<typeof createWorkoutSchema>;

/** Inclusive date range for listing a week. */
export const workoutRangeSchema = z
  .object({ from: dateOnlySchema, to: dateOnlySchema })
  .refine((range) => range.from <= range.to, { path: ['to'], message: 'Range is backwards' });

export interface Workout {
  id: string;
  date: string;
  sport: PrimarySport;
  title: string;
  durationMinutes: number | null;
  status: WorkoutStatus;
}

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

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  roles: Role[];
  createdAt: string;
  /** False while an athlete still has to answer the onboarding questions. Always true for non-athletes. */
  onboardingComplete: boolean;
  /** Present once an athlete has completed onboarding. */
  athleteProfile: AthleteProfile | null;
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
