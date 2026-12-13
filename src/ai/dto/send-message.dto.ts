import { Transform } from 'class-transformer';
import type { TransformFnParams } from 'class-transformer';
import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { CHAT_MAX_INPUT_CHARS } from '../ai.constants';

export class SendMessageDto {
  /** Omit to start a new conversation. */
  @IsOptional()
  @IsUUID()
  conversationId?: string;

  @Transform((params: TransformFnParams): unknown =>
    typeof params.value === 'string' ? params.value.trim() : params.value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(CHAT_MAX_INPUT_CHARS)
  message: string;

  /** Idempotency key: retries with the same value never call the model twice. */
  @IsUUID()
  clientMessageId: string;
}
