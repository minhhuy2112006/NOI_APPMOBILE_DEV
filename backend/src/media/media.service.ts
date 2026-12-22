import { randomUUID } from 'node:crypto';
import { access, mkdir, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, count, eq, gt } from 'drizzle-orm';

import { DatabaseService } from '../database/database.service';
import { mediaFiles } from '../database/schema';
import { detectImageType, IMAGE_EXTENSIONS } from './image-signature';

const DAILY_PUBLIC_UPLOAD_LIMIT = 100;

@Injectable()
export class MediaService {
  readonly root: string;

  constructor(
    private readonly database: DatabaseService,
    config: ConfigService,
  ) {
    this.root = resolve(config.get<string>('UPLOAD_DIR') ?? 'uploads');
  }

  async saveImage(
    ownerUserId: string,
    buffer: Buffer,
    visibility: 'PUBLIC' | 'PRIVATE',
  ) {
    const mimeType = detectImageType(buffer);

    if (!mimeType) {
      throw new BadRequestException({
        code: 'IMAGE_TYPE_NOT_ALLOWED',
        message: 'Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP.',
      });
    }

    if (visibility === 'PUBLIC') {
      await this.enforceDailyLimit(ownerUserId);
    }

    const id = randomUUID();
    const storageKey = `${visibility.toLowerCase()}/${id}${IMAGE_EXTENSIONS[mimeType]}`;
    const fullPath = this.pathOf(storageKey);

    await mkdir(dirname(fullPath), { recursive: true });
    await writeFile(fullPath, buffer, { flag: 'wx' });

    try {
      await this.database.db.insert(mediaFiles).values({
        id,
        ownerUserId,
        visibility,
        storageKey,
        mimeType,
        sizeBytes: buffer.length,
      });
    } catch (error) {
      await unlink(fullPath).catch(() => undefined);
      throw error;
    }

    return { id, url: `/media/${id}`, mimeType, sizeBytes: buffer.length };
  }

  /** Trả đường dẫn file. Ảnh riêng tư phải được kiểm tra quyền trước khi gọi. */
  async getFile(id: string, visibility: 'PUBLIC' | 'PRIVATE') {
    const [file] = await this.database.db
      .select()
      .from(mediaFiles)
      .where(and(eq(mediaFiles.id, id), eq(mediaFiles.visibility, visibility)))
      .limit(1);

    if (file) {
      const fullPath = this.pathOf(file.storageKey);

      try {
        await access(fullPath);
        return { fullPath, mimeType: file.mimeType };
      } catch {
        // Rơi xuống lỗi 404 bên dưới.
      }
    }

    throw new NotFoundException({
      code: 'MEDIA_NOT_FOUND',
      message: 'Không tìm thấy ảnh.',
    });
  }

  async remove(id: string): Promise<void> {
    const [file] = await this.database.db
      .delete(mediaFiles)
      .where(eq(mediaFiles.id, id))
      .returning({ storageKey: mediaFiles.storageKey });

    if (file) {
      await unlink(this.pathOf(file.storageKey)).catch(() => undefined);
    }
  }

  private pathOf(storageKey: string): string {
    return join(this.root, storageKey);
  }

  private async enforceDailyLimit(ownerUserId: string): Promise<void> {
    const [row] = await this.database.db
      .select({ total: count() })
      .from(mediaFiles)
      .where(
        and(
          eq(mediaFiles.ownerUserId, ownerUserId),
          gt(mediaFiles.createdAt, new Date(Date.now() - 86_400_000)),
        ),
      );

    if ((row?.total ?? 0) >= DAILY_PUBLIC_UPLOAD_LIMIT) {
      throw new ConflictException({
        code: 'UPLOAD_LIMIT_REACHED',
        message: 'Bạn đã tải quá nhiều ảnh hôm nay. Vui lòng thử lại sau.',
      });
    }
  }
}
