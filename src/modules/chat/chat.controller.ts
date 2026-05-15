import { Controller, Get, Query, Param } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ChatService } from './chat.service';
import { CallHistoryService } from './call-history.service';
import { ChatRoom } from './chat-room.entity';
import { CallHistory } from './call-history.entity';

@ApiTags('chat')
@Controller('chat-rooms')
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly callHistoryService: CallHistoryService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get chat rooms for a user' })
  async getRoomsForUser(@Query('userId') userId: string): Promise<ChatRoom[]> {
    if (!userId) return [];
    return this.chatService.findRoomsByUserId(userId);
  }

  @Get(':roomId/call-history')
  @ApiOperation({ summary: 'Get call history for a room' })
  async getCallHistory(@Param('roomId') roomId: string): Promise<CallHistory[]> {
    return this.callHistoryService.findByRoomId(roomId);
  }
}
