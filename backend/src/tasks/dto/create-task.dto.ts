import { Transform } from 'class-transformer';

import {
  IsBoolean,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  Matches,
} from 'class-validator';

export class CreateTaskDto {
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
    /*
    * Mã task ổn định dùng cho Excel/import.
    *
    * Ví dụ:
    * HC-001
    * TT-002
    * DIEU_PHOI-01
    */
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
    code!: string;
  @IsString()
  @MinLength(1)
  @MaxLength(180)
  title!: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
  @IsString()
  description?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
  @IsString()
  instructions?: string;

  /*
   * null = task dùng chung cho mọi position.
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
  dueAt?: string;

  @IsOptional()
  @IsBoolean()
  requiresEvidence?: boolean;
}