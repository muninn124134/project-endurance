import type { WorkoutTemplate, WorkoutTemplateInput } from '@endurance/shared';
import { apiRequest } from './api-client';

export const templatesService = {
  list: () => apiRequest<{ templates: WorkoutTemplate[] }>('/templates').then((d) => d.templates),

  create: (input: WorkoutTemplateInput) =>
    apiRequest<{ template: WorkoutTemplate }>('/templates', {
      method: 'POST',
      body: JSON.stringify(input),
    }).then((d) => d.template),

  update: (id: string, input: WorkoutTemplateInput) =>
    apiRequest<{ template: WorkoutTemplate }>(`/templates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }).then((d) => d.template),

  remove: (id: string) => apiRequest<void>(`/templates/${id}`, { method: 'DELETE' }),
};
