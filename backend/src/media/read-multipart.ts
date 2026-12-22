import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';

/** Đọc một ảnh (tùy chọn) cùng các trường text của multipart/form-data. */
export async function readMultipart(request: FastifyRequest): Promise<{
  file: Buffer | null;
  fields: Record<string, string>;
}> {
  if (!request.isMultipart()) {
    throw new BadRequestException({
      code: 'MULTIPART_REQUIRED',
      message: 'Yêu cầu phải ở dạng multipart/form-data.',
    });
  }

  const fields: Record<string, string> = {};
  let file: Buffer | null = null;

  try {
    for await (const part of request.parts()) {
      if (part.type === 'file') {
        file = await part.toBuffer();
      } else if (typeof part.value === 'string') {
        fields[part.fieldname] = part.value;
      }
    }
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode === 413) {
      throw new PayloadTooLargeException({
        code: 'IMAGE_TOO_LARGE',
        message: 'Ảnh tối đa 5 MB.',
      });
    }

    throw new BadRequestException({
      code: 'MULTIPART_INVALID',
      message: 'Không đọc được dữ liệu tải lên.',
    });
  }

  return { file, fields };
}
