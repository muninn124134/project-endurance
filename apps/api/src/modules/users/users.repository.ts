import type { OnboardingInput, Role } from '@endurance/shared';
import { prisma } from '../../database/prisma';
import { Prisma } from '../../generated/prisma/client';

export const withRoles = {
  roles: { select: { role: true } },
  athleteProfile: true,
} satisfies Prisma.UserInclude;
export type UserWithRoles = Prisma.UserGetPayload<{ include: typeof withRoles }>;

export interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
  roles: Role[];
}

/** The persisted part of an onboarding answer (name is stored on the user, not here). */
export type AthleteProfileData = Pick<OnboardingInput, 'experience' | 'primarySport'> & {
  otherSport: string | null;
};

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

  /** Saves the onboarding answers and the (possibly edited) name in one transaction. */
  saveOnboarding: (userId: string, name: string, profile: AthleteProfileData) =>
    prisma.user.update({
      where: { id: userId },
      data: {
        name,
        athleteProfile: { upsert: { create: profile, update: profile } },
      },
      include: withRoles,
    }),
};

export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
