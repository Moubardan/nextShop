import { Injectable } from '@nestjs/common';
import { OrderRepository } from '../../../domain/ports/out/order.repository';
import { Order } from '../../../domain/entities/order.entity';
import { OrderId } from '../../../domain/value-objects/order-id.vo';

@Injectable()
export class OrderInMemoryRepository implements OrderRepository {
  private orders = new Map<string, Order>();

  async findById(id: string): Promise<Order | undefined> {
    return this.orders.get(id);
  }

  async save(order: Order): Promise<void> {
    this.orders.set(order.id.getValue(), order);
  }

  // For demo: seed an order
  seed(order: Order) {
    this.orders.set(order.id.getValue(), order);
  }
}
