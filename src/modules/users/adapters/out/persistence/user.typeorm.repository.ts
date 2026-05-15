import { Injectable, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRepository } from '../../../domain/ports/out/user.repository';
import { User, UserStatus, UserRole } from '../../../domain/entities/user.entity';
import { UserOrmEntity } from './user.orm-entity';

@Injectable()
export class UserTypeOrmRepository implements UserRepository {
  constructor(
    @InjectRepository(UserOrmEntity)
    private readonly repo: Repository<UserOrmEntity>,
  ) {}

  async findById(id: string): Promise<User | undefined> {
    const ormUser = await this.repo.findOne({ where: { id } });
    if (!ormUser) return undefined;
    return new User(
      ormUser.id,
      ormUser.name,
      ormUser.email,
      ormUser.password ?? null,
      ormUser.status as UserStatus,
      ormUser.role as UserRole,
    );
  }

  async findAll(): Promise<User[]> {
    const ormUsers = await this.repo.find();
    return ormUsers.map(u => new User(
      u.id,
      u.name,
      u.email,
      u.password ?? null,
      u.status as UserStatus,
      u.role as UserRole,
    ));
  }

  async save(user: User): Promise<void> {
    const ormUser = this.repo.create({
      name: user.name,
      email: user.email,
      password: user.password || undefined,
      status: user.status,
      role: user.role,
    });
    if (user.id) ormUser.id = user.id;
    try {
      const saved = await this.repo.save(ormUser);
      user.id = saved.id;
    } catch (err: any) {
      if (err.code === '23505') {
        throw new ConflictException('Email already exists');
      }
      throw err;
    }
  }

  async remove(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
