import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { MoreThan, Repository } from 'typeorm';
import {
  AI_ERROR,
  CHAT_MAX_HISTORY_MESSAGES,
  CHAT_MAX_OUTPUT_TOKENS,
} from './ai.constants';
import { AiException } from './ai-errors';
import { AiService } from './ai.service';
import { SendMessageDto } from './dto/send-message.dto';
import { Conversation } from './entities/conversation.entity';
import { ChatMessage } from './entities/message.entity';
import type { ChatRole } from './entities/message.entity';
import { CHAT_SYSTEM_PROMPT } from './prompts/system-prompt';

export interface ChatMessageDto {
  id: string;
  role: ChatRole;
  content: string;
  complete: boolean;
  createdAt: string;
}

export interface SendResult {
  conversationId: string;
  userMessage: ChatMessageDto;
  assistantMessage: ChatMessageDto | null;
}

export interface ChatHistory {
  conversationId: string;
  messages: ChatMessageDto[];
}

export interface StreamHandlers {
  onStart?: (payload: {
    conversationId: string;
    userMessage: ChatMessageDto;
  }) => void;
  onDelta?: (chunk: string) => void;
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  /** One in-flight answer per conversation: the Gemini chain is stateful. */
  private readonly busy = new Set<string>();

  constructor(
    @InjectRepository(Conversation)
    private readonly conversations: Repository<Conversation>,
    @InjectRepository(ChatMessage)
    private readonly messages: Repository<ChatMessage>,
    private readonly aiService: AiService,
  ) {}

  async history(conversationId: string): Promise<ChatHistory> {
    const conversation = await this.conversations.findOne({
      where: { id: conversationId },
    });

    if (!conversation) {
      throw new AiException(
        404,
        AI_ERROR.CONVERSATION_NOT_FOUND,
        'Conversation not found.',
      );
    }

    const messages = await this.messages.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });

    return { conversationId, messages: messages.map(toMessageDto) };
  }

  send(dto: SendMessageDto): Promise<SendResult> {
    return this.handle(dto);
  }

  sendStream(
    dto: SendMessageDto,
    handlers: StreamHandlers,
    signal?: AbortSignal,
  ): Promise<SendResult> {
    return this.handle(dto, handlers, signal);
  }

  private async handle(
    dto: SendMessageDto,
    handlers: StreamHandlers = {},
    signal?: AbortSignal,
  ): Promise<SendResult> {
    const existingUser = await this.messages.findOne({
      where: { clientMessageId: dto.clientMessageId },
    });

    if (existingUser) {
      const answered = await this.findAnswer(existingUser);

      if (answered) {
        handlers.onStart?.({
          conversationId: existingUser.conversationId,
          userMessage: toMessageDto(existingUser),
        });
        handlers.onDelta?.(answered.content);

        return {
          conversationId: existingUser.conversationId,
          userMessage: toMessageDto(existingUser),
          assistantMessage: toMessageDto(answered),
        };
      }
    }

    const conversation = await this.resolveConversation(
      existingUser?.conversationId ?? dto.conversationId,
    );

    if (this.busy.has(conversation.id)) {
      throw new AiException(
        409,
        AI_ERROR.CHAT_BUSY,
        'Previous answer is still being generated.',
      );
    }

    this.busy.add(conversation.id);

    try {
      const userMessage =
        existingUser ?? (await this.saveUserMessage(conversation.id, dto));

      handlers.onStart?.({
        conversationId: conversation.id,
        userMessage: toMessageDto(userMessage),
      });

      const previousInteractionId = await this.prepareChain(conversation);

      // On failure the user message stays stored: the client retries with the
      // same clientMessageId and generation resumes from that point.
      const result = await this.aiService.chatStream(
        dto.message,
        {
          systemInstruction: CHAT_SYSTEM_PROMPT,
          maxOutputTokens: CHAT_MAX_OUTPUT_TOKENS,
          previousInteractionId,
        },
        handlers.onDelta ?? (() => undefined),
        signal,
      );

      if (signal?.aborted && !result.text.trim()) {
        return {
          conversationId: conversation.id,
          userMessage: toMessageDto(userMessage),
          assistantMessage: null,
        };
      }

      const assistantMessage = await this.messages.save(
        this.messages.create({
          id: randomUUID(),
          conversationId: conversation.id,
          role: 'assistant',
          content: result.text,
          clientMessageId: null,
          complete: !signal?.aborted,
        }),
      );

      conversation.lastInteractionId =
        result.interactionId ?? previousInteractionId ?? null;
      await this.conversations.save(conversation);

      return {
        conversationId: conversation.id,
        userMessage: toMessageDto(userMessage),
        assistantMessage: toMessageDto(assistantMessage),
      };
    } finally {
      this.busy.delete(conversation.id);
    }
  }

  private async saveUserMessage(
    conversationId: string,
    dto: SendMessageDto,
  ): Promise<ChatMessage> {
    try {
      return await this.messages.save(
        this.messages.create({
          id: randomUUID(),
          conversationId,
          role: 'user',
          content: dto.message,
          clientMessageId: dto.clientMessageId,
        }),
      );
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new AiException(
          409,
          AI_ERROR.CHAT_BUSY,
          'This message is already being processed.',
        );
      }

      throw error;
    }
  }

  private async findAnswer(message: ChatMessage): Promise<ChatMessage | null> {
    return this.messages.findOne({
      where: {
        conversationId: message.conversationId,
        role: 'assistant',
        createdAt: MoreThan(message.createdAt),
      },
      order: { createdAt: 'ASC' },
    });
  }

  private async resolveConversation(
    conversationId?: string,
  ): Promise<Conversation> {
    if (conversationId) {
      const existing = await this.conversations.findOne({
        where: { id: conversationId },
      });

      if (existing) {
        return existing;
      }

      throw new AiException(
        404,
        AI_ERROR.CONVERSATION_NOT_FOUND,
        'Conversation not found.',
      );
    }

    return this.conversations.save(
      this.conversations.create({
        id: randomUUID(),
        lastInteractionId: null,
      }),
    );
  }

  /**
   * Returns the interaction id to continue from. Resets the Gemini chain once
   * the dialogue grows past the history cap: stored messages stay for the UI,
   * the model simply starts with a clean context.
   */
  private async prepareChain(
    conversation: Conversation,
  ): Promise<string | null> {
    if (!conversation.lastInteractionId) {
      return null;
    }

    const stored = await this.messages.count({
      where: { conversationId: conversation.id },
    });

    if (stored >= CHAT_MAX_HISTORY_MESSAGES) {
      this.logger.log(
        `Resetting Gemini chain for conversation=${conversation.id} after ${stored} messages`,
      );
      conversation.lastInteractionId = null;

      return null;
    }

    return conversation.lastInteractionId;
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      (error as { code?: unknown }).code === '23505'
    );
  }
}

function toMessageDto(message: ChatMessage): ChatMessageDto {
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    complete: message.complete,
    createdAt: message.createdAt.toISOString(),
  };
}
