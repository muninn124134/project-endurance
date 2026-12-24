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
 * Add a vendor by implementing this and registering it in `createPlanAiProvider`.
 */
export interface PlanAiProvider {
  generateJson(request: AiJsonRequest): Promise<unknown>;
}

export type AiFailure = 'RATE_LIMITED' | 'OVERLOADED' | 'INVALID_OUTPUT' | 'FAILED';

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
