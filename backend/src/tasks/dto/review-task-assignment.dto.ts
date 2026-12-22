import { Transform } from 'class-transformer';

import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class ReviewTaskAssignmentDto {
  /*
   * BTC chỉ được APPROVE hoặc yêu cầu REWORK.
   * Client không được gửi status trực tiếp.
   */
  @IsIn([
    'APPROVE',
    'REWORK',
  ])
  action!:
    | 'APPROVE'
    | 'REWORK';

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
  @IsString()
  @MaxLength(3000)
  reviewNote?: string;
}