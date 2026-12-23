import {
  totalWorkoutMinutes,
  type WorkoutItem,
  type WorkoutTemplate,
  type WorkoutTemplateInput,
} from '@endurance/shared';
import { notFound } from '../../errors/app-error';
import { templatesRepository, type TemplateUpdate } from './templates.repository';

type TemplateRow = NonNullable<Awaited<ReturnType<typeof templatesRepository.updateOwned>>>;

const toTemplate = (row: TemplateRow): WorkoutTemplate => ({
  id: row.id,
  title: row.title,
  sport: row.sport,
  durationMinutes: row.durationMinutes,
  structure: (row.structure as WorkoutItem[] | null) ?? null,
  coachMessage: row.coachMessage,
});

const toFields = (input: WorkoutTemplateInput): TemplateUpdate => ({
  title: input.title,
  sport: input.sport,
  durationMinutes: input.structure
    ? totalWorkoutMinutes(input.structure) || null
    : (input.durationMinutes ?? null),
  structure: input.structure ?? null,
  coachMessage: input.coachMessage || null,
});

export const templatesService = {
  async list(coachId: string): Promise<WorkoutTemplate[]> {
    return (await templatesRepository.listForCoach(coachId)).map(toTemplate);
  },

  async create(coachId: string, input: WorkoutTemplateInput): Promise<WorkoutTemplate> {
    return toTemplate(await templatesRepository.create({ coachId, ...toFields(input) }));
  },

  async update(coachId: string, id: string, input: WorkoutTemplateInput): Promise<WorkoutTemplate> {
    const row = await templatesRepository.updateOwned(id, coachId, toFields(input));
    if (!row) throw notFound('TEMPLATE_NOT_FOUND', 'Template not found');
    return toTemplate(row);
  },

  async remove(coachId: string, id: string): Promise<void> {
    const { count } = await templatesRepository.deleteOwned(id, coachId);
    if (count === 0) throw notFound('TEMPLATE_NOT_FOUND', 'Template not found');
  },
};
