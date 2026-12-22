import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import {
  IMAGE_REFERENCE_MESSAGE,
  IMAGE_REFERENCE_PATTERN,
  Trim,
  VN_PHONE_PATTERN,
} from '../common/transforms';

export class RedeemGiftDto {
  /** UUID do client tạo; gửi lại cùng mã sẽ không trừ điểm lần hai. */
  @IsUUID()
  requestId!: string;

  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  recipientName!: string;

  @Trim()
  @Matches(VN_PHONE_PATTERN, { message: 'Số điện thoại chưa hợp lệ.' })
  recipientPhone!: string;

  @Trim()
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  recipientAddress!: string;
}

export class SaveGiftDto {
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  title!: string;

  @Trim()
  @IsString()
  @MaxLength(2000)
  description!: string;

  @IsInt()
  @Min(1)
  @Max(1_000_000)
  points!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  stock?: number | null;

  @IsBoolean()
  isPartner!: boolean;

  @IsBoolean()
  active!: boolean;

  @IsOptional()
  @Matches(IMAGE_REFERENCE_PATTERN, { message: IMAGE_REFERENCE_MESSAGE })
  imageUrl?: string;

  @IsOptional()
  @IsIn(['tote', 'bottle', 'pin', 'notebook'])
  imageKey?: string;
}

export class UpdateRedemptionDto {
  @IsIn(['PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELLED'])
  status!: 'PREPARING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
}
