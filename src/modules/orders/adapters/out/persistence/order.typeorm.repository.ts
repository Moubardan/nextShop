import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OrderRepository } from '../../../domain/ports/out/order.repository';
import { Order } from '../../../domain/entities/order.entity';
import { OrderId } from '../../../domain/value-objects/order-id.vo';
import { OrderOrmEntity } from './order.orm-entity';

@Injectable()
export class OrderTypeOrmRepository implements OrderRepository {
  constructor(
    @InjectRepository(OrderOrmEntity)
    private readonly repo: Repository<OrderOrmEntity>,
  ) {}

  async findById(id: string): Promise<Order | undefined> {
    const ormOrder = await this.repo.findOne({ where: { id } });
    if (!ormOrder) return undefined;
    return new Order(
      new OrderId(ormOrder.id),
      Number(ormOrder.amount),
      ormOrder.paid,
      ormOrder.userId
    );
  }

  async save(order: Order): Promise<void> {
    const ormOrder = this.repo.create({
      id: order.id.getValue(),
      amount: order.amount,
      paid: order.paid,
      userId: order.userId,
    });
    await this.repo.save(ormOrder);
  }
  async remove(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
