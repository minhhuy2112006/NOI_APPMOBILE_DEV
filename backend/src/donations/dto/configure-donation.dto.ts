import {
  IsBoolean,
  IsInt,
  IsISO8601,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class ConfigureDonationDto {
  /*
   * Campaign phải chọn tài khoản
   * của organization để nhận tiền.
   */
  @IsUUID()
  bankConnectionId!: string;

  @IsBoolean()
  enabled!: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000_000_000)
  goalAmountVnd?: number;

  @IsInt()
  @Min(1000)
  @Max(2_000_000_000)
  minAmountVnd!: number;

  @IsInt()
  @Min(1000)
  @Max(2_000_000_000)
  maxAmountVnd!: number;

  @IsBoolean()
  allowAnonymous!: boolean;

  /*
   * QR/reference tồn tại
   * từ 5 phút đến 180 phút.
   */
  @IsInt()
  @Min(5)
  @Max(180)
  donationExpiresMinutes!: number;

  @IsOptional()
  @IsISO8601()
  opensAt?: string;

  @IsOptional()
  @IsISO8601()
  closesAt?: string;
}