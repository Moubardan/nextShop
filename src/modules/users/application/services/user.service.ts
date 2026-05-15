// Removed duplicate findByEmail outside the class
import { User } from '../../domain/entities/user.entity';
import { UserRepository } from '../../domain/ports/out/user.repository';
import { Injectable, Inject } from '@nestjs/common';

@Injectable()
export class UserService {
  constructor(
    @Inject('UserRepository')
    private readonly userRepo: UserRepository,
  ) {}

  async findById(id: string): Promise<User | undefined> {
    return this.userRepo.findById(id);
  }

  async findByEmail(email: string): Promise<User | undefined> {
    const users = await this.userRepo.findAll();
    return users.find(u => u.email === email);
  }

  async findAll(): Promise<User[]> {
    return this.userRepo.findAll();
  }

  async create(user: User): Promise<void> {
    await this.userRepo.save(user);
  }

  async update(user: User): Promise<void> {
    await this.userRepo.save(user);
  }

  async remove(id: string): Promise<void> {
    const user = await this.userRepo.findById(id);
    if (!user) {
      throw new Error('User not found');
    }
    await this.userRepo.remove(id);
  }
}
