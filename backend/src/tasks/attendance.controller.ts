import { validationMessages } from '../common/validation-messages';
import { readMultipart } from '../media/read-multipart';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { createReadStream } from 'node:fs';
import {
    Body,
    BadRequestException,
    Controller,
    Get,
    Param,
    ParseEnumPipe,
    ParseUUIDPipe,
    Res,
    Post,
    Put,
    Req,
    UseGuards,
  } from '@nestjs/common';
  
  import type {
    FastifyReply,
    FastifyRequest,
  } from 'fastify';
  
  import type {
    AuthenticatedRequest,
  } from '../auth/auth.types';
  
  import {
    AccessTokenGuard,
  } from '../auth/guards/access-token.guard';
  
  import {
    AttendanceService,
  } from './attendance.service';
  
  import {
    AttendanceLocationDto,
  } from './dto/attendance-location.dto';
  
  import {
    ConfigureAttendanceDto,
  } from './dto/configure-attendance.dto';
  
  @Controller(
    'campaigns/:campaignId/attendance',
  )
  @UseGuards(
    AccessTokenGuard,
  )
  export class AttendanceController {
    constructor(
      private readonly attendanceService:
        AttendanceService,
    ) {}
  
    @Put('settings')
    configure(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Param(
        'campaignId',
        ParseUUIDPipe,
      )
      campaignId: string,
  
      @Body()
      dto:
        ConfigureAttendanceDto,
    ) {
      return this.attendanceService
        .configure(
          request.auth.sub,
          campaignId,
          dto,
        );
    }
  
    @Get('settings')
    getSettings(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Param(
        'campaignId',
        ParseUUIDPipe,
      )
      campaignId: string,
    ) {
      return this.attendanceService
        .getSettings(
          request.auth.sub,
          campaignId,
        );
    }
  
    @Post('check-in')
  async checkIn(
    @Req() request: AuthenticatedRequest & FastifyRequest,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
  ) {
    const { dto, photo } = await readAttendance(request);

    return this.attendanceService.checkIn(
      request.auth.sub,
      campaignId,
      dto,
      photo,
    );
  }
  
    @Post('check-out')
  async checkOut(
    @Req() request: AuthenticatedRequest & FastifyRequest,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
  ) {
    const { dto, photo } = await readAttendance(request);

    return this.attendanceService.checkOut(
      request.auth.sub,
      campaignId,
      dto,
      photo,
    );
  }
  
    @Get('mine')
    getMine(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Param(
        'campaignId',
        ParseUUIDPipe,
      )
      campaignId: string,
    ) {
      return this.attendanceService
        .getMine(
          request.auth.sub,
          campaignId,
        );
    }
  
    @Get()
    list(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Param(
        'campaignId',
        ParseUUIDPipe,
      )
      campaignId: string,
    ) {
      return this.attendanceService
        .list(
          request.auth.sub,
          campaignId,
        );
    }
  
    @Post(
      'applications/:applicationId/absent',
    )
    markAbsent(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Param(
        'campaignId',
        ParseUUIDPipe,
      )
      campaignId: string,
  
      @Param(
        'applicationId',
        ParseUUIDPipe,
      )
      applicationId: string,
    ) {
      return this.attendanceService
        .markAbsent(
          request.auth.sub,
          campaignId,
          applicationId,
        );
    }

  @Get(':attendanceId/photos/:kind')
  async getPhoto(
    @Req() request: AuthenticatedRequest & FastifyRequest,
    @Res() reply: FastifyReply,
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
    @Param('attendanceId', ParseUUIDPipe) attendanceId: string,
    @Param('kind', new ParseEnumPipe({ in: 'check-in', out: 'check-out' }))
    kind: 'check-in' | 'check-out',
  ) {
    const file = await this.attendanceService.getPhoto(
      request.auth.sub,
      campaignId,
      attendanceId,
      kind,
    );

    return reply
      .header('Content-Type', file.mimeType)
      .header('Cache-Control', 'private, no-store')
      .send(createReadStream(file.fullPath));
  }
}

@Controller('me/attendance')
@UseGuards(AccessTokenGuard)
export class MyAttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get()
  async list(@Req() request: AuthenticatedRequest) {
    return { data: await this.attendanceService.listMine(request.auth.sub) };
  }
}

/** Ứng dụng gửi multipart kèm ảnh; JSON vẫn được chấp nhận khi không cần ảnh. */
async function readAttendance(
  request: FastifyRequest,
): Promise<{ dto: AttendanceLocationDto; photo: Buffer | null }> {
  const { file, fields } = request.isMultipart()
    ? await readMultipart(request)
    : { file: null, fields: request.body ?? {} };
  const dto = plainToInstance(AttendanceLocationDto, fields);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

  if (errors.length > 0) {
    throw new BadRequestException(validationMessages(errors));
  }

  return { dto, photo: file };
}
