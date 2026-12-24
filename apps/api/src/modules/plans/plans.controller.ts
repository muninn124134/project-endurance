import type { Request, Response } from 'express';
import { z } from 'zod';
import { unauthorized } from '../../errors/app-error';
import type { PlansService } from './plans.service';

const userId = (req: Request) => {
  if (!req.auth) throw unauthorized();
  return req.auth.userId;
};
const idParam = (req: Request) => z.uuid().parse(req.params.id);

export const createPlansController = (service: PlansService) => ({
  async state(req: Request, res: Response) {
    res.json({ data: { plan: await service.getState(userId(req)) } });
  },

  async generate(req: Request, res: Response) {
    res.status(201).json({ data: { draft: await service.generate(userId(req), req.body) } });
  },

  async generateNextBlock(req: Request, res: Response) {
    const draft = await service.generateNextBlock(userId(req), idParam(req), req.body);
    res.status(201).json({ data: { draft } });
  },

  async saveDraft(req: Request, res: Response) {
    res.json({ data: { plan: await service.saveDraft(userId(req), idParam(req)) } });
  },

  async discardDraft(req: Request, res: Response) {
    await service.discardDraft(userId(req), idParam(req));
    res.status(204).end();
  },

  async deleteCycle(req: Request, res: Response) {
    await service.deleteCycle(userId(req), idParam(req));
    res.status(204).end();
  },

  async deleteBlock(req: Request, res: Response) {
    await service.deleteBlock(userId(req), idParam(req));
    res.status(204).end();
  },
});
