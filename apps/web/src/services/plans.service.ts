import type {
  NextBlockRequest,
  PlanDraftSummary,
  PlanRequestInput,
  PlanState,
} from '@endurance/shared';
import { apiRequest } from './api-client';

const post = <T>(path: string, body?: unknown) =>
  apiRequest<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });

export const plansService = {
  state: () => apiRequest<{ plan: PlanState }>('/plans').then((d) => d.plan),

  generate: (input: PlanRequestInput) =>
    post<{ draft: PlanDraftSummary }>('/plans/generate', input).then((d) => d.draft),

  generateNextBlock: (cycleId: string, input: NextBlockRequest) =>
    post<{ draft: PlanDraftSummary }>(`/plans/cycles/${cycleId}/next-block`, input).then(
      (d) => d.draft,
    ),

  // Only the id travels: the plan itself stays on the server.
  saveDraft: (draftId: string) => post<{ plan: PlanState }>(`/plans/drafts/${draftId}/save`),
  discardDraft: (draftId: string) => post<void>(`/plans/drafts/${draftId}/discard`),

  deleteCycle: (id: string) => apiRequest<void>(`/plans/cycles/${id}`, { method: 'DELETE' }),
  deleteBlock: (id: string) => apiRequest<void>(`/plans/blocks/${id}`, { method: 'DELETE' }),
};
