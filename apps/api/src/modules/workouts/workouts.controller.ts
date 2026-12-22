import { workoutRangeSchema } from '@endurance/shared';
import type { Request, Response } from 'express';
import { notFound, unauthorized } from '../../errors/app-error';
import { workoutsService } from './workouts.service';

export const workoutsController = {
  async list(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    const { from, to, athleteId } = workoutRangeSchema.parse(req.query);
    const target = athleteId ?? req.auth.userId;
    res.json({ data: { workouts: await workoutsService.list(req.auth.userId, target, from, to) } });
  },

  async create(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    const workout = await workoutsService.create(req.auth.userId, req.body);
    res.status(201).json({ data: { workout } });
  },

  async update(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    const { id } = req.params;
    if (typeof id !== 'string') throw notFound('WORKOUT_NOT_FOUND', 'Workout not found');
    const workout = await workoutsService.update(req.auth.userId, id, req.body);
    res.json({ data: { workout } });
  },

  async complete(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    const { id } = req.params;
    if (typeof id !== 'string') throw notFound('WORKOUT_NOT_FOUND', 'Workout not found');
    const workout = await workoutsService.complete(req.auth.userId, id, req.body);
    res.json({ data: { workout } });
  },

  async remove(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    const { id } = req.params;
    if (typeof id !== 'string') throw notFound('WORKOUT_NOT_FOUND', 'Workout not found');
    await workoutsService.remove(req.auth.userId, id);
    res.status(204).end();
  },
};
