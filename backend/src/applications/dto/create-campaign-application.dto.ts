import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

import { Trim, VN_PHONE_PATTERN } from '../../common/transforms';

export class CreateCampaignApplicationDto {
  @IsUUID()
  positionId!: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(2000)
  motivation?: string;

  @IsOptional()
  @Trim()
  @Matches(VN_PHONE_PATTERN, { message: 'Số điện thoại chưa hợp lệ.' })
  contactPhone?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  skills?: string[];
}
