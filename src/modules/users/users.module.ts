import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserController } from './adapters/in/http/user.controller';
import { UserService } from './application/services/user.service';
import { UserTypeOrmRepository } from './adapters/out/persistence/user.typeorm.repository';
import { UserOrmEntity } from './adapters/out/persistence/user.orm-entity';

import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserOrmEntity]),
    forwardRef(() => AuthModule),
  ],
  controllers: [UserController],
  providers: [
    UserService,
    {
      provide: 'UserRepository',
      useClass: UserTypeOrmRepository,
    },
    UserTypeOrmRepository,
  ],
  exports: [UserService],
})
export class UsersModule {}
