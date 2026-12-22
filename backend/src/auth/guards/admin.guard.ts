import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';

import { DatabaseService } from '../../database/database.service';
import { users } from '../../database/schema';
import type { AuthenticatedRequest } from '../auth.types';

/** Dùng sau AccessTokenGuard. Đọc vai trò từ database, không tin vào token. */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly database: DatabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [user] = await this.database.db
      .select({ role: users.role })
      .from(users)
      .where(eq(users.id, request.auth.sub))
      .limit(1);

    if (user?.role !== 'ADMIN') {
      throw new ForbiddenException({
        code: 'ADMIN_REQUIRED',
        message: 'Chức năng này chỉ dành cho quản trị viên NOI.',
      });
    }

    return true;
  }
}
