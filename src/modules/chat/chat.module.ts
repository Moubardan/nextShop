import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatRoom } from './chat-room.entity';
import { ChatMessage } from './chat-message.entity';
import { CallHistory } from './call-history.entity';
import { ChatService } from './chat.service';
import { CallHistoryService } from './call-history.service';
import { ChatController } from './chat.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ChatRoom, ChatMessage, CallHistory])],
  providers: [ChatService, CallHistoryService],
  controllers: [ChatController],
  exports: [ChatService, CallHistoryService],
})
export class ChatModule {}
