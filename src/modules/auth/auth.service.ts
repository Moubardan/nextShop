import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UserService } from '../users/application/services/user.service';
import { RegisterDto, LoginDto } from './dto/auth.dto';
import { User } from '../users/domain/entities/user.entity';
import { ChangePasswordDto, AdminChangePasswordDto } from './dto/change-password.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
  ) {}

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.userService.findById(userId);
    if (!user || !user.password) throw new UnauthorizedException('User not found');
    const valid = await bcrypt.compare(dto.oldPassword, user.password);
    if (!valid) throw new UnauthorizedException('Old password is incorrect');
    user.password = await bcrypt.hash(dto.newPassword, 10);
    await this.userService.update(user);
  }

  async adminChangePassword(userId: string, dto: AdminChangePasswordDto): Promise<void> {
    const user = await this.userService.findById(userId);
    if (!user) throw new UnauthorizedException('User not found');
    user.password = await bcrypt.hash(dto.newPassword, 10);
    await this.userService.update(user);
  }

  async register(dto: RegisterDto): Promise<User> {
    const hash = await bcrypt.hash(dto.password, 10);
    const user = new User(null, dto.name, dto.email, hash);
    await this.userService.create(user);
    return user;
  }

  async validateUser(email: string, password: string): Promise<User | null> {
    const user = await this.userService.findByEmail(email);
    if (!user || !user.password) return null;
    const valid = await bcrypt.compare(password, user.password);
    return valid ? user : null;
  }

  async login(dto: LoginDto): Promise<{ access_token: string, id: string, email: string, name: string, role: string }> {
    const user = await this.validateUser(dto.email, dto.password);
    if (!user) throw new UnauthorizedException('Invalid credentials');
    const payload = { sub: user.id, email: user.email, role: user.role };
    return {
      access_token: this.jwtService.sign(payload),
      id: user.id!,
      email: user.email,
      name: user.name,
      role: user.role,
    };
  }
}
