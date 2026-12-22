import type { OnboardingInput, UserProfile } from '@endurance/shared';
import { badRequest, conflict, unauthorized } from '../../errors/app-error';
import { generateCoachCode } from './coach-code';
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
  const coachProfile = user.coachProfile && {
    athleteCount: user.coachProfile.athleteCount,
    sportsCoached: user.coachProfile.sportsCoached,
  };
  const isAthlete = roles.includes('ATHLETE');
  const isCoach = roles.includes('COACH');
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roles,
    createdAt: user.createdAt.toISOString(),
    // Complete once every role the account has has answered its block.
    onboardingComplete:
      (!isAthlete || athleteProfile !== null) && (!isCoach || coachProfile !== null),
    athleteProfile,
    coachProfile,
    coachCode: isCoach ? user.coachCode : null,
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

  /** Stores onboarding answers (and name) for whichever roles the account has. */
  async completeOnboarding(userId: string, input: OnboardingInput): Promise<UserProfile> {
    const user = await usersRepository.findById(userId);
    if (!user) throw unauthorized();
    const roles = user.roles.map(({ role }) => role);
    const isAthlete = roles.includes('ATHLETE');
    const isCoach = roles.includes('COACH');

    if (isAthlete && !input.athlete) {
      throw badRequest('ATHLETE_PROFILE_REQUIRED', 'Answer the athlete questions');
    }
    if (isCoach && !input.coach) {
      throw badRequest('COACH_PROFILE_REQUIRED', 'Answer the coach questions');
    }

    const athlete =
      isAthlete && input.athlete
        ? {
            experience: input.athlete.experience,
            primarySport: input.athlete.primarySport,
            otherSport:
              input.athlete.primarySport === 'OTHER' ? (input.athlete.otherSport ?? null) : null,
          }
        : undefined;
    const coach =
      isCoach && input.coach
        ? { athleteCount: input.coach.athleteCount, sportsCoached: input.coach.sportsCoached }
        : undefined;
    const coachCode = isCoach && !user.coachCode ? await this.uniqueCoachCode() : undefined;

    const updated = await usersRepository.saveOnboarding({
      userId,
      name: input.name,
      athlete,
      coach,
      coachCode,
    });
    return toUserProfile(updated);
  },

  /** A coach code not already taken. Collisions are astronomically unlikely but checked anyway. */
  async uniqueCoachCode(): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = generateCoachCode();
      if (!(await usersRepository.findByCoachCode(code))) return code;
    }
    throw conflict('COACH_CODE_UNAVAILABLE', 'Could not allocate a coach code');
  },
};
