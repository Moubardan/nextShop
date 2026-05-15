import { OrderId } from '../value-objects/order-id.vo';


export class Order {
  constructor(
    public readonly id: OrderId,
    public readonly amount: number,
    public paid: boolean = false,
    public readonly userId?: string,
  ) {}

  pay(paid: boolean = true) {
    this.paid = paid;
  }
}
