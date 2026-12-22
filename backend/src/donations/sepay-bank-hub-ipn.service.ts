import { DonationPaymentsService } from './donation-payments.service';
import {
    BadRequestException,
    Injectable,
    ServiceUnavailableException,
    UnauthorizedException,
  } from '@nestjs/common';
  
  import {
    timingSafeEqual,
  } from 'node:crypto';
  
  import {
    eq,
  } from 'drizzle-orm';
  
  import {
    DatabaseService,
  } from '../database/database.service';
  
  import {
    organizationBankConnections,
  } from '../database/schema';
  
  export type SepayBankHubIpnPayload = {
    gateway: string;
  
    transaction_date: string;
  
    account_number: string;
  
    bank_account_xid: string;
  
    va:
      string
      | null;
  
    payment_code:
      string
      | null;
  
    content: string;
  
    transfer_type:
      'credit'
      | 'debit';
  
    amount: number;
  
    reference_code:
      string
      | null;
  
    accumulated: number;
  
    transaction_id: string;
  };
  
  @Injectable()
  export class SepayBankHubIpnService {
    constructor(
    private readonly database: DatabaseService,
    private readonly payments: DonationPaymentsService,
  ) {}
  
    /*
     * Xác thực request do SePay gửi.
     */
    verifyAuthorization(
      authorization:
        string
        | undefined,
    ) {
      const expectedKey =
        (
          process.env
            .SEPAY_BANKHUB_IPN_API_KEY
          ?? ''
        ).trim();
  
      if (!expectedKey) {
        throw new ServiceUnavailableException({
          code:
            'SEPAY_BANKHUB_IPN_NOT_CONFIGURED',
  
          message:
            'SePay Bank Hub IPN chưa được cấu hình.',
        });
      }
  
      if (!authorization) {
        throw new UnauthorizedException({
          code:
            'SEPAY_BANKHUB_IPN_UNAUTHORIZED',
  
          message:
            'Webhook không có thông tin xác thực.',
        });
      }
  
      const match =
        /^Apikey\s+(.+)$/i.exec(
          authorization.trim(),
        );
  
      if (!match?.[1]) {
        throw new UnauthorizedException({
          code:
            'SEPAY_BANKHUB_IPN_UNAUTHORIZED',
  
          message:
            'Webhook có thông tin xác thực không hợp lệ.',
        });
      }
  
      const suppliedKey =
        match[1].trim();
  
      /*
       * So sánh constant-time để tránh
       * timing attack với API key.
       */
      const suppliedBuffer =
        Buffer.from(
          suppliedKey,
        );
  
      const expectedBuffer =
        Buffer.from(
          expectedKey,
        );
  
      if (
        suppliedBuffer.length
        !== expectedBuffer.length
        || !timingSafeEqual(
          suppliedBuffer,
          expectedBuffer,
        )
      ) {
        throw new UnauthorizedException({
          code:
            'SEPAY_BANKHUB_IPN_UNAUTHORIZED',
  
          message:
            'Webhook có API key không hợp lệ.',
        });
      }
    }
  
    /* Ghi sổ giao dịch, sau đó tự khớp với khoản quyên góp theo mã. */
    async receive(
      payload:
        SepayBankHubIpnPayload,
    ) {
      this.validatePayload(
        payload,
      );
  
      const [bankConnection] =
        await this.database.db
          .select({
            id:
              organizationBankConnections.id,
          })
          .from(
            organizationBankConnections,
          )
          .where(
            eq(
              organizationBankConnections
                .providerBankAccountXid,
  
              payload.bank_account_xid,
            ),
          )
          .limit(1);
  
      /*
       * Debit không bao giờ được
       * tính là tiền donation nhận vào.
       */
      const matchStatus:
        | 'UNMATCHED'
        | 'ACCOUNT_MISMATCH'
        | 'IGNORED_DEBIT' =
          payload.transfer_type
          === 'debit'
            ? 'IGNORED_DEBIT'
            : bankConnection
              ? 'UNMATCHED'
              : 'ACCOUNT_MISMATCH';
  
      const transactionAt =
        this.parseTransactionDate(
          payload.transaction_date,
        );
  
      /*
       * Unique provider + transaction_id
       * bảo vệ cả trường hợp hai IPN
       * đến đồng thời.
       */
      await this.payments.recordBankTransaction({
          provider:
            'SEPAY_BANK_HUB',
  
          providerTransactionId:
            payload.transaction_id,
  
          bankConnectionId:
            bankConnection?.id
            ?? null,
  
          gateway:
            payload.gateway,
  
          bankAccountXid:
            payload.bank_account_xid,
  
          accountNumber:
            payload.account_number,
  
          virtualAccount:
            payload.va
            || null,
  
          paymentCode:
            payload.payment_code
            || null,
  
          content:
            payload.content,
  
          transferType:
            payload.transfer_type,
  
          amountVnd:
            payload.amount,
  
          referenceCode:
            payload.reference_code
            || null,
  
          accumulatedVnd:
            payload.accumulated
            ?? 0,
  
          transactionAt,
  
          matchStatus,
  
          rawPayload:
            payload,
        });
    }
  
    private validatePayload(
      payload:
        SepayBankHubIpnPayload,
    ) {
      if (
        !payload
        || !payload.transaction_id
        || !payload.bank_account_xid
        || !payload.account_number
        || !payload.gateway
        || !payload.transaction_date
        || typeof payload.content
          !== 'string'
        || (
          payload.transfer_type
          !== 'credit'
          && payload.transfer_type
          !== 'debit'
        )
        || typeof payload.amount
          !== 'number'
        || !Number.isSafeInteger(payload.amount)
        || payload.amount < 0
      ) {
        throw new BadRequestException({
          code:
            'SEPAY_BANKHUB_IPN_INVALID',
  
          message:
            'Payload SePay Bank Hub IPN không hợp lệ.',
        });
      }
    }
  
    /*
     * SePay có thể gửi:
     * 2026-11-03 12:30:00
     * hoặc ISO timestamp.
     */
    private parseTransactionDate(
      value:
        string,
    ) {
      const hasTimezone =
        /(?:Z|[+-]\d{2}:\d{2})$/i
          .test(
            value,
          );
  
      const normalized =
        hasTimezone
          ? value
          : `${value.replace(
              ' ',
              'T',
            )}+07:00`;
  
      const date =
        new Date(
          normalized,
        );
  
      if (
        Number.isNaN(
          date.getTime(),
        )
      ) {
        throw new BadRequestException({
          code:
            'SEPAY_BANKHUB_TRANSACTION_DATE_INVALID',
  
          message:
            'Thời gian giao dịch SePay không hợp lệ.',
        });
      }
  
      return date;
    }
  }