import { HttpException } from '@nestjs/common';
import type { AiErrorCode } from './ai.constants';

/**
 * Error carrying a stable machine-readable `code` next to the HTTP status, so
 * the frontend can react to the cause instead of parsing human text.
 */
export class AiException extends HttpException {
  constructor(
    readonly statusCode: number,
    readonly code: AiErrorCode,
    message: string,
  ) {
    super({ statusCode, code, message }, statusCode);
  }

  toEvent(): {
    type: 'error';
    statusCode: number;
    code: AiErrorCode;
    message: string;
  } {
    return {
      type: 'error',
      statusCode: this.statusCode,
      code: this.code,
      message: this.message,
    };
  }
}
