import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

import { Trim } from '../../common/transforms';

export class ForgotPasswordDto {
  @Trim()
  @IsEmail({}, { message: 'Email chưa hợp lệ.' })
  @MaxLength(255)
  email!: string;
}

export class ResetPasswordDto extends ForgotPasswordDto {
  @Trim()
  @Matches(/^\d{6}$/, { message: 'Mã xác nhận gồm 6 chữ số.' })
  code!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  newPassword!: string;
}

export class DeleteAccountDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}
