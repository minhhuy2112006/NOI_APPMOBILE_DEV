import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

import {
  IMAGE_REFERENCE_MESSAGE,
  IMAGE_REFERENCE_PATTERN,
} from '../../common/transforms';

export class UpdateOrganizationDto {
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  name?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim().toLowerCase() || null
      : value,
  )
  @IsEmail()
  @MaxLength(320)
  contactEmail?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
  @IsString()
  @MaxLength(32)
  contactPhone?: string;

  /** Gửi null hoặc chuỗi rỗng để gỡ ảnh đại diện. */
  @IsOptional()
  @Transform(({ value }) => (value === '' ? null : value))
  @Matches(IMAGE_REFERENCE_PATTERN, { message: IMAGE_REFERENCE_MESSAGE })
  logoUrl?: string | null;
}
