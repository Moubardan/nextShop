export class OrderId {
  constructor(private readonly value: string) {
    if (!value) throw new Error('OrderId cannot be empty');
  }
  getValue(): string {
    return this.value;
  }
}
