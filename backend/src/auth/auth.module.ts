import { PasswordResetService } from './password-reset.service';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthTokenService } from './auth-token.service';
import { AccessTokenGuard } from './guards/access-token.guard';

@Module({
  imports: [
    JwtModule.register({}),
  ],

  controllers: [
    AuthController,
  ],

  providers: [
    AuthService,
    PasswordResetService,
    AuthTokenService,
    AccessTokenGuard,
  ],

  exports: [
    AuthTokenService,
    AccessTokenGuard,
  ],
})
export class AuthModule {}
