import type { LinkedPerson } from '@endurance/shared';
import { badRequest, conflict, notFound } from '../../errors/app-error';
import { usersRepository } from '../users/users.repository';
import { coachingRepository } from './coaching.repository';

export const coachingService = {
  /** The current user (an athlete) links to the coach who owns this code. */
  async linkByCode(athleteId: string, code: string): Promise<LinkedPerson> {
    const coach = await usersRepository.findByCoachCode(code);
    if (!coach) throw notFound('INVALID_COACH_CODE', 'No coach found for that code');
    if (coach.id === athleteId) throw badRequest('CANNOT_LINK_SELF', 'You cannot coach yourself');
    if (await coachingRepository.findLink(coach.id, athleteId)) {
      throw conflict('ALREADY_LINKED', 'You are already linked to this coach');
    }
    await coachingRepository.createLink(coach.id, athleteId);
    return { id: coach.id, name: coach.name, email: coach.email };
  },

  async listCoaches(athleteId: string): Promise<LinkedPerson[]> {
    return (await coachingRepository.listCoaches(athleteId)).map((row) => row.coach);
  },

  async listAthletes(coachId: string): Promise<LinkedPerson[]> {
    return (await coachingRepository.listAthletes(coachId)).map((row) => row.athlete);
  },

  /** Either side can break the link. */
  async unlink(coachId: string, athleteId: string): Promise<void> {
    const { count } = await coachingRepository.deleteLink(coachId, athleteId);
    if (count === 0) throw notFound('LINK_NOT_FOUND', 'No such link');
  },
};
