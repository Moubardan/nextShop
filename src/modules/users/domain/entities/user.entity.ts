export enum UserStatus {
  ACTIVE = 'ACTIVE',
  PENDING = 'PENDING',
  SUSPENDED = 'SUSPENDED',
}

export enum UserRole {
  USER = 'USER',
  ADMIN = 'ADMIN',
  MODERATOR = 'MODERATOR',
}

export class User {
  constructor(
    public id: string | null,
    public name: string,
    public email: string,
    public password: string | null = null,
    public status: UserStatus = UserStatus.ACTIVE,
    public role: UserRole = UserRole.USER,
  ) {}
}
