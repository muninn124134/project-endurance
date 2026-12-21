import type { Role } from '@endurance/shared';
import { prisma } from '../../database/prisma';
import { Prisma } from '../../generated/prisma/client';

export const withRoles = { roles: { select: { role: true } } } satisfies Prisma.UserInclude;
export type UserWithRoles = Prisma.UserGetPayload<{ include: typeof withRoles }>;

export interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
  roles: Role[];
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
};

export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
