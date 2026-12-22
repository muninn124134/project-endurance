import type { Request, Response } from 'express';
import { badRequest, unauthorized } from '../../errors/app-error';
import { coachingService } from './coaching.service';

const requireId = (value: unknown): string => {
  if (typeof value !== 'string' || value.length === 0) {
    throw badRequest('INVALID_ID', 'Invalid id');
  }
  return value;
};

export const coachingController = {
  async link(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    const coach = await coachingService.linkByCode(req.auth.userId, req.body.code);
    res.status(201).json({ data: { coach } });
  },

  async myCoaches(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    res.json({ data: { coaches: await coachingService.listCoaches(req.auth.userId) } });
  },

  async myAthletes(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    res.json({ data: { athletes: await coachingService.listAthletes(req.auth.userId) } });
  },

  async removeCoach(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    await coachingService.unlink(requireId(req.params.coachId), req.auth.userId);
    res.status(204).end();
  },

  async removeAthlete(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    await coachingService.unlink(req.auth.userId, requireId(req.params.athleteId));
    res.status(204).end();
  },
};
