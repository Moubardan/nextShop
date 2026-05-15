import { User } from '../../entities/user.entity';

export interface UserRepository {
  findById(id: string): Promise<User | undefined>;
  findAll(): Promise<User[]>;
  save(user: User): Promise<void>;
  remove(id: string): Promise<void>;
}
