import { Controller, Get, Post, Body, Param, UseGuards, Request } from '@nestjs/common';
import { MessagesService } from './messages.service';
import { JwtAuthGuard } from '../common/jwt-auth.guard';

@Controller('messages')
@UseGuards(JwtAuthGuard)
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Post()
  create(@Body() createMessageDto: { content: string; receiverId: string }, @Request() req) {
    return this.messagesService.create(createMessageDto, req.user.userId);
  }

  @Get('conversations')
  getConversations(@Request() req) {
    return this.messagesService.getUserConversations(req.user.userId);
  }

  @Get('thread/:otherUserId')
  getConversationThread(@Param('otherUserId') otherUserId: string, @Request() req) {
    return this.messagesService.findConversation(req.user.userId, otherUserId);
  }
}
