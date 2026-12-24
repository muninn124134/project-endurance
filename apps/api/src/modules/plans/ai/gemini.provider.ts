import { ApiError, FinishReason, GoogleGenAI } from '@google/genai';
import { AiProviderError, type PlanAiProvider } from './provider';

const REQUEST_TIMEOUT_MS = 90_000;

export function createGeminiProvider(apiKey: string, model: string): PlanAiProvider {
  const ai = new GoogleGenAI({ apiKey });

  return {
    async generateJson({ system, prompt, jsonSchema }) {
      let text: string | undefined;
      let truncated: boolean;
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction: system,
            responseMimeType: 'application/json',
            responseJsonSchema: jsonSchema,
            temperature: 0.4,
            // One attempt only: the free tier allows 20 requests a day for the whole app,
            // so a failed generation must cost one request, not several.
            httpOptions: { timeout: REQUEST_TIMEOUT_MS, retryOptions: { attempts: 1 } },
          },
        });
        text = response.text;
        truncated = response.candidates?.[0]?.finishReason === FinishReason.MAX_TOKENS;
      } catch (error) {
        const status = error instanceof ApiError ? error.status : undefined;
        if (status === 429) {
          // The quota id in the error text tells the per-minute limit from the daily one.
          // Anything that is not clearly per-minute is treated as the daily quota.
          throw /per.?minute/i.test(error instanceof Error ? error.message : '')
            ? new AiProviderError('RATE_LIMITED', 'Gemini per-minute limit reached')
            : new AiProviderError('QUOTA_EXHAUSTED', 'Gemini daily quota used up');
        }
        if (status === 503) throw new AiProviderError('OVERLOADED', 'Gemini is overloaded');
        throw new AiProviderError('FAILED', `Gemini request failed (${status ?? 'network'})`);
      }

      if (truncated) throw new AiProviderError('TRUNCATED', 'Gemini answer hit the output limit');
      try {
        return JSON.parse(text ?? '');
      } catch {
        throw new AiProviderError('INVALID_OUTPUT', 'Gemini did not return valid JSON');
      }
    },
  };
}
