import type { CoachAthleteCount, PrimarySport, Role, TrainingExperience } from '@endurance/shared';
import { prisma } from '../../database/prisma';
import { Prisma } from '../../generated/prisma/client';

export const withRoles = {
  roles: { select: { role: true } },
  athleteProfile: true,
  coachProfile: true,
} satisfies Prisma.UserInclude;
export type UserWithRoles = Prisma.UserGetPayload<{ include: typeof withRoles }>;

export interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
  roles: Role[];
}

export interface AthleteProfileData {
  experience: TrainingExperience;
  primarySport: PrimarySport;
  otherSport: string | null;
}

export interface CoachProfileData {
  athleteCount: CoachAthleteCount;
  sportsCoached: PrimarySport[];
}

export interface OnboardingData {
  userId: string;
  name: string;
  athlete?: AthleteProfileData;
  coach?: CoachProfileData;
  coachCode?: string;
}

export const usersRepository = {
  findByEmail: (email: string) => prisma.user.findUnique({ where: { email }, include: withRoles }),

  findById: (id: string) => prisma.user.findUnique({ where: { id }, include: withRoles }),

  findTokenVersion: async (id: string): Promise<number | null> =>
    (await prisma.user.findUnique({ where: { id }, select: { tokenVersion: true } }))
      ?.tokenVersion ?? null,

  create: ({ roles, ...user }: NewUser) =>
    prisma.user.create({
      data: { ...user, roles: { create: roles.map((role) => ({ role })) } },
      include: withRoles,
    }),

  findByCoachCode: (code: string) =>
    prisma.user.findUnique({ where: { coachCode: code }, include: withRoles }),

  /** Saves the onboarding answers, the name, and (for a new coach) the coach code in one write. */
  saveOnboarding: (data: OnboardingData) =>
    prisma.user.update({
      where: { id: data.userId },
      data: {
        name: data.name,
        ...(data.coachCode ? { coachCode: data.coachCode } : {}),
        ...(data.athlete
          ? { athleteProfile: { upsert: { create: data.athlete, update: data.athlete } } }
          : {}),
        ...(data.coach
          ? { coachProfile: { upsert: { create: data.coach, update: data.coach } } }
          : {}),
      },
      include: withRoles,
    }),
};

export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
