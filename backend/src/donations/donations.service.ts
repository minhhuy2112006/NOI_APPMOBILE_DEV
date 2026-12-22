import { creditedAmount } from './credited-amount';
import type { PaginationDto } from '../common/pagination.dto';
import {
    ConflictException,
    Injectable,
    NotFoundException,
  } from '@nestjs/common';
  
  import {
    randomUUID,
  } from 'node:crypto';
  
  import {
    and,
    count,
    desc,
    eq,
    sql,
  } from 'drizzle-orm';
  
  import {
    DatabaseService,
  } from '../database/database.service';
  
  import {
    campaignDonationSettings,
    campaigns,
    donationPayments,
    donations,
    organizations,
    organizationBankConnections,
    users,
  } from '../database/schema';
  
  import {
    OrganizationAuthorizationService,
  } from '../organizations/organization-authorization.service';
  
  import {
    ORGANIZATION_PERMISSIONS,
  } from '../organizations/organization-permissions';
  
  import {
    ConfigureDonationDto,
  } from './dto/configure-donation.dto';
  
  import {
    CreateDonationDto,
  } from './dto/create-donation.dto';
  
  import {
    VnpayService,
  } from './vnpay.service';
  
  const DONATION_VIEW = {
  donationId: donations.id,
  campaignId: donations.campaignId,
  reference: donations.reference,
  amountVnd: donations.amountVnd,
  receivedAmountVnd: donations.receivedAmountVnd,
  anonymous: donations.anonymous,
  message: donations.message,
  donationStatus: donations.status,
  hasLatePayment: donations.hasLatePayment,
  expiresAt: donations.expiresAt,
  paidAt: donations.paidAt,
  createdAt: donations.createdAt,
};

