import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import { DEFAULT_MODEL, GEMINI_CLIENT, GEMINI_MODEL } from './ai.constants';
import { AI_ERROR } from './ai.constants';
import type { GeminiClientFactory } from './ai.constants';
import { AiException } from './ai-errors';

/**
 * Creates the SDK client on first use, so a missing key only breaks
 * `/api/ai/*` (503) instead of the whole application at startup.
 */
export const geminiClientProvider: Provider = {
  provide: GEMINI_CLIENT,
  inject: [ConfigService],
  useFactory: (config: ConfigService): GeminiClientFactory => {
    let client: GoogleGenAI | undefined;

    return () => {
      const apiKey = config.get<string>('GEMINI_API_KEY')?.trim();

      if (!apiKey) {
        throw new AiException(
          503,
          AI_ERROR.AI_NOT_CONFIGURED,
          'GEMINI_API_KEY is not set. Add it to .env (see .env.example).',
        );
      }

      client ??= new GoogleGenAI({ apiKey });

      return client;
    };
  },
};

export const geminiModelProvider: Provider = {
  provide: GEMINI_MODEL,
  inject: [ConfigService],
  useFactory: (config: ConfigService): string =>
    config.get<string>('GEMINI_MODEL')?.trim() || DEFAULT_MODEL,
};
