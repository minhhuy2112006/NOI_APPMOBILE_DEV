import {
    BadRequestException,
    Controller,
    Get,
    Param,
    ParseUUIDPipe,
    Post,
    Req,
    Res,
    UseGuards,
  } from '@nestjs/common';
  
  import {
    createReadStream,
  } from 'node:fs';
  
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
    TaskEvidenceService,
  } from './task-evidence.service';
  import {
    MAX_UPLOAD_BYTES,
  } from '../common/configure-app';
  
  @Controller()
  @UseGuards(
    AccessTokenGuard,
  )
  export class TaskEvidenceController {
    constructor(
      private readonly evidenceService:
        TaskEvidenceService,
    ) {}
  
    @Post(
      'task-assignments/:assignmentId/evidence',
    )
    async upload(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Param(
        'assignmentId',
        ParseUUIDPipe,
      )
      assignmentId: string,
    ) {
      const file =
        await request.file();
  
      if (!file) {
        throw new BadRequestException({
          code:
            'TASK_EVIDENCE_FILE_REQUIRED',
  
          message:
            'Vui lòng tải lên file minh chứng.',
        });
      }
  
      if (
        file.fieldname !==
        'file'
      ) {
        throw new BadRequestException({
          code:
            'TASK_EVIDENCE_INVALID_FIELD',
  
          message:
            'File phải được gửi bằng field "file".',
        });
      }
  
      const allowedMimeTypes =
        new Set([
          'image/jpeg',
          'image/png',
          'image/webp',
        ]);
  
      if (
        !allowedMimeTypes.has(
          file.mimetype,
        )
      ) {
        throw new BadRequestException({
          code:
            'TASK_EVIDENCE_FILE_TYPE_NOT_ALLOWED',
  
          message:
            'Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP.',
        });
      }
  
      let buffer:
        Buffer;
  
      try {
        buffer =
          await file.toBuffer();
      } catch {
        throw new BadRequestException({
          code:
            'TASK_EVIDENCE_FILE_READ_FAILED',
  
          message:
            'Không thể đọc file hoặc file vượt giới hạn cho phép.',
        });
      }
  
      if (
        buffer.length === 0
      ) {
        throw new BadRequestException({
          code:
            'TASK_EVIDENCE_FILE_EMPTY',
  
          message:
            'File minh chứng rỗng.',
        });
      }
  
      /*
       * Multipart đã giới hạn dung lượng cho mọi loại tệp.
       * Giữ thêm lớp kiểm tra tại business boundary.
       */
      if (
        buffer.length
        > MAX_UPLOAD_BYTES
      ) {
        throw new BadRequestException({
          code:
            'TASK_EVIDENCE_FILE_TOO_LARGE',
  
          message:
            'Ảnh minh chứng tối đa 5 MB.',
        });
      }
  
      return this.evidenceService
        .upload(
          request.auth.sub,
          assignmentId,
          {
            filename:
              file.filename,
  
            mimetype:
              file.mimetype,
  
            buffer,
          },
        );
    }
  
    @Get(
      'task-assignments/:assignmentId/evidence',
    )
    list(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Param(
        'assignmentId',
        ParseUUIDPipe,
      )
      assignmentId: string,
    ) {
      return this.evidenceService
        .list(
          request.auth.sub,
          assignmentId,
        );
    }
  
    @Get(
      'task-evidence/:evidenceId/file',
    )
    async getFile(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Res()
      reply:
        FastifyReply,
  
      @Param(
        'evidenceId',
        ParseUUIDPipe,
      )
      evidenceId: string,
    ) {
      const evidence =
        await this.evidenceService
          .getFile(
            request.auth.sub,
            evidenceId,
          );
  
      reply.header(
        'Content-Type',
        evidence.mimeType,
      );
  
      reply.header(
        'Content-Disposition',
        `inline; filename="${encodeURIComponent(
          evidence.originalFilename,
        )}"`,
      );
  
      return reply.send(
        createReadStream(
          evidence.fullPath,
        ),
      );
    }
  }