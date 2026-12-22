import { Transform } from 'class-transformer';

import {
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class SubmitTaskAssignmentDto {
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim()
      : value,
  )
  @IsString()
  @MaxLength(3000)
  submissionNote?: string;
}