import {
    IsBoolean,
    IsInt,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
  } from 'class-validator';
  
  export class CreateDonationDto {
    @IsInt()
    @Min(1000)
    @Max(2000000000)
    amountVnd!: number;
  
    @IsOptional()
    @IsBoolean()
    anonymous?: boolean;
  
    @IsOptional()
    @IsString()
    @MaxLength(500)
    message?: string;
  }