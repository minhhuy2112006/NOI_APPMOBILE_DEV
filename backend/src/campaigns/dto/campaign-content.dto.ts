import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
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

import { PaginationDto } from '../../common/pagination.dto';
import {
  IMAGE_REFERENCE_MESSAGE,
  IMAGE_REFERENCE_PATTERN,
  Trim,
  VN_PHONE_PATTERN,
} from '../../common/transforms';

/** Các trường nội dung hiển thị trên ứng dụng, dùng chung cho tạo và sửa. */
export class CampaignPresentationDto {
  @IsOptional()
  @Matches(IMAGE_REFERENCE_PATTERN, { message: IMAGE_REFERENCE_MESSAGE })
  coverImageUrl?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  category?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(120)
  city?: string;

  @IsOptional()
  @IsIn(['ONSITE', 'ONLINE'])
  format?: 'ONSITE' | 'ONLINE';

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(2000)
  audience?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(2000)
  preparation?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  skills?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  benefits?: string[];

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(255)
  beneficiary?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(20_000)
  story?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @Matches(IMAGE_REFERENCE_PATTERN, {
    each: true,
    message: IMAGE_REFERENCE_MESSAGE,
  })
  galleryUrls?: string[];

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(120)
  contactName?: string;

  @IsOptional()
  @Trim()
  @Matches(VN_PHONE_PATTERN, { message: 'Số điện thoại chưa hợp lệ.' })
  contactPhone?: string;

  @IsOptional()
  @IsDateString()
  applicationDeadline?: string;
}

export class SaveMilestoneDto {
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  title!: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(255)
  locationName?: string;

  @IsDateString()
  startAt!: string;

  @IsOptional()
  @IsDateString()
  endAt?: string;
}

export class CreatePostDto {
  @IsIn(['UPDATE', 'EXPENSE_REPORT'])
  type!: 'UPDATE' | 'EXPENSE_REPORT';

  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  title!: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(10_000)
  body?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000_000_000)
  amountVnd?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @Matches(IMAGE_REFERENCE_PATTERN, {
    each: true,
    message: IMAGE_REFERENCE_MESSAGE,
  })
  imageUrls?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @Matches(IMAGE_REFERENCE_PATTERN, {
    each: true,
    message: IMAGE_REFERENCE_MESSAGE,
  })
  receiptUrls?: string[];
}

export class RejectCampaignDto {
  @Trim()
  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  note!: string;
}

export class FeatureCampaignDto {
  @IsBoolean()
  featured!: boolean;
}

export class CampaignQueryDto extends PaginationDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(120)
  city?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  category?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  skill?: string;

  @IsOptional()
  @IsIn(['ONSITE', 'ONLINE'])
  format?: 'ONSITE' | 'ONLINE';

  @IsOptional()
  @IsIn(['OPEN', 'FULL'])
  recruiting?: 'OPEN' | 'FULL';

  @IsOptional()
  @IsUUID()
  organizationId?: string;

  /** `true`: đang nhận quyên góp; `any`: mọi chiến dịch gây quỹ, kể cả đã kết thúc. */
  @IsOptional()
  @IsIn(['true', 'false', 'any'])
  donation?: 'true' | 'false' | 'any';

  /** `true`: chỉ chiến dịch có vị trí cho tình nguyện viên. */
  @IsOptional()
  @IsIn(['true', 'false'])
  volunteer?: 'true' | 'false';

  @IsOptional()
  @IsIn(['true', 'false'])
  featured?: 'true' | 'false';

  @IsOptional()
  @Type(() => String)
  @IsIn(['newest', 'starting'])
  sort: 'newest' | 'starting' = 'newest';
}
