import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiController } from './ai.controller';
import { AiThrottleGuard } from './ai-throttle.guard';
import { geminiClientProvider, geminiModelProvider } from './ai.provider';
import { AiService } from './ai.service';
import { ChatService } from './chat.service';
import { Conversation } from './entities/conversation.entity';
import { ChatMessage } from './entities/message.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Conversation, ChatMessage])],
  controllers: [AiController],
  providers: [
    geminiClientProvider,
    geminiModelProvider,
    AiThrottleGuard,
    AiService,
    ChatService,
  ],
  exports: [AiService],
})
export class AiModule {}
