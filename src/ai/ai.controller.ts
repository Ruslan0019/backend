import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { AiThrottleGuard } from './ai-throttle.guard';
import { AiValidationFilter } from './ai-validation.filter';
import { AiException } from './ai-errors';
import { AiService } from './ai.service';
import type { GeminiAnswer } from './ai.service';
import { ChatService } from './chat.service';
import type { ChatHistory, SendResult } from './chat.service';
import { ReviewCodeDto } from './dto/review-code.dto';
import { SendMessageDto } from './dto/send-message.dto';

@Controller('ai')
@UseFilters(AiValidationFilter)
export class AiController {
  constructor(
    private readonly aiService: AiService,
    private readonly chatService: ChatService,
  ) {}

  @Get('ping')
  ping(): Promise<GeminiAnswer> {
    return this.aiService.ping();
  }

  @Post('review')
  review(@Body() dto: ReviewCodeDto): Promise<GeminiAnswer> {
    return this.aiService.review(dto.code);
  }

  @Post('chat')
  @UseGuards(AiThrottleGuard)
  send(@Body() dto: SendMessageDto): Promise<SendResult> {
    return this.chatService.send(dto);
  }

  @Get('chat/:conversationId')
  history(
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
  ): Promise<ChatHistory> {
    return this.chatService.history(conversationId);
  }

  /**
   * Server-sent events for one answer. The HTTP status is fixed as soon as
   * headers are written, so every failure after that point is an `error` event.
   */
  @Post('chat/stream')
  @UseGuards(AiThrottleGuard)
  async stream(
    @Body() dto: SendMessageDto,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    // Keep the headers already set by plugins (CORS, helmet): writing raw
    // response headers bypasses Fastify's reply headers otherwise.
    const headers = reply.getHeaders() as Record<
      string,
      string | number | string[]
    >;
    reply.hijack();

    const raw = reply.raw;
    const abort = new AbortController();
    const onClose = () => abort.abort();

    raw.on('close', onClose);
    raw.writeHead(200, {
      ...headers,
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    const write = (event: unknown) => {
      if (!raw.writableEnded) {
        raw.write(`data: ${JSON.stringify(event)}\n\n`);
      }
    };

    try {
      const result = await this.chatService.sendStream(
        dto,
        {
          onStart: (payload) => write({ type: 'meta', ...payload }),
          onDelta: (text) => write({ type: 'delta', text }),
        },
        abort.signal,
      );

      if (result.assistantMessage) {
        write({ type: 'done', assistantMessage: result.assistantMessage });
      }
    } catch (error) {
      if (!abort.signal.aborted) {
        write(
          error instanceof AiException
            ? error.toEvent()
            : {
                type: 'error',
                statusCode: 502,
                code: 'AI_UPSTREAM_FAILED',
                message: 'Unexpected error.',
              },
        );
      }
    } finally {
      raw.off('close', onClose);

      if (!raw.writableEnded) {
        raw.end();
      }
    }
  }
}
