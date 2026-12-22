import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import type { AuthenticatedRequest } from '../auth/auth.types';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { PaginationDto } from '../common/pagination.dto';
import { NotificationsService } from './notifications.service';

@Controller('me/notifications')
@UseGuards(AccessTokenGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@Req() request: AuthenticatedRequest, @Query() page: PaginationDto) {
    return this.notifications.list(request.auth.sub, page);
  }

  @Post('read-all')
  @HttpCode(204)
  markAllRead(@Req() request: AuthenticatedRequest) {
    return this.notifications.markAllRead(request.auth.sub);
  }

  @Post(':notificationId/read')
  @HttpCode(204)
  markRead(
    @Req() request: AuthenticatedRequest,
    @Param('notificationId', ParseUUIDPipe) notificationId: string,
  ) {
    return this.notifications.markRead(request.auth.sub, notificationId);
  }
}
