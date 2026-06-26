import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MessagesService {
  constructor(private prisma: PrismaService) {}

  async create(createMessageDto: { content: string; receiverId: string }, senderId: string) {
    return this.prisma.message.create({
      data: {
        content: createMessageDto.content,
        receiverId: createMessageDto.receiverId,
        senderId,
      },
    });
  }

  async findConversation(userId1: string, userId2: string) {
    return this.prisma.message.findMany({
      where: {
        OR: [
          { senderId: userId1, receiverId: userId2 },
          { senderId: userId2, receiverId: userId1 },
        ],
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async getUserConversations(userId: string) {
    // Basic implementation: get all unique users the current user has messaged or received messages from
    const sent = await this.prisma.message.findMany({
      where: { senderId: userId },
      select: { receiverId: true },
      distinct: ['receiverId'],
    });
    const received = await this.prisma.message.findMany({
      where: { receiverId: userId },
      select: { senderId: true },
      distinct: ['senderId'],
    });

    const userIds = new Set([
      ...sent.map(m => m.receiverId),
      ...received.map(m => m.senderId),
    ]);

    return this.prisma.user.findMany({
      where: { id: { in: Array.from(userIds) } },
      select: { id: true, name: true, email: true, role: true },
    });
  }
}
