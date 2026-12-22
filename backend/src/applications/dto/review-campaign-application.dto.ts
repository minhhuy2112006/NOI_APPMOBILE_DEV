import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

import { Trim } from '../../common/transforms';

export class ReviewCampaignApplicationDto {
  @IsIn(['SELECT', 'WAITLIST', 'REJECT'])
  action!: 'SELECT' | 'WAITLIST' | 'REJECT';

  /** Lời nhắn gửi kèm cho tình nguyện viên. */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(1000)
  reviewNote?: string;
}
