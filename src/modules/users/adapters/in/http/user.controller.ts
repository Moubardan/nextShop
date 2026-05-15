import { Controller, Get, Post, Put, Delete, Param, Body, NotFoundException, Patch, Inject, forwardRef, UseGuards, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { UserService } from '../../../application/services/user.service';
import { AuthService } from '../../../../auth/auth.service';
import { CreateUserDto } from './create-user.dto';
import { UpdateUserDto } from './update-user.dto';

import { User, UserStatus, UserRole } from '../../../domain/entities/user.entity';
import { UpdateUserStatusDto, UpdateUserRoleDto } from './update-user-status-role.dto';
import { JwtAuthGuard } from '../../../../auth/jwt-auth.guard';
import { RolesGuard } from '../../../../auth/guards/roles.guard';
import { Roles } from '../../../../auth/decorators/roles.decorator';

@ApiTags('users')
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UserController {
  constructor(
    private readonly userService: UserService,
    @Inject(forwardRef(() => AuthService)) private readonly authService: AuthService,
  ) {}

  @Roles(UserRole.ADMIN, UserRole.MODERATOR)
  @Patch(':id/status')
  @ApiOperation({ summary: 'Update user status' })
  async updateStatus(@Param('id') id: string, @Body() dto: UpdateUserStatusDto): Promise<void> {
    const user = await this.userService.findById(id);
    if (!user) throw new NotFoundException('User not found');
    user.status = dto.status;
    await this.userService.update(user);
  }

  @Roles(UserRole.ADMIN)
  @Patch(':id/role')
  @ApiOperation({ summary: 'Update user role' })
  async updateRole(@Param('id') id: string, @Body() dto: UpdateUserRoleDto): Promise<void> {
    const user = await this.userService.findById(id);
    if (!user) throw new NotFoundException('User not found');
    user.role = dto.role;
    await this.userService.update(user);
  }

  @Roles(UserRole.ADMIN, UserRole.MODERATOR)
  @Get()
  @ApiOperation({ summary: 'List all users' })
  async findAll(
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('role') role?: string,
  ): Promise<User[]> {
    let users = await this.userService.findAll();
    if (q) {
      const lower = q.toLowerCase();
      users = users.filter(u => u.name.toLowerCase().includes(lower) || u.email.toLowerCase().includes(lower));
    }
    if (status) users = users.filter(u => u.status === status);
    if (role) users = users.filter(u => u.role === role);
    return users;
  }

  @Roles(UserRole.ADMIN, UserRole.MODERATOR)
  @Get(':id')
  @ApiOperation({ summary: 'Get user by ID' })
  async findById(@Param('id') id: string): Promise<User | undefined> {
    return this.userService.findById(id);
  }

  @Roles(UserRole.ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a new user (delegates to AuthService)' })
  async create(@Body() dto: CreateUserDto): Promise<User> {
    const password = (dto as any).password || Math.random().toString(36).slice(-8);
    return this.authService.register({ ...dto, password });
  }

  @Roles(UserRole.ADMIN)
  @Put(':id')
  @ApiOperation({ summary: 'Update a user' })
  async update(@Param('id') id: string, @Body() dto: UpdateUserDto): Promise<void> {
    const user = new User(id, dto.name ?? '', dto.email ?? '');
    await this.userService.update(user);
  }

  @Roles(UserRole.ADMIN)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a user' })
  async remove(@Param('id') id: string): Promise<void> {
    try {
      await this.userService.remove(id);
    } catch (err: any) {
      if (err.message === 'User not found') {
        throw new NotFoundException('User not found');
      }
      throw err;
    }
  }
}
