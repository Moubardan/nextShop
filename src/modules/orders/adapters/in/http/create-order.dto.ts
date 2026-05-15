import { IsString, IsNumber, IsOptional } from 'class-validator';

export class CreateOrderDto {
  @IsString()
  id!: string;

  @IsNumber()
  amount!: number;

  @IsOptional()
  paid?: boolean;

  @IsOptional()
  @IsString()
  userId?: string;
}
