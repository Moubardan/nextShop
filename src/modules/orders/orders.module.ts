import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderController } from './adapters/in/http/order.controller';
import { PayOrderService } from './application/services/pay-order.service';
import { OrderTypeOrmRepository } from './adapters/out/persistence/order.typeorm.repository';
import { OrderOrmEntity } from './adapters/out/persistence/order.orm-entity';

@Module({
  imports: [TypeOrmModule.forFeature([OrderOrmEntity]), NotificationsModule],
  controllers: [OrderController],
  providers: [
    PayOrderService,
    {
      provide: 'OrderRepository',
      useClass: OrderTypeOrmRepository,
    },
    OrderTypeOrmRepository,
  ],
})
export class OrdersModule {}
