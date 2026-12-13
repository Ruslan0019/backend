import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  AI_ERROR,
  DEFAULT_MAX_OUTPUT_TOKENS,
  GEMINI_CLIENT,
  GEMINI_MODEL,
  GEMINI_TIMEOUT_MS,
} from './ai.constants';
import type { GeminiClientFactory } from './ai.constants';
import { AiException } from './ai-errors';

export interface GeminiAnswer {
  model: string;
  text: string;
}

export interface ChatResult {
  text: string;
  interactionId: string | null;
}

export interface GenerateOptions {
  systemInstruction?: string;
  maxOutputTokens?: number;
  /** Continues a server-side Gemini conversation chain. */
  previousInteractionId?: string | null;
}

/**
 * Narrow view of the SDK surface we use. Keeps the generated SDK types (large,
 * snake_case unions) out of our services while staying type safe at the edges.
 */
interface InteractionsClient {
  create(
    params: Record<string, unknown>,
    options: { timeout_ms?: number; signal?: AbortSignal },
  ): Promise<unknown>;
}

interface InteractionLike {
  id?: string;
  output_text?: string;
}

interface StreamEventLike {
  event_type?: string;
  delta?: { type?: string; text?: string };
  interaction?: { id?: string };
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    @Inject(GEMINI_CLIENT) private readonly getClient: GeminiClientFactory,
    @Inject(GEMINI_MODEL) private readonly model: string,
  ) {}

  /** A minimal "hello" call: model + input only. */
  ping(): Promise<GeminiAnswer> {
    return this.generate('Привет! Представься одним предложением.');
  }

  /** The same call with a system prompt, as in the course example. */
  review(code: string): Promise<GeminiAnswer> {
    return this.generate(`Review this code:\n${code}`, {
      systemInstruction:
        'You are a terse senior code reviewer. Give feedback in one paragraph.',
    });
  }

  async generate(
    input: string,
    options: GenerateOptions = {},
  ): Promise<GeminiAnswer> {
    const { text } = await this.call(input, options);

    return { model: this.model, text };
  }

  /** Single-turn chat completion. Empty output means the prompt was blocked. */
  async chat(
    input: string,
    options: GenerateOptions = {},
  ): Promise<ChatResult> {
    const result = await this.call(input, options);

    if (!result.text.trim()) {
      throw new AiException(
        422,
        AI_ERROR.AI_BLOCKED,
        'The model returned no text for this prompt.',
      );
    }

    return result;
  }

  /**
   * Chat completion streamed as text deltas. On client disconnect the partial
   * text is returned instead of throwing, so the caller can persist it.
   */
  async chatStream(
    input: string,
    options: GenerateOptions,
    onDelta: (chunk: string) => void,
    signal?: AbortSignal,
  ): Promise<ChatResult> {
    const client = this.asInteractionsClient();
    const startedAt = Date.now();
    let text = '';
    let interactionId: string | null = options.previousInteractionId ?? null;

    try {
      const stream = (await client.interactions.create(
        this.buildParams(input, options, true),
        { timeout_ms: GEMINI_TIMEOUT_MS, signal },
      )) as AsyncIterable<StreamEventLike>;

      for await (const event of stream) {
        if (signal?.aborted) {
          break;
        }

        if (event.event_type === 'step.delta' && event.delta?.type === 'text') {
          const chunk = event.delta.text ?? '';

          if (chunk) {
            text += chunk;
            onDelta(chunk);
          }

          continue;
        }

        if (event.event_type === 'interaction.completed') {
          interactionId = event.interaction?.id ?? interactionId;
        }
      }
    } catch (error) {
      if (signal?.aborted) {
        this.logger.warn(
          `Gemini stream aborted by client after ${text.length} chars`,
        );

        return { text, interactionId };
      }

      throw this.mapError(error);
    }

    this.logger.log(
      `Gemini stream ok model=${this.model} chars=${text.length} in ${Date.now() - startedAt}ms`,
    );

    if (!text.trim() && !signal?.aborted) {
      throw new AiException(
        422,
        AI_ERROR.AI_BLOCKED,
        'The model returned no text for this prompt.',
      );
    }

    return { text, interactionId };
  }

  private async call(
    input: string,
    options: GenerateOptions,
  ): Promise<ChatResult> {
    const client = this.asInteractionsClient();
    const startedAt = Date.now();

    try {
      const interaction = (await client.interactions.create(
        this.buildParams(input, options, false),
        { timeout_ms: GEMINI_TIMEOUT_MS },
      )) as InteractionLike;

      const text = interaction.output_text ?? '';

      this.logger.log(
        `Gemini ok model=${this.model} chars=${text.length} in ${Date.now() - startedAt}ms`,
      );

      return {
        text,
        interactionId: interaction.id ?? options.previousInteractionId ?? null,
      };
    } catch (error) {
      throw this.mapError(error);
    }
  }

  private buildParams(
    input: string,
    options: GenerateOptions,
    stream: boolean,
  ): Record<string, unknown> {
    return {
      model: this.model,
      input,
      stream,
      generation_config: {
        max_output_tokens: options.maxOutputTokens ?? DEFAULT_MAX_OUTPUT_TOKENS,
      },
      ...(options.previousInteractionId
        ? { previous_interaction_id: options.previousInteractionId }
        : {}),
      ...(options.systemInstruction
        ? { system_instruction: options.systemInstruction }
        : {}),
    };
  }

  private asInteractionsClient(): { interactions: InteractionsClient } {
    return this.getClient() as unknown as { interactions: InteractionsClient };
  }

  private mapError(error: unknown): AiException {
    if (error instanceof AiException) {
      return error;
    }

    const status = this.statusOf(error);
    const rawMessage = error instanceof Error ? error.message : String(error);

    this.logger.error(
      `Gemini request failed (status=${status ?? 'n/a'}): ${rawMessage}`,
    );

    if (status === 429) {
      return new AiException(
        429,
        AI_ERROR.AI_RATE_LIMITED,
        'Gemini quota exceeded. Try again later.',
      );
    }

    if (status !== undefined && status >= 500) {
      return new AiException(
        502,
        AI_ERROR.AI_UPSTREAM_FAILED,
        'Gemini service is unavailable.',
      );
    }

    if (/timeout|timed out/i.test(rawMessage)) {
      return new AiException(
        504,
        AI_ERROR.AI_TIMEOUT,
        'Gemini did not answer in time.',
      );
    }

    return new AiException(
      502,
      AI_ERROR.AI_UPSTREAM_FAILED,
      'Gemini request failed.',
    );
  }

  private statusOf(error: unknown): number | undefined {
    if (typeof error !== 'object' || error === null) {
      return undefined;
    }

    const candidate = error as { status?: unknown; code?: unknown };

    if (typeof candidate.status === 'number') {
      return candidate.status;
    }

    if (typeof candidate.code === 'number') {
      return candidate.code;
    }

    return undefined;
  }
}
