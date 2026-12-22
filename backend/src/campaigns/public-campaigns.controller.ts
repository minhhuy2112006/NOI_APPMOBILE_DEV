import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';

import { PaginationDto } from '../common/pagination.dto';
import { CampaignCatalogService } from './campaign-catalog.service';
import { CampaignPositionsService } from './campaign-positions.service';
import { CampaignQueryDto } from './dto/campaign-content.dto';

/** API công khai, không cần đăng nhập. */
@Controller('public')
export class PublicCampaignsController {
  constructor(
    private readonly catalog: CampaignCatalogService,
    private readonly positions: CampaignPositionsService,
  ) {}

  @Get('campaigns')
  list(@Query() query: CampaignQueryDto) {
    return this.catalog.list(query);
  }

  @Get('campaigns/:campaignId')
  async getById(@Param('campaignId', ParseUUIDPipe) campaignId: string) {
    return { data: await this.catalog.getById(campaignId) };
  }

  @Get('campaigns/:campaignId/positions')
  async getPositions(@Param('campaignId', ParseUUIDPipe) campaignId: string) {
    return { data: await this.positions.getPublicActive(campaignId) };
  }

  @Get('campaigns/:campaignId/milestones')
  async getMilestones(@Param('campaignId', ParseUUIDPipe) campaignId: string) {
    return { data: await this.catalog.getMilestones(campaignId) };
  }

  @Get('campaigns/:campaignId/posts')
  async getPosts(
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
    @Query() page: PaginationDto,
  ) {
    return { data: await this.catalog.getPosts(campaignId, page) };
  }

  @Get('organizations')
  async listOrganizations() {
    return { data: await this.catalog.listOrganizations() };
  }

  @Get('stats')
  async getStats() {
    return { data: await this.catalog.getStats() };
  }
}
