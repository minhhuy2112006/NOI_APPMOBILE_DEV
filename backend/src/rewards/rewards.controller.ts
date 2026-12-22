import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import type { AuthenticatedRequest } from '../auth/auth.types';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { AdminGuard } from '../auth/guards/admin.guard';
import { PaginationDto } from '../common/pagination.dto';
import { GiftsService } from './gifts.service';
import { PointsService } from './points.service';
import { RedeemGiftDto, SaveGiftDto, UpdateRedemptionDto } from './rewards.dto';

@Controller()
export class RewardsController {
  constructor(
    private readonly points: PointsService,
    private readonly gifts: GiftsService,
  ) {}

  @Get('gifts')
  async listGifts() {
    return { data: await this.gifts.listActive() };
  }

  @Post('gifts/:giftId/redeem')
  @UseGuards(AccessTokenGuard)
  async redeem(
    @Req() request: AuthenticatedRequest,
    @Param('giftId', ParseUUIDPipe) giftId: string,
    @Body() dto: RedeemGiftDto,
  ) {
    return { data: await this.gifts.redeem(request.auth.sub, giftId, dto) };
  }

  @Get('me/points')
  @UseGuards(AccessTokenGuard)
  async wallet(@Req() request: AuthenticatedRequest) {
    return { data: await this.points.getWallet(request.auth.sub) };
  }

  @Get('me/points/history')
  @UseGuards(AccessTokenGuard)
  history(@Req() request: AuthenticatedRequest, @Query() page: PaginationDto) {
    return this.points.getHistory(request.auth.sub, page);
  }

  @Get('me/redemptions')
  @UseGuards(AccessTokenGuard)
  async redemptions(@Req() request: AuthenticatedRequest) {
    return { data: await this.gifts.listMine(request.auth.sub) };
  }
}

@Controller('admin')
@UseGuards(AccessTokenGuard, AdminGuard)
export class AdminRewardsController {
  constructor(private readonly gifts: GiftsService) {}

  @Get('gifts')
  async listGifts() {
    return { data: await this.gifts.listAll() };
  }

  @Post('gifts')
  async createGift(@Body() dto: SaveGiftDto) {
    return { data: await this.gifts.create(dto) };
  }

  @Put('gifts/:giftId')
  async updateGift(
    @Param('giftId', ParseUUIDPipe) giftId: string,
    @Body() dto: SaveGiftDto,
  ) {
    return { data: await this.gifts.update(giftId, dto) };
  }

  @Get('redemptions')
  listRedemptions(@Query() page: PaginationDto) {
    return this.gifts.listRedemptions(page);
  }

  @Patch('redemptions/:redemptionId')
  async updateRedemption(
    @Param('redemptionId', ParseUUIDPipe) redemptionId: string,
    @Body() dto: UpdateRedemptionDto,
  ) {
    return { data: await this.gifts.updateRedemption(redemptionId, dto) };
  }
}
