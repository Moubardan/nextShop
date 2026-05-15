import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('chat_rooms')
export class ChatRoom {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column({ type: 'varchar', default: 'dm' })
  type!: 'dm' | 'group';

  @Column({ type: 'simple-json' })
  memberIds!: string[];
}
