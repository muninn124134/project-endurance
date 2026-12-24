import { ApiError, GoogleGenAI } from '@google/genai';
import { AiProviderError, type PlanAiProvider } from './provider';

const REQUEST_TIMEOUT_MS = 90_000;

export function createGeminiProvider(apiKey: string, model: string): PlanAiProvider {
  const ai = new GoogleGenAI({ apiKey });

  return {
    async generateJson({ system, prompt, jsonSchema }) {
      let text: string | undefined;
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction: system,
            responseMimeType: 'application/json',
            responseJsonSchema: jsonSchema,
            temperature: 0.4,
            httpOptions: { timeout: REQUEST_TIMEOUT_MS },
          },
        });
        text = response.text;
      } catch (error) {
        const status = error instanceof ApiError ? error.status : undefined;
        if (status === 429) throw new AiProviderError('RATE_LIMITED', 'Gemini rate limit reached');
        if (status === 503) throw new AiProviderError('OVERLOADED', 'Gemini is overloaded');
        throw new AiProviderError('FAILED', `Gemini request failed (${status ?? 'network'})`);
      }

      try {
        // A truncated answer (output limit reached) fails here too.
        return JSON.parse(text ?? '');
      } catch {
        throw new AiProviderError('INVALID_OUTPUT', 'Gemini did not return valid JSON');
      }
    },
  };
}
