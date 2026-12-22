import type { OnboardingInput, UserProfile } from '@endurance/shared';
import { conflict, forbidden, unauthorized } from '../../errors/app-error';
import {
  isUniqueViolation,
  usersRepository,
  type NewUser,
  type UserWithRoles,
} from './users.repository';

/** The only shape of a user that may leave the API: no password hash, no internal fields. */
export const toUserProfile = (user: UserWithRoles): UserProfile => {
  const roles = user.roles.map(({ role }) => role);
  const athleteProfile = user.athleteProfile && {
    experience: user.athleteProfile.experience,
    primarySport: user.athleteProfile.primarySport,
    otherSport: user.athleteProfile.otherSport,
  };
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roles,
    createdAt: user.createdAt.toISOString(),
    // Only athletes are asked to onboard; everyone else is complete by definition.
    onboardingComplete: !roles.includes('ATHLETE') || athleteProfile !== null,
    athleteProfile,
  };
};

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

  /** Stores an athlete's onboarding answers (and name). Only athletes have anything to onboard. */
  async completeOnboarding(userId: string, input: OnboardingInput): Promise<UserProfile> {
    const user = await usersRepository.findById(userId);
    if (!user) throw unauthorized();
    if (!user.roles.some(({ role }) => role === 'ATHLETE')) {
      throw forbidden('NOT_AN_ATHLETE', 'Only athletes complete onboarding');
    }
    const otherSport = input.primarySport === 'OTHER' ? (input.otherSport ?? null) : null;
    const updated = await usersRepository.saveOnboarding(userId, input.name, {
      experience: input.experience,
      primarySport: input.primarySport,
      otherSport,
    });
    return toUserProfile(updated);
  },
};
