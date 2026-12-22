import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';

type ErrorBody = {
  code: string;
  message: string;
  details?: unknown;
  requestId: string;
  [key: string]: unknown;
};

const DEFAULT_ERRORS: Record<number, { code: string; message: string }> = {
  400: { code: 'BAD_REQUEST', message: 'Yêu cầu không hợp lệ.' },
  401: { code: 'UNAUTHORIZED', message: 'Vui lòng đăng nhập để tiếp tục.' },
  403: { code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện.' },
  404: { code: 'NOT_FOUND', message: 'Không tìm thấy nội dung yêu cầu.' },
  413: { code: 'PAYLOAD_TOO_LARGE', message: 'Dữ liệu gửi lên quá lớn.' },
  415: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Định dạng không hỗ trợ.' },
  429: {
    code: 'TOO_MANY_REQUESTS',
    message: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.',
  },
};

/**
 * Mọi lỗi trả về cùng một dạng `{ code, message, requestId }`.
 * Lỗi ngoài dự kiến được ghi log đầy đủ nhưng không lộ chi tiết ra ngoài.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<FastifyRequest>();
    const reply = http.getResponse<FastifyReply>();
    const requestId = String(request.id);
    const { status, body } = this.describe(exception, requestId);

    // Lỗi 5xx có chủ đích (dịch vụ chưa bật, đối tác lỗi) đã được mô tả rõ.
    if (!(exception instanceof HttpException) && status >= 500) {
      this.logger.error(
        { err: exception, requestId, method: request.method, url: request.url },
        'Unhandled request error',
      );
    }

    if (!reply.sent) {
      void reply.status(status).send(body);
    }
  }

  private describe(
    exception: unknown,
    requestId: string,
  ): { status: number; body: ErrorBody } {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse();

      if (typeof response === 'object' && response !== null) {
        const payload = response as Record<string, unknown>;

        // Lỗi nghiệp vụ đã có mã riêng: giữ nguyên.
        if (typeof payload.code === 'string') {
          return {
            status,
            body: {
              ...payload,
              code: payload.code,
              message: typeof payload.message === 'string' ? payload.message : '',
              requestId,
            },
          };
        }

        if (Array.isArray(payload.message)) {
          return {
            status,
            body: {
              code: 'VALIDATION_FAILED',
              message: 'Thông tin chưa hợp lệ. Vui lòng kiểm tra lại.',
              details: payload.message,
              requestId,
            },
          };
        }
      }

      return { status, body: { ...this.fallback(status), requestId } };
    }

    // Lỗi của Fastify và plugin (quá dung lượng, sai content-type...).
    const statusCode = (exception as { statusCode?: unknown } | null)
      ?.statusCode;

    if (
      typeof statusCode === 'number' &&
      statusCode >= 400 &&
      statusCode < 500
    ) {
      return {
        status: statusCode,
        body: { ...this.fallback(statusCode), requestId },
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: { ...this.fallback(500), requestId },
    };
  }

  private fallback(status: number): { code: string; message: string } {
    return (
      DEFAULT_ERRORS[status] ??
      (status < 500
        ? DEFAULT_ERRORS[400]
        : {
            code: 'INTERNAL_ERROR',
            message: 'Hệ thống đang gặp sự cố. Vui lòng thử lại sau.',
          })
    );
  }
}
