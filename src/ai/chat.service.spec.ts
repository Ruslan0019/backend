import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AI_ERROR } from './ai.constants';
import { AiService } from './ai.service';
import { ChatService } from './chat.service';
import { Conversation } from './entities/conversation.entity';
import { ChatMessage } from './entities/message.entity';
import type { SendMessageDto } from './dto/send-message.dto';

const dto: SendMessageDto = {
  conversationId: '7c1b6c2e-1d5f-4a0a-9f4a-9e5f2f4d8b11',
  message: 'Привет',
  clientMessageId: '0f6c1f0e-2c4b-4e8a-9a1d-6b2c3d4e5f60',
};

const userMessage = {
  id: 'u1',
  conversationId: dto.conversationId,
  role: 'user',
  content: dto.message,
  clientMessageId: dto.clientMessageId,
  complete: true,
  createdAt: new Date('2026-01-01T10:00:00Z'),
} as ChatMessage;

const assistantMessage = {
  id: 'a1',
  conversationId: dto.conversationId,
  role: 'assistant',
  content: 'Здравствуйте',
  clientMessageId: null,
  complete: true,
  createdAt: new Date('2026-01-01T10:00:05Z'),
} as ChatMessage;

describe('ChatService', () => {
  const conversations = {
    findOne: jest.fn(),
    create: jest.fn((value: Partial<Conversation>) => value),
    save: jest.fn((value: Conversation) => Promise.resolve(value)),
  };

  const messages = {
    findOne: jest.fn(),
    find: jest.fn(),
    count: jest.fn(),
    create: jest.fn((value: Partial<ChatMessage>) => value),
    save: jest.fn((value: ChatMessage) => Promise.resolve(value)),
  };

  const ai = { chatStream: jest.fn() };

  const build = async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        ChatService,
        { provide: getRepositoryToken(Conversation), useValue: conversations },
        { provide: getRepositoryToken(ChatMessage), useValue: messages },
        { provide: AiService, useValue: ai },
      ],
    }).compile();

    return moduleRef.get(ChatService);
  };

  beforeEach(() => {
    jest.clearAllMocks();
    messages.save.mockImplementation((value: ChatMessage) =>
      Promise.resolve({
        ...value,
        complete: value.complete ?? true,
        createdAt: new Date(),
      }),
    );
  });

  it('stores both messages and continues the Gemini chain', async () => {
    messages.findOne.mockResolvedValue(null);
    conversations.findOne.mockResolvedValue({
      id: dto.conversationId,
      lastInteractionId: 'int_1',
    });
    messages.count.mockResolvedValue(2);
    ai.chatStream.mockResolvedValue({ text: 'ответ', interactionId: 'int_2' });

    const result = await (await build()).send(dto);

    expect(ai.chatStream).toHaveBeenCalledWith(
      dto.message,
      expect.objectContaining({ previousInteractionId: 'int_1' }),
      expect.any(Function),
      undefined,
    );
    expect(result.assistantMessage?.content).toBe('ответ');
    expect(conversations.save).toHaveBeenCalledWith(
      expect.objectContaining({ lastInteractionId: 'int_2' }),
    );
  });

  it('returns the stored answer for a repeated clientMessageId', async () => {
    messages.findOne
      .mockResolvedValueOnce(userMessage)
      .mockResolvedValueOnce(assistantMessage);

    const onDelta = jest.fn();
    const result = await (await build()).sendStream(dto, { onDelta });

    expect(ai.chatStream).not.toHaveBeenCalled();
    expect(onDelta).toHaveBeenCalledWith('Здравствуйте');
    expect(result.assistantMessage?.id).toBe('a1');
  });

  it('rejects a second answer while the first one is running', async () => {
    messages.findOne.mockResolvedValue(null);
    conversations.findOne.mockResolvedValue({
      id: dto.conversationId,
      lastInteractionId: null,
    });
    messages.count.mockResolvedValue(0);
    ai.chatStream.mockReturnValue(new Promise(() => undefined));

    const service = await build();
    void service.send(dto);

    await expect(service.send(dto)).rejects.toMatchObject({
      statusCode: 409,
      code: AI_ERROR.CHAT_BUSY,
    });
  });

  it('fails with 404 for an unknown conversation', async () => {
    conversations.findOne.mockResolvedValue(null);

    await expect(
      (await build()).history(dto.conversationId ?? ''),
    ).rejects.toMatchObject({
      statusCode: 404,
      code: AI_ERROR.CONVERSATION_NOT_FOUND,
    });
  });
});
