import { Test } from '@nestjs/testing';
import {
  AI_ERROR,
  DEFAULT_MODEL,
  GEMINI_CLIENT,
  GEMINI_MODEL,
} from './ai.constants';
import { AiException } from './ai-errors';
import { AiService } from './ai.service';

type CreateParams = Record<string, unknown>;
type CreateResult = { id?: string; output_text: string };

describe('AiService', () => {
  const create = jest.fn<Promise<CreateResult>, [CreateParams]>();
  const getClient = jest.fn(() => ({ interactions: { create } }));

  const build = async (model: string = DEFAULT_MODEL) => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        AiService,
        { provide: GEMINI_CLIENT, useValue: getClient },
        { provide: GEMINI_MODEL, useValue: model },
      ],
    }).compile();

    return moduleRef.get(AiService);
  };

  beforeEach(() => {
    create.mockReset();
    getClient.mockClear();
  });

  it('returns the model answer text', async () => {
    create.mockResolvedValue({ output_text: 'Hi there' });

    await expect((await build()).ping()).resolves.toEqual({
      model: DEFAULT_MODEL,
      text: 'Hi there',
    });
  });

  it('sends the configured model', async () => {
    create.mockResolvedValue({ output_text: 'ok' });

    const answer = await (await build('gemini-3.8-flash')).ping();

    expect(answer.model).toBe('gemini-3.8-flash');
    expect(create.mock.calls[0][0].model).toBe('gemini-3.8-flash');
  });

  it('sends the system instruction when reviewing code', async () => {
    create.mockResolvedValue({ output_text: 'text' });

    await (await build()).review('return a - b');

    const params = create.mock.calls[0][0];
    expect(params.input).toContain('return a - b');
    expect(params.system_instruction).toContain('code reviewer');
  });

  it('continues the chain with previous_interaction_id', async () => {
    create.mockResolvedValue({ id: 'int_2', output_text: 'second' });

    const result = await (
      await build()
    ).chat('second question', {
      previousInteractionId: 'int_1',
    });

    expect(create.mock.calls[0][0].previous_interaction_id).toBe('int_1');
    expect(result).toEqual({ text: 'second', interactionId: 'int_2' });
  });

  it('rejects an empty answer as blocked', async () => {
    create.mockResolvedValue({ output_text: '   ' });

    await expect((await build()).chat('hi')).rejects.toMatchObject({
      statusCode: 422,
      code: AI_ERROR.AI_BLOCKED,
    });
  });

  it('maps rate limits to 429', async () => {
    create.mockRejectedValue({ status: 429 });

    await expect((await build()).chat('hi')).rejects.toMatchObject({
      statusCode: 429,
      code: AI_ERROR.AI_RATE_LIMITED,
    });
  });

  it('maps upstream failures to 502', async () => {
    create.mockRejectedValue(new Error('boom'));

    await expect((await build()).ping()).rejects.toBeInstanceOf(AiException);
  });

  it('maps timeouts to 504', async () => {
    create.mockRejectedValue(new Error('Request timeout'));

    await expect((await build()).chat('hi')).rejects.toMatchObject({
      statusCode: 504,
      code: AI_ERROR.AI_TIMEOUT,
    });
  });

  it('fails with 503 when the API key is missing', async () => {
    getClient.mockImplementationOnce(() => {
      throw new AiException(
        503,
        AI_ERROR.AI_NOT_CONFIGURED,
        'GEMINI_API_KEY is not set',
      );
    });

    await expect((await build()).ping()).rejects.toMatchObject({
      statusCode: 503,
      code: AI_ERROR.AI_NOT_CONFIGURED,
    });
  });

  it('streams text deltas and captures the interaction id', async () => {
    function* events() {
      yield { event_type: 'interaction.created', interaction: { id: 'int_3' } };
      yield { event_type: 'step.delta', delta: { type: 'text', text: 'Hel' } };
      yield { event_type: 'step.delta', delta: { type: 'text', text: 'lo' } };
      yield {
        event_type: 'interaction.completed',
        interaction: { id: 'int_4' },
      };
    }

    create.mockResolvedValue(events() as unknown as CreateResult);

    const chunks: string[] = [];
    const result = await (
      await build()
    ).chatStream('hi', {}, (chunk) => chunks.push(chunk));

    expect(chunks).toEqual(['Hel', 'lo']);
    expect(result).toEqual({ text: 'Hello', interactionId: 'int_4' });
  });

  it('returns partial text when the client disconnects', async () => {
    const abort = new AbortController();

    function* events() {
      yield { event_type: 'step.delta', delta: { type: 'text', text: 'Par' } };
      abort.abort();
      yield { event_type: 'step.delta', delta: { type: 'text', text: 'tial' } };
    }

    create.mockResolvedValue(events() as unknown as CreateResult);

    const result = await (
      await build()
    ).chatStream('hi', {}, () => undefined, abort.signal);

    expect(result.text).toBe('Par');
  });
});
