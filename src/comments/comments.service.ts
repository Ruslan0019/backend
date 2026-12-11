import { BadGatewayException, Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

export interface CommentDto {
  postId: number;
  id: number;
  name: string;
  email: string;
  body: string;
}

@Injectable()
export class CommentsService {
  private readonly commentsUrl =
    'https://jsonplaceholder.typicode.com/comments';

  constructor(private readonly httpService: HttpService) {}

  async getComments(): Promise<CommentDto[]> {
    try {
      const response = await firstValueFrom(
        this.httpService.get<CommentDto[]>(this.commentsUrl, {
          timeout: 10000,
        }),
      );
      return response.data;
    } catch {
      throw new BadGatewayException('Failed to fetch comments');
    }
  }
}
