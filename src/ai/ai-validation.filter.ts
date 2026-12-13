import { ArgumentsHost, BadRequestException, Catch } from '@nestjs/common';
import type { ExceptionFilter } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { AI_ERROR } from './ai.constants';

/**
 * Turns DTO validation failures into the same `{ statusCode, code, message }`
 * shape the rest of the AI API uses.
 */
@Catch(BadRequestException)
export class AiValidationFilter implements ExceptionFilter {
  catch(exception: BadRequestException, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<FastifyReply>();
    const body: unknown = exception.getResponse();
    const rawMessage =
      typeof body === 'object' && body !== null
        ? (body as { message?: unknown }).message
        : body;

    let message = exception.message;

    if (typeof rawMessage === 'string') {
      message = rawMessage;
    } else if (Array.isArray(rawMessage)) {
      message = rawMessage
        .filter((item): item is string => typeof item === 'string')
        .join('; ');
    }

    void response.status(400).send({
      statusCode: 400,
      code: AI_ERROR.VALIDATION_FAILED,
      message,
    });
  }
}
