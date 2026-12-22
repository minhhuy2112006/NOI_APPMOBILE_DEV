import {
    IsBoolean,
    IsDateString,
    IsInt,
    IsNumber,
    IsOptional,
    Max,
    Min,
  } from 'class-validator';
  
  export class ConfigureAttendanceDto {
    @IsNumber()
    @Min(-90)
    @Max(90)
    latitude!: number;
  
    @IsNumber()
    @Min(-180)
    @Max(180)
    longitude!: number;
  
    @IsInt()
    @Min(20)
    @Max(2000)
    radiusMeters!: number;
  
    @IsBoolean()
    requiresLocation!: boolean;

  @IsOptional()
  @IsBoolean()
  requiresPhoto?: boolean;
  
    @IsDateString()
    checkInOpensAt!: string;
  
    @IsDateString()
    checkInClosesAt!: string;
  
    @IsDateString()
    checkOutClosesAt!: string;
  }