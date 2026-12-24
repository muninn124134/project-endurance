import { env } from '../../../config/env';
import { createGeminiProvider } from './gemini.provider';

export interface AiJsonRequest {
  system: string;
  prompt: string;
  /** JSON Schema the answer must follow. */
  jsonSchema: unknown;
}

/**
 * The only thing the plan generator needs from an AI vendor: text in, parsed JSON out.
 * One call must cost one provider request: implementations do not retry.
 * Add a vendor by implementing this and registering it in `createPlanAiProvider`.
 */
export interface PlanAiProvider {
  generateJson(request: AiJsonRequest): Promise<unknown>;
}

export type AiFailure =
  /** Too many requests right now (per-minute limit): a later attempt can work. */
  | 'RATE_LIMITED'
  /** The provider's daily quota, shared by the whole app, is used up. */
  | 'QUOTA_EXHAUSTED'
  | 'OVERLOADED'
  /** The answer hit the output limit: the same request can be asked in smaller parts. */
  | 'TRUNCATED'
  | 'INVALID_OUTPUT'
  | 'FAILED';

export class AiProviderError extends Error {
  constructor(
    readonly kind: AiFailure,
    message: string,
  ) {
    super(message);
  }
}

/** The provider selected by configuration, or null when it has no credentials. */
export function createPlanAiProvider(): PlanAiProvider | null {
  switch (env.AI_PROVIDER) {
    case 'gemini':
      return env.GEMINI_API_KEY ? createGeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL) : null;
  }
}
