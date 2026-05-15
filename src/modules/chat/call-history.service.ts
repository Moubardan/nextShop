import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { CallHistory } from './call-history.entity';

@Injectable()
export class CallHistoryService {
  constructor(
    @InjectRepository(CallHistory)
    private readonly callHistoryRepo: Repository<CallHistory>,
  ) {}

  async createRecord(
    roomId: string,
    initiatorUserId: string,
    receiverUserId: string,
    callType: 'audio' | 'video',
  ): Promise<CallHistory> {
    const record = this.callHistoryRepo.create({
      roomId,
      initiatorUserId,
      receiverUserId,
      callType,
      outcome: 'missed',
    });
    return this.callHistoryRepo.save(record);
  }

  async markAnswered(roomId: string): Promise<CallHistory | null> {
    const record = await this.callHistoryRepo.findOne({
      where: { roomId, endedAt: IsNull() },
      order: { startedAt: 'DESC' },
    });
    if (!record) return null;

    record.answeredAt = new Date();
    record.outcome = 'answered';
    return this.callHistoryRepo.save(record);
  }

  async endRecord(
    roomId: string,
    outcome: 'answered' | 'missed' | 'rejected',
  ): Promise<CallHistory | null> {
    const record = await this.callHistoryRepo.findOne({
      where: { roomId, endedAt: IsNull() },
      order: { startedAt: 'DESC' },
    });
    if (!record) return null;

    const now = new Date();
    record.endedAt = now;
    record.outcome = outcome;

    if (record.answeredAt) {
      record.durationSeconds = Math.round(
        (now.getTime() - record.answeredAt.getTime()) / 1000,
      );
    }

    return this.callHistoryRepo.save(record);
  }

  async findByRoomId(roomId: string): Promise<CallHistory[]> {
    return this.callHistoryRepo.find({
      where: { roomId },
      order: { startedAt: 'DESC' },
    });
  }
}
