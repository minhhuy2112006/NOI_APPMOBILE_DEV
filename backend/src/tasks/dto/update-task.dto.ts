import { Transform } from 'class-transformer';

import {
  IsBoolean,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateTaskDto {
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(180)
  title?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
  @IsString()
  description?: string | null;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
  @IsString()
  instructions?: string | null;

  /*
   * Có thể gửi null để chuyển task
   * thành task dùng chung cho mọi position.
   */
  @IsOptional()
  @IsUUID()
  positionId?: string | null;

  @IsOptional()
  @IsIn([
    'LOW',
    'NORMAL',
    'HIGH',
    'URGENT',
  ])
  priority?:
    | 'LOW'
    | 'NORMAL'
    | 'HIGH'
    | 'URGENT';

  @IsOptional()
  @IsISO8601()
  dueAt?: string | null;

  @IsOptional()
  @IsBoolean()
  requiresEvidence?: boolean;

  /*
    * Cho phép đổi mã task khi cần.
    * Backend sẽ đảm bảo không trùng code trong cùng campaign.
    */
    @IsOptional()
    @Transform(({ value }) =>
    typeof value === 'string'
        ? value
            .trim()
            .toUpperCase()
        : value,
    )
    @IsString()
    @MinLength(2)
    @MaxLength(60)
    @Matches(
    /^[A-Z0-9_-]+$/,
    {
        message:
        'code chỉ được chứa chữ cái, số, dấu _ hoặc -',
    },
    )
    code?: string;
}