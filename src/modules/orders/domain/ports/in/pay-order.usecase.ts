import { Order } from '../../entities/order.entity';

export interface PayOrderUseCase {
  execute(orderId: string): Promise<Order>;
}
