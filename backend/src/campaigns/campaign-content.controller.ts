import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';

import type { AuthenticatedRequest } from '../auth/auth.types';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { CampaignCatalogService } from './campaign-catalog.service';
import { CampaignContentService } from './campaign-content.service';
import { CreatePostDto, SaveMilestoneDto } from './dto/campaign-content.dto';

@Controller('campaigns/:campaignId')
@UseGuards(AccessTokenGuard)
export class CampaignContentController {
  constructor(private readonly content: CampaignContentService) {}

  @Get('milestones')
  async listMilestones(
    @Req() request: AuthenticatedRequest,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
  ) {
    return {
      data: await this.content.listMilestones(request.auth.sub, campaignId),
    };
  }

  @Post('milestones')
  async createMilestone(
    @Req() request: AuthenticatedRequest,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
    @Body() dto: SaveMilestoneDto,
  ) {
    return {
      data: await this.content.createMilestone(
        request.auth.sub,
        campaignId,
        dto,
      ),
    };
  }

  @Put('milestones/:milestoneId')
  async updateMilestone(
    @Req() request: AuthenticatedRequest,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
    @Param('milestoneId', ParseUUIDPipe) milestoneId: string,
    @Body() dto: SaveMilestoneDto,
  ) {
    return {
      data: await this.content.updateMilestone(
        request.auth.sub,
        campaignId,
        milestoneId,
        dto,
      ),
    };
  }

  @Delete('milestones/:milestoneId')
  @HttpCode(204)
  deleteMilestone(
    @Req() request: AuthenticatedRequest,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
    @Param('milestoneId', ParseUUIDPipe) milestoneId: string,
  ) {
    return this.content.deleteMilestone(
      request.auth.sub,
      campaignId,
      milestoneId,
    );
  }

  @Post('posts')
  async createPost(
    @Req() request: AuthenticatedRequest,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
    @Body() dto: CreatePostDto,
  ) {
    return {
      data: await this.content.createPost(request.auth.sub, campaignId, dto),
    };
  }

  @Delete('posts/:postId')
  @HttpCode(204)
  deletePost(
    @Req() request: AuthenticatedRequest,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
    @Param('postId', ParseUUIDPipe) postId: string,
  ) {
    return this.content.deletePost(request.auth.sub, campaignId, postId);
  }
}

@Controller('me/favorites')
@UseGuards(AccessTokenGuard)
export class FavoritesController {
  constructor(private readonly catalog: CampaignCatalogService) {}

  @Get()
  async list(@Req() request: AuthenticatedRequest) {
    return { data: await this.catalog.listFavorites(request.auth.sub) };
  }

  @Put(':campaignId')
  @HttpCode(204)
  add(
    @Req() request: AuthenticatedRequest,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
  ) {
    return this.catalog.addFavorite(request.auth.sub, campaignId);
  }

  @Delete(':campaignId')
  @HttpCode(204)
  remove(
    @Req() request: AuthenticatedRequest,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
  ) {
    return this.catalog.removeFavorite(request.auth.sub, campaignId);
  }
}
