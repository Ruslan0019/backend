import {
  BadGatewayException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import {
  DEFAULT_MAX_OUTPUT_TOKENS,
  GEMINI_CLIENT,
  GEMINI_MODEL,
} from './ai.constants';
import type { GeminiClientFactory } from './ai.constants';

export interface GeminiAnswer {
  model: string;
  text: string;
}

export interface GenerateOptions {
  systemInstruction?: string;
  maxOutputTokens?: number;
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
    return this.generate('какая погода в киеве ? ');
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
    const client = this.getClient();
    const maxOutputTokens =
      options.maxOutputTokens ?? DEFAULT_MAX_OUTPUT_TOKENS;

    this.logger.log(
      `Gemini request -> model=${this.model} max_output_tokens=${maxOutputTokens}` +
        (options.systemInstruction
          ? ` system="${options.systemInstruction}"`
          : '') +
        `\n${input}`,
    );

    const startedAt = Date.now();

    try {
      const interaction = await client.interactions.create({
        model: this.model,
        generation_config: { max_output_tokens: maxOutputTokens },
        ...(options.systemInstruction
          ? { system_instruction: options.systemInstruction }
          : {}),
        input,
      });

      const text = interaction.output_text ?? '';

      this.logger.log(
        `Gemini response <- model=${this.model} in ${Date.now() - startedAt}ms\n${text}`,
      );

      return { model: this.model, text };
    } catch (error) {
      this.logger.error(
        `Gemini request failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new BadGatewayException('Gemini API request failed');
    }
  }
}
