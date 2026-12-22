import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';

import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { AdminGuard } from '../auth/guards/admin.guard';
import { CampaignsService } from './campaigns.service';
import { FeatureCampaignDto, RejectCampaignDto } from './dto/campaign-content.dto';

@Controller('admin/campaigns')
@UseGuards(AccessTokenGuard, AdminGuard)
export class AdminCampaignsController {
  constructor(private readonly campaigns: CampaignsService) {}

  @Get('pending-review')
  async getPendingReview() {
    return { data: await this.campaigns.getPendingReviewCampaigns() };
  }

  @Post(':campaignId/publish')
  async publish(@Param('campaignId', ParseUUIDPipe) campaignId: string) {
    return { data: await this.campaigns.publish(campaignId) };
  }

  @Post(':campaignId/reject')
  async reject(
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
    @Body() dto: RejectCampaignDto,
  ) {
    return { data: await this.campaigns.reject(campaignId, dto.note) };
  }

  @Put(':campaignId/featured')
  @HttpCode(204)
  async setFeatured(
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
    @Body() dto: FeatureCampaignDto,
  ) {
    await this.campaigns.setFeatured(campaignId, dto.featured);
  }
}
