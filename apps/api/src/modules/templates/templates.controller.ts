import type { Request, Response } from 'express';
import { badRequest, unauthorized } from '../../errors/app-error';
import { templatesService } from './templates.service';

const requireId = (value: unknown): string => {
  if (typeof value !== 'string' || value.length === 0) throw badRequest('INVALID_ID', 'Invalid id');
  return value;
};

export const templatesController = {
  async list(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    res.json({ data: { templates: await templatesService.list(req.auth.userId) } });
  },

  async create(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    const template = await templatesService.create(req.auth.userId, req.body);
    res.status(201).json({ data: { template } });
  },

  async update(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    const template = await templatesService.update(
      req.auth.userId,
      requireId(req.params.id),
      req.body,
    );
    res.json({ data: { template } });
  },

  async remove(req: Request, res: Response) {
    if (!req.auth) throw unauthorized();
    await templatesService.remove(req.auth.userId, requireId(req.params.id));
    res.status(204).end();
  },
};