@Injectable()
  export class DonationsService {
    constructor(
      private readonly database:
        DatabaseService,
  
      private readonly authorization:
        OrganizationAuthorizationService,
  
      private readonly vnpay:
        VnpayService,
    ) {}
  
    async configure(
      requestingUserId:
        string,
  
      campaignId:
        string,
  
      dto:
        ConfigureDonationDto,
    ) {
      const campaign =
        await this.getCampaign(
          campaignId,
        );
  
      await this.authorization
        .requirePermission(
          requestingUserId,
          campaign.organizationId,
          ORGANIZATION_PERMISSIONS
            .MANAGE_CAMPAIGN,
        );
      
        /*
        * Campaign chỉ được dùng bank account
        * thuộc chính organization của nó.
        */
       // Chỉ tổ chức đã được NOI xác minh mới được nhận tiền quyên góp.
    if (dto.enabled) {
      const [organization] = await this.database.db
        .select({ verificationStatus: organizations.verificationStatus })
        .from(organizations)
        .where(eq(organizations.id, campaign.organizationId))
        .limit(1);

      if (organization?.verificationStatus !== 'VERIFIED') {
        throw new ConflictException({
          code: 'ORGANIZATION_NOT_VERIFIED',
          message: 'Tổ chức cần được NOI xác minh trước khi nhận quyên góp.',
        });
      }
    }

    const [bankConnection] =
         await this.database.db
           .select({
             id:
               organizationBankConnections.id,
       
             organizationId:
               organizationBankConnections
                 .organizationId,
       
             active: organizationBankConnections.active,
            qrReady: organizationBankConnections.qrReady,
          })
           .from(
             organizationBankConnections,
           )
           .where(
             eq(
               organizationBankConnections.id,
               dto.bankConnectionId,
             ),
           )
           .limit(1);
       
       if (!bankConnection) {
         throw new NotFoundException({
           code:
             'BANK_CONNECTION_NOT_FOUND',
       
           message:
             'Không tìm thấy tài khoản ngân hàng đã liên kết.',
         });
       }
       
       /*
        * Chặn lấy tài khoản ngân hàng
        * của organization khác.
        */
       if (
         bankConnection.organizationId
         !== campaign.organizationId
       ) {
         throw new ConflictException({
           code:
             'BANK_CONNECTION_ORGANIZATION_MISMATCH',
       
           message:
             'Tài khoản ngân hàng không thuộc tổ chức của chiến dịch.',
         });
       }
       
       // Tài khoản đã ngừng vẫn phải tắt được quyên góp.
      if (dto.enabled && !bankConnection.active) {
        throw new ConflictException({
          code: 'BANK_CONNECTION_INACTIVE',
       
           message:
             'Tài khoản ngân hàng đã bị ngừng kết nối.',
         });
       }

      if (dto.enabled && !bankConnection.qrReady) {
        throw new ConflictException({
          code: 'BANK_CONNECTION_QR_NOT_READY',
          message:
            'Tài khoản này chưa sẵn sàng tạo mã QR. Hãy cập nhật liên kết hoặc chọn tài khoản khác.',
        });
      }

      if (
        campaign.status === 'COMPLETED' ||
        campaign.status === 'CANCELLED'
      ) {
        throw new ConflictException({
          code:
            'DONATION_CONFIGURATION_CLOSED',
  
          message:
            'Chiến dịch đã đóng, không thể thay đổi cấu hình đóng góp.',
        });
      }
  
      if (
        dto.minAmountVnd
        > dto.maxAmountVnd
      ) {
        throw new ConflictException({
          code:
            'DONATION_AMOUNT_RANGE_INVALID',
  
          message:
            'Số tiền tối thiểu không được lớn hơn số tiền tối đa.',
        });
      }
  
      const opensAt =
        dto.opensAt
          ? new Date(
              dto.opensAt,
            )
          : null;
  
      const closesAt =
        dto.closesAt
          ? new Date(
              dto.closesAt,
            )
          : null;
  
      
  
      if (
        opensAt
        && closesAt
        && closesAt.getTime()
          <= opensAt.getTime()
      ) {
        throw new ConflictException({
          code:
            'DONATION_WINDOW_INVALID',
  
          message:
            'Thời gian đóng nhận đóng góp phải sau thời gian mở.',
        });
      }
  
      const [settings] =
        await this.database.db
          .insert(
            campaignDonationSettings,
          )
          .values({
            campaignId,
            
            bankConnectionId:
              dto.bankConnectionId,

            enabled:
              dto.enabled,
  
            goalAmountVnd:
              dto.goalAmountVnd
              ?? null,
  
            minAmountVnd:
              dto.minAmountVnd,
  
            maxAmountVnd:
              dto.maxAmountVnd,
  
            allowAnonymous:
              dto.allowAnonymous,
            
            donationExpiresMinutes:
              dto.donationExpiresMinutes,

            opensAt,
  
            closesAt,
  
            updatedAt:
              new Date(),
          })
          .onConflictDoUpdate({
            target:
              campaignDonationSettings
                .campaignId,
  
            set: {
              bankConnectionId:
                dto.bankConnectionId,

              enabled:
                dto.enabled,
  
              goalAmountVnd:
                dto.goalAmountVnd
                ?? null,
  
              minAmountVnd:
                dto.minAmountVnd,
  
              maxAmountVnd:
                dto.maxAmountVnd,
  
              allowAnonymous:
                dto.allowAnonymous,
              
              donationExpiresMinutes:
                dto.donationExpiresMinutes,

              opensAt,
  
              closesAt,
  
              updatedAt:
                new Date(),
            },
          })
          .returning();
  
      return settings;
    }
  
    async getSettings(
      requestingUserId:
        string,
  
      campaignId:
        string,
    ) {
      const campaign =
        await this.getCampaign(
          campaignId,
        );
  
      await this.authorization
        .requirePermission(
          requestingUserId,
          campaign.organizationId,
          ORGANIZATION_PERMISSIONS
            .MANAGE_CAMPAIGN,
        );
  
      return this
        .getDonationSettings(
          campaignId,
        );
    }
  
    async createDonation(
      donorUserId: string,
      campaignId: string,
      dto: CreateDonationDto,
    ) {
      const campaign =
        await this.getCampaign(
          campaignId,
        );
    
      if (
        campaign.status !== 'PUBLISHED'
        && campaign.status !== 'ONGOING'
      ) {
        throw new ConflictException({
          code:
            'CAMPAIGN_NOT_ACCEPTING_DONATIONS',
    
          message:
            'Chiến dịch hiện không nhận đóng góp.',
        });
      }
    
      const settings =
        await this
          .getDonationSettings(
            campaignId,
          );
    
      if (!settings.enabled) {
        throw new ConflictException({
          code:
            'DONATIONS_DISABLED',
    
          message:
            'Chiến dịch hiện không bật chức năng nhận đóng góp.',
        });
      }
    
      const now =
        new Date();
    
      if (
        settings.opensAt
        && now.getTime()
          < settings.opensAt.getTime()
      ) {
        throw new ConflictException({
          code:
            'DONATION_NOT_OPEN',
    
          message:
            'Chưa đến thời gian nhận đóng góp.',
        });
      }
    
      if (
        settings.closesAt
        && now.getTime()
          > settings.closesAt.getTime()
      ) {
        throw new ConflictException({
          code:
            'DONATION_CLOSED',
    
          message:
            'Đã hết thời gian nhận đóng góp.',
        });
      }
    
      if (
        dto.amountVnd
          < settings.minAmountVnd
        || dto.amountVnd
          > settings.maxAmountVnd
      ) {
        throw new ConflictException({
          code:
            'DONATION_AMOUNT_OUT_OF_RANGE',
    
          message:
            `Số tiền đóng góp phải từ ${settings.minAmountVnd.toLocaleString('vi-VN')}đ đến ${settings.maxAmountVnd.toLocaleString('vi-VN')}đ.`,
        });
      }
    
      const anonymous =
        dto.anonymous
        ?? false;
    
      if (
        anonymous
        && !settings.allowAnonymous
      ) {
        throw new ConflictException({
          code:
            'ANONYMOUS_DONATION_NOT_ALLOWED',
    
          message:
            'Chiến dịch không cho phép đóng góp ẩn danh.',
        });
      }
    
      /*
       * Campaign Bank QR bắt buộc phải
       * có bank connection.
       */
      if (
        !settings.bankConnectionId
      ) {
        throw new ConflictException({
          code:
            'DONATION_BANK_NOT_CONFIGURED',
    
          message:
            'Chiến dịch chưa cấu hình tài khoản nhận đóng góp.',
        });
      }
    
      const [bankConnection] =
        await this.database.db
          .select({
            id:
              organizationBankConnections.id,
    
            organizationId:
              organizationBankConnections
                .organizationId,
    
            providerBankAccountXid:
              organizationBankConnections
                .providerBankAccountXid,
    
            brandName:
              organizationBankConnections
                .brandName,
    
            bankBin:
              organizationBankConnections
                .bankBin,
    
            bankCode:
              organizationBankConnections
                .bankCode,
    
            qrReady:
              organizationBankConnections
                .qrReady,
    
            qrAccountNumber:
              organizationBankConnections
                .qrAccountNumber,
    
            qrAccountHolderName:
              organizationBankConnections
                .qrAccountHolderName,
    
            qrMemoPrefix:
              organizationBankConnections
                .qrMemoPrefix,
    
            active:
              organizationBankConnections
                .active,
          })
          .from(
            organizationBankConnections,
          )
          .where(
            eq(
              organizationBankConnections.id,
              settings.bankConnectionId,
            ),
          )
          .limit(1);
    
      if (!bankConnection) {
        throw new ConflictException({
          code:
            'DONATION_BANK_CONNECTION_NOT_FOUND',
    
          message:
            'Không tìm thấy tài khoản nhận đóng góp.',
        });
      }
    
      /*
       * Không bao giờ cho campaign
       * sử dụng account của organization khác.
       */
      if (
        bankConnection.organizationId
        !== campaign.organizationId
      ) {
        throw new ConflictException({
          code:
            'DONATION_BANK_ORGANIZATION_MISMATCH',
    
          message:
            'Tài khoản nhận tiền không thuộc tổ chức của chiến dịch.',
        });
      }
    
      if (
        !bankConnection.active
      ) {
        throw new ConflictException({
          code:
            'DONATION_BANK_CONNECTION_INACTIVE',
    
          message:
            'Tài khoản nhận đóng góp hiện không hoạt động.',
        });
      }
    
      if (
        !bankConnection.qrReady
        || !bankConnection
          .qrAccountNumber
      ) {
        throw new ConflictException({
          code:
            'DONATION_BANK_QR_NOT_READY',
    
          message:
            'Tài khoản ngân hàng chưa sẵn sàng tạo VietQR.',
        });
      }
    
      /*
       * Mã đối soát duy nhất.
       *
       * Ví dụ:
       * NOI7A91F02B6C3D
       */
      const reference =
        `NOI${randomUUID()
          .replace(
            /-/g,
            '',
          )
          .slice(
            0,
            12,
          )
          .toUpperCase()}`;
    
      /*
       * Một số bank cần prefix như SEVQR.
       */
      const transferDescription =
        `${
          bankConnection
            .qrMemoPrefix
          ?? ''
        }${reference}`
          .trim();
    
      /*
       * URL VietQR động.
       */
      const qrParams =
        new URLSearchParams({
          acc:
            bankConnection
              .qrAccountNumber,
    
          bank:
            bankConnection.bankCode
            || bankConnection.bankBin,
    
          amount:
            String(
              dto.amountVnd,
            ),
    
          des:
            transferDescription,
    
          template:
            'compact',
    
          showinfo:
            'true',
        });
    
      const qrUrl =
        `https://vietqr.app/img?${qrParams.toString()}`;
    
      const expiresAt =
        new Date(
          now.getTime()
          + (
            settings
              .donationExpiresMinutes
            * 60
            * 1000
          ),
        );
    
      const [donation] =
        await this.database.db
          .insert(
            donations,
          )
          .values({
            campaignId,
    
            donorUserId,
    
            bankConnectionId:
              bankConnection.id,
    
            reference,
    
            amountVnd:
              dto.amountVnd,
    
            receivedAmountVnd:
              0,
    
            anonymous,
    
            message:
              dto.message
                ?.trim()
              || null,
    
            status:
              'PENDING_PAYMENT',
    
            /*
             * Snapshot recipient.
             */
            providerBankAccountXid:
              bankConnection
                .providerBankAccountXid,
    
            recipientBankBin:
              bankConnection.bankBin,
    
            recipientBankCode:
              bankConnection.bankCode,
    
            recipientBrandName:
              bankConnection.brandName,
    
            recipientAccountNumber:
              bankConnection
                .qrAccountNumber,
    
            recipientAccountHolderName:
              bankConnection
                .qrAccountHolderName,
    
            transferDescription,
    
            qrUrl,
    
            expiresAt,
          })
          .returning();
    
      if (!donation) {
        throw new Error(
          'DONATION_CREATE_FAILED',
        );
      }
    
      return {
        donationId:
          donation.id,
    
        campaignId:
          donation.campaignId,
    
        reference:
          donation.reference,
    
        status:
          donation.status,
    
        amountVnd:
          donation.amountVnd,
    
        receivedAmountVnd:
          donation.receivedAmountVnd,
    
        expiresAt:
          donation.expiresAt,
    
        transferDescription:
          donation.transferDescription,
    
        recipient: {
          bank:
            donation
              .recipientBrandName,
    
          bankCode:
            donation
              .recipientBankCode,
    
          accountNumber:
            donation
              .recipientAccountNumber,
    
          accountHolderName:
            donation
              .recipientAccountHolderName,
        },
    
        qrUrl:
          donation.qrUrl,
      };
    }
  
    /*
     * VNPAY IPN là nguồn sự thật
     * để backend cập nhật giao dịch.
     *
     * Frontend redirect thành công
     * KHÔNG được tự đổi donation SUCCESS.
     */
    async processVnpayIpn(
      input:
        Record<
          string,
          unknown
        >,
    ) {
      try {
        const params =
          this.vnpay
            .normalizeQuery(
              input,
            );
  
        if (
          !this.vnpay
            .verifySignature(
              params,
            )
        ) {
          return {
            RspCode:
              '97',
  
            Message:
              'Invalid Checksum',
          };
        }
  
        const txnRef =
          params
            .vnp_TxnRef;
  
        if (!txnRef) {
          return {
            RspCode:
              '01',
  
            Message:
              'Order not found',
          };
        }
  
        const [record] =
          await this.database.db
            .select({
              paymentId:
                donationPayments.id,
  
              paymentStatus:
                donationPayments.status,
  
              paymentAmountVnd:
                donationPayments
                  .amountVnd,
  
              donationId:
                donations.id,
  
              donationStatus:
                donations.status,
            })
            .from(
              donationPayments,
            )
            .innerJoin(
              donations,
              eq(
                donationPayments
                  .donationId,
                donations.id,
              ),
            )
            .where(
              eq(
                donationPayments
                  .providerTxnRef,
                txnRef,
              ),
            )
            .limit(1);
  
        if (!record) {
          return {
            RspCode:
              '01',
  
            Message:
              'Order not found',
          };
        }
  
        const providerAmount =
          Number(
            params
              .vnp_Amount,
          );
  
        const expectedAmount =
          record
            .paymentAmountVnd
          * 100;
  
        if (
          !Number.isFinite(
            providerAmount,
          )
          || providerAmount
            !== expectedAmount
        ) {
          return {
            RspCode:
              '04',
  
            Message:
              'Invalid amount',
          };
        }
  
        if (
          record.paymentStatus
          !== 'PENDING'
        ) {
          return {
            RspCode:
              '02',
  
            Message:
              'Order already confirmed',
          };
        }
  
        const responseCode =
          params
            .vnp_ResponseCode
          ?? '';
  
        const transactionStatus =
          params
            .vnp_TransactionStatus
          ?? '';
  
        const success =
          responseCode ===
            '00'
          && transactionStatus ===
            '00';
  
        const cancelled =
          responseCode ===
            '24';
  
        const newStatus:
          'SUCCESS'
          | 'FAILED'
          | 'CANCELLED' =
            success
              ? 'SUCCESS'
              : cancelled
                ? 'CANCELLED'
                : 'FAILED';
  
        const paidAt =
          success
            ? (
                this.vnpay
                  .parsePayDate(
                    params
                      .vnp_PayDate,
                  )
                ?? new Date()
              )
            : null;
  
        const processed =
          await this.database.db
            .transaction(
              async (
                tx,
              ) => {
                /*
                 * Conditional update:
                 * hai IPN tới cùng lúc
                 * chỉ một request được xử lý.
                 */
                const [
                  updatedPayment,
                ] =
                  await tx
                    .update(
                      donationPayments,
                    )
                    .set({
                      status:
                        newStatus,
  
                      providerTransactionNo:
                        params
                          .vnp_TransactionNo
                        ?? null,
  
                      bankCode:
                        params
                          .vnp_BankCode
                        ?? null,
  
                      responseCode,
  
                      transactionStatus,
  
                      paidAt,
  
                      rawResponse:
                        params,
  
                      updatedAt:
                        new Date(),
                    })
                    .where(
                      and(
                        eq(
                          donationPayments.id,
                          record.paymentId,
                        ),
  
                        eq(
                          donationPayments.status,
                          'PENDING',
                        ),
                      ),
                    )
                    .returning({
                      id:
                        donationPayments.id,
                    });
  
                if (
                  !updatedPayment
                ) {
                  return false;
                }
  
                const [
                  updatedDonation,
                ] =
                  await tx
                    .update(
                      donations,
                    )
                    .set({
                      status:
                        newStatus,
  
                      paidAt,
  
                      updatedAt:
                        new Date(),
                    })
                    .where(
                      and(
                        eq(
                          donations.id,
                          record.donationId,
                        ),
  
                        eq(
                          donations.status,
                          'PENDING',
                        ),
                      ),
                    )
                    .returning({
                      id:
                        donations.id,
                    });
  
                if (
                  !updatedDonation
                ) {
                  throw new Error(
                    'DONATION_PAYMENT_STATE_MISMATCH',
                  );
                }
  
                return true;
              },
            );
  
        if (
          !processed
        ) {
          return {
            RspCode:
              '02',
  
            Message:
              'Order already confirmed',
          };
        }
  
        return {
          RspCode:
            '00',
  
          Message:
            'Confirm Success',
        };
      } catch {
        return {
          RspCode:
            '99',
  
          Message:
            'System error',
        };
      }
    }
  
    /*
     * Return URL chỉ phục vụ UI.
     *
     * Không update DB tại đây.
     */
    async verifyVnpayReturn(
      input:
        Record<
          string,
          unknown
        >,
    ) {
      const params =
        this.vnpay
          .normalizeQuery(
            input,
          );
  
      const valid =
        this.vnpay
          .verifySignature(
            params,
          );
  
      if (!valid) {
        return {
          valid:
            false,
  
          gatewaySuccess:
            false,
  
          confirmedByBackend:
            false,
        };
      }
  
      const txnRef =
        params
          .vnp_TxnRef;
  
      if (!txnRef) {
        return {
          valid:
            true,
  
          gatewaySuccess:
            false,
  
          confirmedByBackend:
            false,
        };
      }
  
      const [payment] =
        await this.database.db
          .select({
            donationId:
              donationPayments
                .donationId,
  
            paymentStatus:
              donationPayments.status,
  
            amountVnd:
              donationPayments
                .amountVnd,
          })
          .from(
            donationPayments,
          )
          .where(
            eq(
              donationPayments
                .providerTxnRef,
              txnRef,
            ),
          )
          .limit(1);
  
      if (!payment) {
        return {
          valid:
            true,
  
          gatewaySuccess:
            false,
  
          confirmedByBackend:
            false,
        };
      }
  
      const providerAmount =
        Number(
          params
            .vnp_Amount,
        );
  
      const amountMatches =
        providerAmount
        === (
          payment
            .amountVnd
          * 100
        );
  
      const gatewaySuccess =
        amountMatches
        && params
          .vnp_ResponseCode
          === '00'
        && params
          .vnp_TransactionStatus
          === '00';
  
      return {
        valid:
          true,
  
        donationId:
          payment
            .donationId,
  
        gatewaySuccess,
  
        confirmedByBackend:
          payment.paymentStatus
          === 'SUCCESS',
  
        paymentStatus:
          payment
            .paymentStatus,
      };
    }
  
  async getMine(donorUserId: string) {
    return this.database.db
      .select({
        ...DONATION_VIEW,
        campaignTitle: campaigns.title,
        campaignCategory: campaigns.category,
        campaignCoverImageUrl: campaigns.coverImageUrl,
      })
      .from(donations)
      .innerJoin(campaigns, eq(donations.campaignId, campaigns.id))
      .where(eq(donations.donorUserId, donorUserId))
      .orderBy(desc(donations.createdAt))
      .limit(500);
  }

  /** App gọi định kỳ khi chờ chuyển khoản; trạng thái chỉ do ngân hàng xác nhận. */
  async getMineById(donorUserId: string, donationId: string) {
    const [donation] = await this.database.db
      .select({
        ...DONATION_VIEW,
        campaignTitle: campaigns.title,
        recipientBank: donations.recipientBrandName,
        recipientBankCode: donations.recipientBankCode,
        recipientAccountNumber: donations.recipientAccountNumber,
        recipientAccountHolderName: donations.recipientAccountHolderName,
        transferDescription: donations.transferDescription,
        qrUrl: donations.qrUrl,
      })
      .from(donations)
      .innerJoin(campaigns, eq(donations.campaignId, campaigns.id))
      .where(
        and(
          eq(donations.id, donationId),
          eq(donations.donorUserId, donorUserId),
        ),
      )
      .limit(1);

    if (!donation) {
      throw new NotFoundException({
        code: 'DONATION_NOT_FOUND',
        message: 'Không tìm thấy khoản quyên góp.',
      });
    }

    return donation;
  }

  /** Danh sách nhà hảo tâm công khai; người ẩn danh không bao giờ lộ tên. */
  async getPublicDonors(campaignId: string, page: PaginationDto) {
    await this.getPublicSummary(campaignId);

    const received = and(
      eq(donations.campaignId, campaignId),
      sql`${creditedAmount} > 0`,
    );
    const [rows, [total]] = await Promise.all([
      this.database.db
        .select({
          id: donations.id,
          name: users.name,
          anonymous: donations.anonymous,
          amountVnd: creditedAmount,
          message: donations.message,
          paidAt: donations.lastPaymentAt,
          createdAt: donations.createdAt,
        })
        .from(donations)
        .innerJoin(users, eq(donations.donorUserId, users.id))
        .where(received)
        .orderBy(
          desc(sql`coalesce(${donations.lastPaymentAt}, ${donations.createdAt})`),
          desc(donations.id),
        )
        .limit(page.limit)
        .offset(page.offset),
      this.database.db
        .select({ value: count() })
        .from(donations)
        .where(received),
    ]);

    return {
      data: rows.map(({ anonymous, name, ...row }) => ({
        ...row,
        name: anonymous ? 'Nhà hảo tâm ẩn danh' : name,
      })),
      meta: { page: page.page, limit: page.limit, total: total?.value ?? 0 },
    };
  }
  
    async getPublicSummary(
      campaignId:
        string,
    ) {
      const campaign =
        await this.getCampaign(
          campaignId,
        );
  
      /*
       * Không public donation data
       * của campaign chưa công khai.
       */
      if (
        campaign.status !==
          'PUBLISHED'
        && campaign.status !== 'ONGOING'
      && campaign.status !== 'COMPLETED'
      ) {
        throw new NotFoundException({
          code:
            'CAMPAIGN_NOT_FOUND',
  
          message:
            'Không tìm thấy chiến dịch.',
        });
      }
  
      const [settings] =
        await this.database.db
          .select()
          .from(
            campaignDonationSettings,
          )
          .where(
            eq(
              campaignDonationSettings
                .campaignId,
              campaignId,
            ),
          )
          .limit(1);
  
      if (!settings) {
        return {
          enabled:
            false,
  
          goalAmountVnd:
            null,
  
          totalAmountVnd:
            0,
  
          successfulDonations:
            0,
        };
      }
  
      const [totals] = await this.database.db
      .select({
        totalAmountVnd: sql<number>`coalesce(sum(${creditedAmount}), 0)::float8`,
        successfulDonations: sql<number>`count(*) filter (where ${creditedAmount} > 0)::int`,
      })
      .from(donations)
      .where(eq(donations.campaignId, campaignId));

    return {
        enabled:
          settings.enabled,
  
        goalAmountVnd:
          settings
            .goalAmountVnd,
  
        minAmountVnd:
          settings
            .minAmountVnd,
  
        maxAmountVnd:
          settings
            .maxAmountVnd,
  
        allowAnonymous:
          settings
            .allowAnonymous,
  
        opensAt:
          settings.opensAt,
  
        closesAt:
          settings.closesAt,
  
        ...totals,
      };
    }
  
    async listForOrganizer(
      requestingUserId:
        string,
  
      campaignId:
        string,
    ) {
      const campaign =
        await this.getCampaign(
          campaignId,
        );
  
      await this.authorization
        .requirePermission(
          requestingUserId,
          campaign.organizationId,
          ORGANIZATION_PERMISSIONS
            .MANAGE_CAMPAIGN,
        );
  
      return this.database.db
        .select({
          donationId:
            donations.id,
  
          // Người chọn ẩn danh cũng ẩn với ban tổ chức.
        donorName: sql<string>`case when ${donations.anonymous} then 'Nhà hảo tâm ẩn danh' else ${users.name} end`,
        donorEmail: sql<string | null>`case when ${donations.anonymous} then null else ${users.email} end`,
  
          anonymous:
            donations.anonymous,
  
          amountVnd: donations.amountVnd,
        receivedAmountVnd: donations.receivedAmountVnd,
        reference: donations.reference,
  
          message:
            donations.message,
  
          donationStatus:
            donations.status,
  
          paymentStatus:
            donationPayments.status,
  
          bankCode:
            donationPayments
              .bankCode,
  
          providerTransactionNo:
            donationPayments
              .providerTransactionNo,
  
          responseCode:
            donationPayments
              .responseCode,
  
          paidAt:
            donations.paidAt,
  
          createdAt:
            donations.createdAt,
        })
        .from(
          donations,
        )
        .innerJoin(
          users,
          eq(
            donations
              .donorUserId,
            users.id,
          ),
        )
        .leftJoin(
          donationPayments,
          eq(
            donationPayments
              .donationId,
            donations.id,
          ),
        )
        .where(
          eq(
            donations
              .campaignId,
            campaignId,
          ),
        )
        .orderBy(
          desc(
            donations.createdAt,
          ),
        );
    }
  
    private async getDonationSettings(
      campaignId:
        string,
    ) {
      const [settings] =
        await this.database.db
          .select()
          .from(
            campaignDonationSettings,
          )
          .where(
            eq(
              campaignDonationSettings
                .campaignId,
              campaignId,
            ),
          )
          .limit(1);
  
      if (!settings) {
        throw new ConflictException({
          code:
            'DONATION_SETTINGS_NOT_CONFIGURED',
  
          message:
            'Chiến dịch chưa cấu hình nhận đóng góp.',
        });
      }
  
      return settings;
    }
  
    private async getCampaign(
      campaignId:
        string,
    ) {
      const [campaign] =
        await this.database.db
          .select({
            id:
              campaigns.id,
  
            title:
              campaigns.title,
  
            organizationId:
              campaigns
                .organizationId,
  
            status:
              campaigns.status,
          })
          .from(
            campaigns,
          )
          .where(
            eq(
              campaigns.id,
              campaignId,
            ),
          )
          .limit(1);
  
      if (!campaign) {
        throw new NotFoundException({
          code:
            'CAMPAIGN_NOT_FOUND',
  
          message:
            'Không tìm thấy chiến dịch.',
        });
      }
  
      return campaign;
    }
  }