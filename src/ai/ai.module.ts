import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { geminiClientProvider, geminiModelProvider } from './ai.provider';
import { AiService } from './ai.service';

@Module({
  controllers: [AiController],
  providers: [geminiClientProvider, geminiModelProvider, AiService],
  exports: [AiService],
})
export class AiModule {}
