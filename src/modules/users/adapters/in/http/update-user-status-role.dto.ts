import { IsEnum } from 'class-validator';
import { UserStatus, UserRole } from '../../../domain/entities/user.entity';

export class UpdateUserStatusDto {
  @IsEnum(UserStatus)
  status!: UserStatus;
}

export class UpdateUserRoleDto {
  @IsEnum(UserRole)
  role!: UserRole;
}
