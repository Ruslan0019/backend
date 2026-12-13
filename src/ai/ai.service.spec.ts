import {
  BadGatewayException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DEFAULT_MODEL, GEMINI_CLIENT, GEMINI_MODEL } from './ai.constants';
import { AiService } from './ai.service';

type CreateParams = Record<string, unknown>;
type CreateResult = { output_text: string };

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

  it('maps upstream failures to 502', async () => {
    create.mockRejectedValue(new Error('boom'));

    await expect((await build()).ping()).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });

  it('fails with 503 when the API key is missing', async () => {
    getClient.mockImplementationOnce(() => {
      throw new ServiceUnavailableException('GEMINI_API_KEY is not set');
    });

    await expect((await build()).ping()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
