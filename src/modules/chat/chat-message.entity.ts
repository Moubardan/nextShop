import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index, DeleteDateColumn } from 'typeorm';

@Entity('chat_messages')
export class ChatMessage {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column()
  roomId!: string;

  @Column()
  fromUserId!: string;

  @Column({ type: 'text' })
  text!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @Column({ type: 'varchar', nullable: true })
  deletedBy!: string | null;

  @DeleteDateColumn({ nullable: true })
  deletedAt!: Date | null;

  @Column({ type: 'simple-json', default: '[]' })
  readBy!: string[];
}
