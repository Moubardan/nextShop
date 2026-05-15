import { Controller, Post, Param, Body, Get, Patch, Delete, UseGuards, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PayOrderService } from '../../../application/services/pay-order.service';
import { OrderTypeOrmRepository } from '../../out/persistence/order.typeorm.repository';
import { CreateOrderDto } from './create-order.dto';
import { Order } from '../../../domain/entities/order.entity';
import { OrderId } from '../../../domain/value-objects/order-id.vo';
import { JwtAuthGuard } from '../../../../auth/jwt-auth.guard';
import { RolesGuard } from '../../../../auth/guards/roles.guard';
import { Roles } from '../../../../auth/decorators/roles.decorator';
import { UserRole } from '../../../../users/domain/entities/user.entity';

@ApiTags('orders')
@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrderController {
  constructor(
    private readonly payOrderService: PayOrderService,
    private readonly orderRepo: OrderTypeOrmRepository,
  ) {}

  @Roles(UserRole.ADMIN, UserRole.MODERATOR)
  @Patch(':id/pay')
  @ApiOperation({ summary: 'Set paid status for an order' })
  async pay(@Param('id') id: string, @Body() body: { paid: boolean }) {
    return this.payOrderService.execute(id, body.paid);
  }

  @Roles(UserRole.ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a new order' })
  async create(@Body() dto: CreateOrderDto): Promise<Order> {
    const userId = dto.userId || 'demo-user-id';
    const order = new Order(new OrderId(dto.id), dto.amount, dto.paid ?? false, userId);
    await this.orderRepo.save(order);
    return order;
  }

  @Roles(UserRole.ADMIN, UserRole.MODERATOR)
  @Get(':id')
  @ApiOperation({ summary: 'Get order by ID' })
  async findOne(@Param('id') id: string): Promise<Order | undefined> {
    return this.orderRepo.findById(id);
  }

  @Roles(UserRole.ADMIN, UserRole.MODERATOR)
  @Get()
  @ApiOperation({ summary: 'List all orders' })
  async findAll(
    @Query('paid') paid?: string,
    @Query('userId') userId?: string,
  ): Promise<Order[]> {
    const ormOrders = await this.orderRepo['repo'].find();
    let orders = ormOrders.map(
      o => new Order(new OrderId(o.id), Number(o.amount), o.paid, o.userId)
    );
    if (paid !== undefined) orders = orders.filter(o => String(o.paid) === paid);
    if (userId) orders = orders.filter(o => o.userId === userId);
    return orders;
  }

  @Roles(UserRole.ADMIN)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete an order' })
  async remove(@Param('id') id: string) {
    await this.orderRepo.remove(id);
    return { message: 'Order deleted' };
  }
}
