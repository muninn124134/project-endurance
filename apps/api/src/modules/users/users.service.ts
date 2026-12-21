import type { UserProfile } from '@athletehub/shared';
import { conflict } from '../../errors/app-error';
import {
  isUniqueViolation,
  usersRepository,
  type NewUser,
  type UserWithRoles,
} from './users.repository';

/** The only shape of a user that may leave the API: no password hash, no internal fields. */
export const toUserProfile = (user: UserWithRoles): UserProfile => ({
  id: user.id,
  name: user.name,
  email: user.email,
  roles: user.roles.map(({ role }) => role),
  createdAt: user.createdAt.toISOString(),
});

export const usersService = {
  async create(newUser: NewUser): Promise<UserProfile> {
    try {
      return toUserProfile(await usersRepository.create(newUser));
    } catch (error) {
      // Relying on the unique constraint (not a prior SELECT) keeps this race-free.
      if (isUniqueViolation(error)) {
        throw conflict('EMAIL_ALREADY_REGISTERED', 'An account with this email already exists');
      }
      throw error;
    }
  },

  async getProfile(userId: string): Promise<UserProfile | null> {
    const user = await usersRepository.findById(userId);
    return user && toUserProfile(user);
  },
};
