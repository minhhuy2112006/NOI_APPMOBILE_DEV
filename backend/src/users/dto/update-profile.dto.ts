import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

import { Trim } from '../../common/transforms';

const PROFILE_PHONE = /^$|^(0|\+84)\d{9,10}$/;

/** Gửi chuỗi rỗng hoặc `null` để xóa một thông tin không bắt buộc. */
export class UpdateProfileDto {
  @ValidateIf((dto: UpdateProfileDto) => dto.name !== undefined)
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @Matches(/^\/media\/[0-9a-f-]{36}$/, {
    message: 'Ảnh đại diện phải là ảnh đã tải lên hệ thống.',
  })
  avatarUrl?: string | null;

  @IsOptional()
  @IsDateString()
  birthday?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(32)
  gender?: string | null;

  @IsOptional()
  @Trim()
  @Matches(PROFILE_PHONE, { message: 'Số điện thoại chưa hợp lệ.' })
  phone?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(120)
  city?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  bio?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  volunteerPurpose?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(8760)
  goalHours?: number | null;

  @IsOptional()
  @IsInt()
  @Min(2020)
  @Max(2100)
  goalYear?: number | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(120)
  emergencyName?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(80)
  emergencyRelationship?: string | null;

  @IsOptional()
  @Trim()
  @Matches(PROFILE_PHONE, { message: 'Số điện thoại liên hệ chưa hợp lệ.' })
  emergencyPhone?: string | null;

  @ValidateIf((dto: UpdateProfileDto) => dto.skills !== undefined)
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  skills?: string[];

  @ValidateIf((dto: UpdateProfileDto) => dto.interests !== undefined)
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  interests?: string[];
}
