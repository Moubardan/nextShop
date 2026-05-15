import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

@Entity('call_history')
export class CallHistory {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column()
  roomId!: string;

  @Column()
  initiatorUserId!: string;

  @Column()
  receiverUserId!: string;

  @Column({ type: 'varchar', default: 'video' })
  callType!: 'audio' | 'video';

  @CreateDateColumn()
  startedAt!: Date;

  @Column({ type: 'timestamp', nullable: true })
  answeredAt!: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  endedAt!: Date | null;

  @Column({ type: 'int', nullable: true })
  durationSeconds!: number | null;

  @Column({ type: 'varchar', default: 'missed' })
  outcome!: 'answered' | 'missed' | 'rejected';
}
