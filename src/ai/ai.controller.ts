import { Body, Controller, Get, Post } from '@nestjs/common';
import { AiService } from './ai.service';
import type { GeminiAnswer } from './ai.service';
import { ReviewCodeDto } from './dto/review-code.dto';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('ping')
  ping(): Promise<GeminiAnswer> {
    return this.aiService.ping();
  }

  @Post('review')
  review(@Body() dto: ReviewCodeDto): Promise<GeminiAnswer> {
    return this.aiService.review(dto.code);
  }
}
