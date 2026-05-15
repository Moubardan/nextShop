import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('orders')
export class OrderOrmEntity {
  @PrimaryColumn()
  id!: string;

  @Column('decimal')
  amount!: number;

  @Column({ default: false })
  paid!: boolean;

  @Column({ nullable: true })
  userId?: string;
}
