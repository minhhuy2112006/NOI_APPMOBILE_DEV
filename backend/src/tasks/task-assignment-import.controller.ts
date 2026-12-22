import { createReadStream } from 'node:fs';
  import { resolve } from 'node:path';

  import {
    BadRequestException,
    Controller,
    Get,
    Param,
    ParseUUIDPipe,
    Post,
    Query,
    Req,
    Res,
    UseGuards,
  } from '@nestjs/common';
  
  import type {
    FastifyReply,
    FastifyRequest,
  } from 'fastify';
  
  import {
    AccessTokenGuard,
  } from '../auth/guards/access-token.guard';
  
  import type {
    AuthenticatedRequest,
  } from '../auth/auth.types';
  
  import {
    TaskAssignmentImportService,
  } from './task-assignment-import.service';
  
  const TEMPLATE_PATH = resolve(
    __dirname,
    '../../templates/task-assignment/Mau_Phan_Cong_NOI.xlsx',
  );

  /** File Excel mẫu, mở trực tiếp bằng trình duyệt nên không cần đăng nhập. */
  @Controller('public/templates')
  export class TaskAssignmentTemplateController {
    @Get('task-assignments.xlsx')
    download(@Res() reply: FastifyReply) {
      return reply
        .header(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
        .header(
          'Content-Disposition',
          'attachment; filename="Mau_Phan_Cong_NOI.xlsx"',
        )
        .send(createReadStream(TEMPLATE_PATH));
    }
  }

  @Controller(
    'campaigns/:campaignId/task-assignments',
  )
  @UseGuards(
    AccessTokenGuard,
  )
  export class TaskAssignmentImportController {
    constructor(
      private readonly importService:
        TaskAssignmentImportService,
    ) {}
  
    /*
     * Upload bảng phân công Excel.
     *
     * Preview:
     * POST .../import?preview=true
     *
     * Import thật:
     * POST .../import
     */
    @Post('import')
    async importExcel(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Param(
        'campaignId',
        ParseUUIDPipe,
      )
      campaignId: string,
  
      @Query('preview')
      previewValue?: string,
    ) {
      /*
       * ---------------------------------------------
       * 1. VALIDATE QUERY preview
       * ---------------------------------------------
       *
       * Chỉ chấp nhận:
       *
       * preview=true
       * preview=false
       * hoặc không truyền preview.
       */
      if (
        previewValue !== undefined
        && previewValue !== 'true'
        && previewValue !== 'false'
      ) {
        throw new BadRequestException({
          code:
            'INVALID_PREVIEW_VALUE',
  
          message:
            'preview chỉ được nhận giá trị true hoặc false.',
        });
      }
  
      const preview =
        previewValue === 'true';
  
      /*
       * ---------------------------------------------
       * 2. LẤY FILE MULTIPART
       * ---------------------------------------------
       */
      const file =
        await request.file({
          limits: {
            fileSize: 1024 * 1024,
          },
        });
  
      if (!file) {
        throw new BadRequestException({
          code:
            'EXCEL_FILE_REQUIRED',
  
          message:
            'Vui lòng tải lên file Excel.',
        });
      }
  
      /*
       * Frontend phải gửi field:
       *
       * file
       *
       * Không nhận tên field tùy ý.
       */
      if (
        file.fieldname !== 'file'
      ) {
        throw new BadRequestException({
          code:
            'INVALID_FILE_FIELD',
  
          message:
            'File Excel phải được gửi bằng field "file".',
        });
      }
  
      /*
       * ---------------------------------------------
       * 3. KIỂM TRA TÊN FILE
       * ---------------------------------------------
       *
       * Phase 6G chỉ hỗ trợ .xlsx.
       *
       * Không nhận:
       * .xls
       * .xlsm
       * .csv
       */
      const filename =
        file.filename
          .trim()
          .toLowerCase();
  
      if (
        !filename.endsWith(
          '.xlsx',
        )
      ) {
        throw new BadRequestException({
          code:
            'INVALID_EXCEL_FILE_TYPE',
  
          message:
            'Chỉ hỗ trợ file Excel định dạng .xlsx.',
        });
      }
  
      /*
       * ---------------------------------------------
       * 4. MIME TYPE
       * ---------------------------------------------
       *
       * Một số browser/client gửi application/octet-stream,
       * nên không ép chỉ đúng một MIME duy nhất.
       *
       * Nội dung file thật vẫn được ExcelJS kiểm lại
       * trong parseWorkbook().
       */
      const allowedMimeTypes =
        new Set([
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/octet-stream',
        ]);
  
      if (
        file.mimetype
        && !allowedMimeTypes.has(
          file.mimetype,
        )
      ) {
        throw new BadRequestException({
          code:
            'INVALID_EXCEL_MIME_TYPE',
  
          message:
            'Loại file tải lên không phải Excel .xlsx hợp lệ.',
        });
      }
  
      /*
       * ---------------------------------------------
       * 5. ĐỌC FILE THÀNH BUFFER
       * ---------------------------------------------
       *
       * @fastify/multipart đã giới hạn:
       *
       * files = 1
       * fileSize = 1 MB
       */
      let buffer: Buffer;
  
      try {
        buffer =
          await file.toBuffer();
      } catch {
        throw new BadRequestException({
          code:
            'EXCEL_FILE_READ_FAILED',
  
          message:
            'Không thể đọc file Excel hoặc file vượt quá giới hạn cho phép.',
        });
      }
  
      /*
       * Không nhận file rỗng.
       */
      if (
        buffer.length === 0
      ) {
        throw new BadRequestException({
          code:
            'EXCEL_FILE_EMPTY',
  
          message:
            'File Excel không có dữ liệu.',
        });
      }
  
      /*
       * ---------------------------------------------
       * 6. GỌI BUSINESS SERVICE
       * ---------------------------------------------
       *
       * Controller không tự:
       *
       * - đọc worksheet
       * - tìm task
       * - tìm volunteer
       * - validate position
       * - tạo assignment
       *
       * Những việc đó thuộc ImportService.
       */
      const result =
        await this.importService
          .importExcel(
            request.auth.sub,
            campaignId,
            buffer,
            preview,
          );
  
      return {
        data:
          result,
      };
    }
  }