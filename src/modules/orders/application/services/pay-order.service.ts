import { Injectable, Inject, forwardRef, Inject as NestInject } from '@nestjs/common';
import { NotificationsGateway } from '../../../notifications/notifications.gateway';
import { PayOrderUseCase } from '../../domain/ports/in/pay-order.usecase';
import { OrderRepository } from '../../domain/ports/out/order.repository';
import { Order } from '../../domain/entities/order.entity';

@Injectable()
export class PayOrderService implements PayOrderUseCase {
  constructor(
    @Inject('OrderRepository')
    private readonly orderRepo: OrderRepository,
    @NestInject(forwardRef(() => NotificationsGateway))
    private readonly notificationsGateway: NotificationsGateway,
  ) {}

  async execute(orderId: string, paid: boolean = true): Promise<Order> {
    const order = await this.orderRepo.findById(orderId);
    if (!order) throw new Error('Order not found');
    order.pay(paid);
    await this.orderRepo.save(order);
    // Emit real-time notification if userId is present
    if (order.userId) {
      this.notificationsGateway.notifyUser(order.userId, { orderId: orderId, message: paid ? 'Order paid!' : 'Order marked as unpaid!' });
    }
    // Emit a general event for all users to update their UI
    this.notificationsGateway.notifyAll({ orderId: orderId, paid });
    return order;
  }
}
