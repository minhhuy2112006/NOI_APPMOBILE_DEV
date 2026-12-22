import { PasswordResetService } from './password-reset.service';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/password-reset.dto';
import { Throttle } from '@nestjs/throttler';
import {
    Body,
    Controller,
    Delete,
    Param,
    ParseUUIDPipe,
    Get,
    Headers,
    HttpCode,
    HttpStatus,
    Post,
    Req,
    UseGuards,
  } from '@nestjs/common';
  
  import { AuthService } from './auth.service';
  
  import type {
    AuthenticatedRequest,
  } from './auth.types';
  
  import { LoginDto } from './dto/login.dto';
  import { RefreshTokenDto } from './dto/refresh-token.dto';
  import { RegisterDto } from './dto/register.dto';
  
  import { AccessTokenGuard } from './guards/access-token.guard';
  import { ChangePasswordDto } from './dto/change-password.dto';

  @Controller('auth')
  export class AuthController {
    constructor(
      private readonly authService: AuthService,
    private readonly passwordReset: PasswordResetService,
    ) {}
  
    @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
    async register(
      @Body() dto: RegisterDto,
  
      @Headers('user-agent')
      userAgent?: string,
    ) {
      const data =
        await this.authService.register(
          dto,
          userAgent,
        );
  
      return {
        data,
      };
    }
  
    @Post('login')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
    @HttpCode(HttpStatus.OK)
    async login(
      @Body() dto: LoginDto,
  
      @Headers('user-agent')
      userAgent?: string,
    ) {
      const data =
        await this.authService.login(
          dto,
          userAgent,
        );
  
      return {
        data,
      };
    }
  
    @Post('refresh')
    @HttpCode(HttpStatus.OK)
    async refresh(
      @Body() dto: RefreshTokenDto,
    ) {
      const data =
        await this.authService.refresh(
          dto.refreshToken,
        );
  
      return {
        data,
      };
    }
  
    @Get('me')
    @UseGuards(AccessTokenGuard)
    async me(
      @Req()
      request: AuthenticatedRequest,
    ) {
      const data =
        await this.authService
          .getCurrentUser(
            request.auth.sub,
          );
  
      return {
        data,
      };
    }
    @Get('sessions')
@UseGuards(AccessTokenGuard)
async sessions(
  @Req()
  request: AuthenticatedRequest,
) {
  return {
    data:
      await this.authService
        .getSessions(
          request.auth.sub,
          request.auth.sid,
        ),
  };
}

@Post('logout')
@HttpCode(HttpStatus.NO_CONTENT)
@UseGuards(AccessTokenGuard)
async logout(
  @Req()
  request: AuthenticatedRequest,
): Promise<void> {
  await this.authService.logout(
    request.auth.sub,
    request.auth.sid,
  );
}

@Post('logout-all')
@HttpCode(HttpStatus.NO_CONTENT)
@UseGuards(AccessTokenGuard)
async logoutAll(
  @Req()
  request: AuthenticatedRequest,
): Promise<void> {
  await this.authService.logoutAll(
    request.auth.sub,
  );
}
@Post('change-password')
@HttpCode(HttpStatus.NO_CONTENT)
@UseGuards(AccessTokenGuard)
async changePassword(
  @Req()
  request: AuthenticatedRequest,

  @Body()
  dto: ChangePasswordDto,
): Promise<void> {
  await this.authService.changePassword(
    request.auth.sub,
    request.auth.sid,
    dto.currentPassword,
    dto.newPassword,
  );
}

  @Post('forgot-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  forgotPassword(@Body() dto: ForgotPasswordDto): void {
    this.passwordReset.requestCode(dto.email);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  resetPassword(@Body() dto: ResetPasswordDto): Promise<void> {
    return this.passwordReset.reset(dto.email, dto.code, dto.newPassword);
  }

  @Delete('sessions/:sessionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AccessTokenGuard)
  revokeSession(
    @Req() request: AuthenticatedRequest,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<void> {
    return this.authService.logout(request.auth.sub, sessionId);
  }
}
