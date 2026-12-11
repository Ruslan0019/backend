import { Test, TestingModule } from '@nestjs/testing';
import { BadGatewayException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import { CommentsService } from './comments.service';

describe('CommentsService', () => {
  let service: CommentsService;
  let httpService: { get: jest.Mock };

  beforeEach(async () => {
    httpService = { get: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommentsService,
        { provide: HttpService, useValue: httpService },
      ],
    }).compile();

    service = module.get<CommentsService>(CommentsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns comments from the external API', async () => {
    const comments = [{ postId: 1, id: 1, name: 'n', email: 'e', body: 'b' }];
    httpService.get.mockReturnValue(of({ data: comments }));

    await expect(service.getComments()).resolves.toEqual(comments);
    expect(httpService.get).toHaveBeenCalledWith(
      'https://jsonplaceholder.typicode.com/comments',
      { timeout: 10000 },
    );
  });

  it('maps upstream failures to 502 Bad Gateway', async () => {
    httpService.get.mockReturnValue(throwError(() => new Error('boom')));

    await expect(service.getComments()).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });
});
