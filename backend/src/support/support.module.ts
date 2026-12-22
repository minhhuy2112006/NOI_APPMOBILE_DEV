import {
  Body,
  ConflictException,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsBoolean, IsString, MaxLength, MinLength } from 'class-validator';
import { and, count, desc, eq, ne, sql } from 'drizzle-orm';

import { AuthModule } from '../auth/auth.module';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { AdminGuard } from '../auth/guards/admin.guard';
import { PaginationDto } from '../common/pagination.dto';
import { Trim } from '../common/transforms';
import { DatabaseService } from '../database/database.service';
import { supportTickets, users } from '../database/schema';
import { NotificationsService } from '../notifications/notifications.service';

const MAX_OPEN_TICKETS = 10;

class CreateTicketDto {
  @Trim()
  @IsString()
  @MinLength(3)
  @MaxLength(180)
  subject!: string;

  @Trim()
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  message!: string;
}

class ReplyTicketDto {
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  reply!: string;

  @IsBoolean()
  resolved!: boolean;
}

@Injectable()
export class SupportService {
  constructor(
    private readonly database: DatabaseService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(userId: string, dto: CreateTicketDto) {
    const [open] = await this.database.db
      .select({ value: count() })
      .from(supportTickets)
      .where(
        and(
          eq(supportTickets.userId, userId),
          ne(supportTickets.status, 'RESOLVED'),
        ),
      );

    if ((open?.value ?? 0) >= MAX_OPEN_TICKETS) {
      throw new ConflictException({
        code: 'SUPPORT_TICKET_LIMIT_REACHED',
        message:
          'Bạn đang có nhiều yêu cầu chờ xử lý. NOI sẽ phản hồi sớm nhất có thể.',
      });
    }

    const [ticket] = await this.database.db
      .insert(supportTickets)
      .values({ userId, ...dto })
      .returning();

    return ticket;
  }

  listMine(userId: string) {
    return this.database.db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.userId, userId))
      .orderBy(desc(supportTickets.createdAt))
      .limit(100);
  }

  async listAll(page: PaginationDto) {
    const [rows, [total]] = await Promise.all([
      this.database.db
        .select({
          ticket: supportTickets,
          userName: users.name,
          userEmail: users.email,
        })
        .from(supportTickets)
        .innerJoin(users, eq(supportTickets.userId, users.id))
        .orderBy(
          sql`${supportTickets.status} = 'RESOLVED'`,
          desc(supportTickets.createdAt),
        )
        .limit(page.limit)
        .offset(page.offset),
      this.database.db.select({ value: count() }).from(supportTickets),
    ]);

    return {
      data: rows.map(({ ticket, ...user }) => ({ ...ticket, ...user })),
      meta: { page: page.page, limit: page.limit, total: total?.value ?? 0 },
    };
  }

  async reply(adminId: string, ticketId: string, dto: ReplyTicketDto) {
    const now = new Date();
    const [ticket] = await this.database.db
      .update(supportTickets)
      .set({
        reply: dto.reply,
        repliedByUserId: adminId,
        repliedAt: now,
        updatedAt: now,
        status: dto.resolved ? 'RESOLVED' : 'IN_PROGRESS',
      })
      .where(eq(supportTickets.id, ticketId))
      .returning();

    if (!ticket) {
      throw new NotFoundException({
        code: 'SUPPORT_TICKET_NOT_FOUND',
        message: 'Không tìm thấy yêu cầu hỗ trợ.',
      });
    }

    await this.notifications.notify(ticket.userId, {
      type: 'SYSTEM',
      title: 'NOI đã phản hồi yêu cầu hỗ trợ',
      body: `${ticket.subject}: ${dto.reply}`,
      data: { ticketId: ticket.id },
    });

    return ticket;
  }
}

@Controller('support/tickets')
@UseGuards(AccessTokenGuard)
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Post()
  async create(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateTicketDto,
  ) {
    return { data: await this.support.create(request.auth.sub, dto) };
  }

  @Get()
  async mine(@Req() request: AuthenticatedRequest) {
    return { data: await this.support.listMine(request.auth.sub) };
  }
}

@Controller('admin/support/tickets')
@UseGuards(AccessTokenGuard, AdminGuard)
export class AdminSupportController {
  constructor(private readonly support: SupportService) {}

  @Get()
  list(@Query() page: PaginationDto) {
    return this.support.listAll(page);
  }

  @Post(':ticketId/reply')
  async reply(
    @Req() request: AuthenticatedRequest,
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Body() dto: ReplyTicketDto,
  ) {
    return { data: await this.support.reply(request.auth.sub, ticketId, dto) };
  }
}

@Module({
  imports: [AuthModule],
  controllers: [SupportController, AdminSupportController],
  providers: [SupportService],
})
export class SupportModule {}
