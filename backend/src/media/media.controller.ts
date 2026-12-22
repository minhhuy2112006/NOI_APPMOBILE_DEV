import { createReadStream } from 'node:fs';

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
import type { FastifyReply } from 'fastify';

import type { AuthenticatedRequest } from '../auth/auth.types';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { MediaService } from './media.service';
import { readMultipart } from './read-multipart';

@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post()
  @UseGuards(AccessTokenGuard)
  async upload(@Req() request: AuthenticatedRequest) {
    const { file } = await readMultipart(request);

    if (!file || file.length === 0) {
      throw new BadRequestException({
        code: 'IMAGE_REQUIRED',
        message: 'Vui lòng chọn ảnh.',
      });
    }

    return {
      data: await this.media.saveImage(request.auth.sub, file, 'PUBLIC'),
    };
  }

  @Get(':mediaId')
  async get(
    @Param('mediaId', ParseUUIDPipe) mediaId: string,
    @Res() reply: FastifyReply,
  ) {
    const file = await this.media.getFile(mediaId, 'PUBLIC');

    return reply
      .header('Content-Type', file.mimeType)
      .header('Cache-Control', 'public, max-age=31536000, immutable')
      .send(createReadStream(file.fullPath));
  }
}
