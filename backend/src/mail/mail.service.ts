import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;

  constructor(private readonly config: ConfigService) {
    const url = config.get<string>('SMTP_URL');

    this.from = config.get<string>('MAIL_FROM') ?? 'NOI <no-reply@localhost>';
    this.transporter = url ? nodemailer.createTransport(url) : null;
  }

  get enabled(): boolean {
    return this.transporter !== null;
  }

  async send(to: string, subject: string, text: string): Promise<void> {
    if (!this.transporter) {
      // Chỉ in nội dung ở máy phát triển; production không có SMTP là lỗi cấu hình.
      if (this.config.get<string>('NODE_ENV') === 'development') {
        this.logger.warn(`[SMTP chưa cấu hình] ${subject}\n${text}`);
      } else {
        this.logger.error('SMTP_URL is not configured; email was not sent');
      }
      return;
    }

    await this.transporter.sendMail({ from: this.from, to, subject, text });
  }
}
