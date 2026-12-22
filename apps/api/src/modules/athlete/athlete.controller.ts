import type { Request, Response } from 'express';
import { unauthorized } from '../../errors/app-error';
import { usersService } from '../users/users.service';

export const athleteController = {
  async completeOnboarding(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    const user = await usersService.completeOnboarding(req.auth.userId, req.body);
    res.json({ data: { user } });
  },
};
