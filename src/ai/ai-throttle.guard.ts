import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  AI_ERROR,
  CHAT_THROTTLE_MAX,
  CHAT_THROTTLE_WINDOW_MS,
} from './ai.constants';
import { AiException } from './ai-errors';

/**
 * In-memory per-IP throttle for the chat endpoints. Free-tier Gemini quota is
 * shared by every visitor, so one noisy client must not drain it.
 *
 * Single instance only: move the counters to Postgres before scaling out.
 */
@Injectable()
export class AiThrottleGuard implements CanActivate {
  private readonly hits = new Map<string, number[]>();

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const request = http.getRequest<FastifyRequest>();
    const reply = http.getResponse<FastifyReply>();
    const key = request.ip || 'unknown';
    const now = Date.now();
    const windowStart = now - CHAT_THROTTLE_WINDOW_MS;
    const recent = (this.hits.get(key) ?? []).filter(
      (timestamp) => timestamp > windowStart,
    );

    if (recent.length >= CHAT_THROTTLE_MAX) {
      const retryInSeconds = Math.max(
        1,
        Math.ceil((recent[0] + CHAT_THROTTLE_WINDOW_MS - now) / 1000),
      );

      this.hits.set(key, recent);
      void reply.header('Retry-After', String(retryInSeconds));

      throw new AiException(
        429,
        AI_ERROR.AI_RATE_LIMITED,
        `Too many requests. Retry in ${retryInSeconds}s.`,
      );
    }

    recent.push(now);
    this.hits.set(key, recent);
    this.prune(windowStart);

    return true;
  }

  private prune(windowStart: number): void {
    if (this.hits.size < 500) {
      return;
    }

    for (const [key, timestamps] of this.hits) {
      if (!timestamps.some((timestamp) => timestamp > windowStart)) {
        this.hits.delete(key);
      }
    }
  }
}
