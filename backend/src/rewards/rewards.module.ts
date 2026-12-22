import { Global, Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { GiftsService } from './gifts.service';
import { PointsService } from './points.service';
import {
  AdminRewardsController,
  RewardsController,
} from './rewards.controller';

@Global()
@Module({
  imports: [AuthModule],
  controllers: [RewardsController, AdminRewardsController],
  providers: [PointsService, GiftsService],
  exports: [PointsService],
})
export class RewardsModule {}
