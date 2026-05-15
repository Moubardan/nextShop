import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChatRoom } from './chat-room.entity';
import { ChatMessage } from './chat-message.entity';

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(ChatRoom)
    private readonly roomRepo: Repository<ChatRoom>,
    @InjectRepository(ChatMessage)
    private readonly messageRepo: Repository<ChatMessage>,
  ) {}

  async createRoom(name: string, type: 'dm' | 'group', memberIds: string[]): Promise<ChatRoom> {
    const room = this.roomRepo.create({ name, type, memberIds });
    return this.roomRepo.save(room);
  }

  async findRoomsByUserId(userId: string): Promise<ChatRoom[]> {
    const all = await this.roomRepo.find();
    return all.filter(r => r.memberIds.includes(userId));
  }

  async findById(id: string): Promise<ChatRoom | null> {
    return this.roomRepo.findOneBy({ id });
  }

  async findDmRoom(userId1: string, userId2: string): Promise<ChatRoom | null> {
    const all = await this.roomRepo.find({ where: { type: 'dm' } });
    return all.find(r =>
      r.memberIds.includes(userId1) && r.memberIds.includes(userId2) && r.memberIds.length === 2
    ) ?? null;
  }

  async addMembers(roomId: string, newMemberIds: string[]): Promise<ChatRoom | null> {
    const room = await this.roomRepo.findOneBy({ id: roomId });
    if (!room) return null;
    const merged = Array.from(new Set([...room.memberIds, ...newMemberIds]));
    room.memberIds = merged;
    return this.roomRepo.save(room);
  }

  async saveMessage(roomId: string, fromUserId: string, text: string): Promise<ChatMessage> {
    const msg = this.messageRepo.create({ roomId, fromUserId, text, deletedAt: null, deletedBy: null, readBy: [fromUserId] });
    return this.messageRepo.save(msg);
  }

  async getMessages(roomId: string, limit = 50): Promise<ChatMessage[]> {
    return this.messageRepo.find({
      where: { roomId },
      order: { createdAt: 'ASC' },
      take: limit,
    });
  }

  async deleteMessage(messageId: string, actorUserId: string): Promise<ChatMessage | null> {
    const message = await this.messageRepo.findOneBy({ id: messageId });
    if (!message || message.deletedAt || message.fromUserId !== actorUserId) {
      return null;
    }

    message.deletedAt = new Date();
    message.deletedBy = actorUserId;
    message.text = '';
    return this.messageRepo.save(message);
  }

  async markMessagesRead(roomId: string, userId: string): Promise<string[]> {
    const messages = await this.messageRepo.find({ where: { roomId } });
    const toUpdate = messages.filter(
      (m) => !m.deletedAt && m.fromUserId !== userId && !(m.readBy ?? []).includes(userId),
    );
    if (toUpdate.length === 0) return [];
    for (const msg of toUpdate) {
      msg.readBy = [...(msg.readBy ?? []), userId];
    }
    await this.messageRepo.save(toUpdate);
    return toUpdate.map((m) => m.id);
  }

  async deleteAllMessagesInRoom(roomId: string, actorUserId: string): Promise<boolean> {
    const room = await this.roomRepo.findOneBy({ id: roomId });
    if (!room || !room.memberIds.includes(actorUserId)) {
      return false;
    }

    const messages = await this.messageRepo.find({ where: { roomId } });
    if (messages.length === 0) {
      return true;
    }

    const deletedAt = new Date();
    for (const message of messages) {
      if (!message.deletedAt) {
        message.deletedAt = deletedAt;
        message.deletedBy = actorUserId;
        message.text = '';
      }
    }

    await this.messageRepo.save(messages);
    return true;
  }
}
