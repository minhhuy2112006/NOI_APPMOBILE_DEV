import {
    ConflictException,
    Injectable,
  } from '@nestjs/common';
  
  import {
    eq,
  } from 'drizzle-orm';
  
  import {
    DatabaseService,
  } from '../database/database.service';
  
  import {
    organizationBankConnections,
    organizationBankHubProfiles,
  } from '../database/schema';
  
  import {
    OrganizationAuthorizationService,
  } from '../organizations/organization-authorization.service';
  
  import {
    ORGANIZATION_PERMISSIONS,
  } from '../organizations/organization-permissions';
  
  import {
    SepayBankHubService,
  } from './sepay-bank-hub.service';
  
  @Injectable()
  export class BankConnectionsService {
    constructor(
      private readonly database:
        DatabaseService,
  
      private readonly authorization:
        OrganizationAuthorizationService,
  
      private readonly bankHub:
        SepayBankHubService,
    ) {}
  
    /*
     * Tạo Hosted Link để organization
     * liên kết tài khoản ngân hàng.
     */
    async createLink(
      requestingUserId: string,
      organizationId: string,
    ) {
      await this.authorization
        .requirePermission(
          requestingUserId,
          organizationId,
          ORGANIZATION_PERMISSIONS
            .UPDATE_ORGANIZATION,
        );
  
      const profile =
        await this.ensureProfile(
          organizationId,
        );
  
      const hostedLink =
        await this.bankHub
          .createHostedLink(
            profile.companyXid,
          );
  
      return {
        provider:
          'SEPAY_BANK_HUB',
  
        hostedLinkUrl:
          hostedLink.hostedLinkUrl,
  
        expiresAt:
          hostedLink.expiresAt,
      };
    }
  
    /*
     * Sau khi Hosted Link hoàn tất,
     * đồng bộ bank account từ SePay về NOI.
     */
    async sync(
      requestingUserId: string,
      organizationId: string,
    ) {
      await this.authorization
        .requirePermission(
          requestingUserId,
          organizationId,
          ORGANIZATION_PERMISSIONS
            .UPDATE_ORGANIZATION,
        );
  
      const profile =
        await this.ensureProfile(
          organizationId,
        );
  
      const providerAccounts =
        await this.bankHub
          .listBankAccounts(
            profile.companyXid,
          );
  
      const syncedAccounts = [];
  
      for (
        
        const providerAccount
        of providerAccounts
        
      ) {
        /*
         * Một tài khoản ngân hàng không
         * được thuộc hai organization NOI.
         */
        /*
 * List API chưa đủ thông tin VA,
 * nên lấy detail trước khi quyết định QR.
 */
        const accountDetail =
        await this.bankHub
            .getBankAccount(
            providerAccount.xid,
            );

        const qrConfig =
        this.resolveQrConfiguration(
            accountDetail,
        );
        const [existing] =
          await this.database.db
            .select({
              id:
                organizationBankConnections.id,
  
              organizationId:
                organizationBankConnections
                  .organizationId,
            })
            .from(
              organizationBankConnections,
            )
            .where(
              eq(
                organizationBankConnections
                  .providerBankAccountXid,
  
                providerAccount.xid,
              ),
            )
            .limit(1);
  
        if (
          existing
          && existing.organizationId
            !== organizationId
        ) {
          throw new ConflictException({
            code:
              'BANK_ACCOUNT_ALREADY_CONNECTED_TO_ANOTHER_ORGANIZATION',
  
            message:
              'Tài khoản ngân hàng này đã được liên kết với tổ chức khác trên NOI.',
          });
        }
  
        const now =
          new Date();
  
        const [saved] =
          await this.database.db
            .insert(
              organizationBankConnections,
            )
            .values({
              organizationId,
  
              provider:
                'SEPAY_BANK_HUB',
  
              providerBankAccountXid:
                providerAccount.xid,
  
              brandName:
                providerAccount.brand_name,
  
              bankBin:
                providerAccount.bank_bin,
  
              bankCode:
                providerAccount.bank_code,
  
              accountType:
                providerAccount.account_type
                || 'unknown',
  
              accountNumber:
                providerAccount.account_number,
  
              accountHolderName:
                providerAccount
                  .account_holder_name,
  
              /*
               * 8D chưa quyết định QR route.
               * Phần này xử lý ở bước sau.
               */
              qrReady:
            qrConfig.qrReady,

            qrAccountNumber:
            qrConfig.qrAccountNumber,

            qrAccountHolderName:
            qrConfig.qrAccountHolderName,

            qrMemoPrefix:
            qrConfig.qrMemoPrefix,

            providerVaXid:
            qrConfig.providerVaXid,
  
              active:
                this.isProviderActive(
                  providerAccount.active,
                ),
  
              lastSyncedAt:
                now,
  
              updatedAt:
                now,
            })
            .onConflictDoUpdate({
              target:
                organizationBankConnections
                  .providerBankAccountXid,
  
              set: {
                qrReady:
                qrConfig.qrReady,

                qrAccountNumber:
                qrConfig.qrAccountNumber,

                qrAccountHolderName:
                qrConfig.qrAccountHolderName,

                qrMemoPrefix:
                qrConfig.qrMemoPrefix,

                providerVaXid:
                qrConfig.providerVaXid,
                
                brandName:
                  providerAccount.brand_name,
  
                bankBin:
                  providerAccount.bank_bin,
  
                bankCode:
                  providerAccount.bank_code,
  
                accountType:
                  providerAccount.account_type
                  || 'unknown',
  
                accountNumber:
                  providerAccount.account_number,
  
                accountHolderName:
                  providerAccount
                    .account_holder_name,
  
                active:
                  this.isProviderActive(
                    providerAccount.active,
                  ),
  
                lastSyncedAt:
                  now,
  
                updatedAt:
                  now,
              },
            })
            .returning();
  
        if (saved) {
          syncedAccounts.push(
            saved,
          );
        }
      }
  
      return {
        count:
          syncedAccounts.length,
  
        data:
          syncedAccounts,
      };
    }
  
    /*
     * BTC xem các bank account
     * đã kết nối với organization.
     */
    async list(
      requestingUserId: string,
      organizationId: string,
    ) {
      await this.authorization
        .requirePermission(
          requestingUserId,
          organizationId,
          ORGANIZATION_PERMISSIONS
            .UPDATE_ORGANIZATION,
        );
  
      const rows =
        await this.database.db
          .select()
          .from(
            organizationBankConnections,
          )
          .where(
            eq(
              organizationBankConnections
                .organizationId,
  
              organizationId,
            ),
          );
  
      return {
        data:
          rows,
      };
    }
  
    /*
     * Mỗi organization chỉ có
     * một Company trên Bank Hub.
     */
    private async ensureProfile(
      organizationId: string,
    ) {
      const [existing] =
        await this.database.db
          .select()
          .from(
            organizationBankHubProfiles,
          )
          .where(
            eq(
              organizationBankHubProfiles
                .organizationId,
  
              organizationId,
            ),
          )
          .limit(1);
  
      if (existing) {
        return existing;
      }
  
      const company =
        await this.bankHub
          .createCompany(
            organizationId,
          );
  
      const [created] =
        await this.database.db
          .insert(
            organizationBankHubProfiles,
          )
          .values({
            organizationId,
  
            companyXid:
              company.companyXid,
  
            status:
              'ACTIVE',
          })
          .returning();
  
      return created;
    }
  
    private isProviderActive(
      value:
        string
        | number,
    ) {
      const normalized =
        String(value)
          .trim()
          .toLowerCase();
  
      return (
        normalized === '1'
        || normalized === 'active'
        || normalized === 'true'
      );
    }
    private resolveQrConfiguration(
        account: {
          brand_name: string;
      
          account_number: string;
      
          account_holder_name: string;
      
          account_type?: string;
      
          va_list?: Array<{
            xid: string;
      
            sub_account: string;
      
            sub_holder_name: string;
      
            active: string;
          }>;
        },
      ) {
        const bank =
          account.brand_name
            .replace(
              /[^a-zA-Z0-9]/g,
              '',
            )
            .toUpperCase();
      
        const accountType =
          (
            account.account_type
            ?? ''
          )
            .trim()
            .toLowerCase();
      
        /*
         * Chỉ lấy VA đang active.
         */
        const activeVa =
          account.va_list
            ?.find(
              (va) =>
                this.isProviderActive(
                  va.active,
                ),
            );
      
        /*
         * Các bank này yêu cầu VA
         * để QR/giao dịch được nhận đúng.
         */
        const alwaysRequiresVa =
          bank.includes('OCB')
          || bank.includes(
            'KIENLONGBANK',
          )
          || bank.includes(
            'KIENLONG',
          )
          || bank.includes('MSB');
      
        /*
         * BIDV:
         * enterprise có thể dùng main account,
         * các loại còn lại ưu tiên/bắt buộc VA.
         */
        const bidvRequiresVa =
          bank.includes('BIDV')
          && !accountType.includes(
            'enterprise',
          );
      
        const requiresVa =
          alwaysRequiresVa
          || bidvRequiresVa;
      
        if (
          requiresVa
          && !activeVa
        ) {
          return {
            qrReady:
              false,
      
            qrAccountNumber:
              null,
      
            qrAccountHolderName:
              null,
      
            qrMemoPrefix:
              '',
      
            providerVaXid:
              null,
          };
        }
      
        /*
         * Nếu có VA và bank yêu cầu VA
         * thì dùng VA làm tài khoản nhận QR.
         */
        const useVa =
          requiresVa
          && Boolean(activeVa);
      
        const qrAccountNumber =
          useVa
            ? activeVa!.sub_account
            : account.account_number;
      
        const qrAccountHolderName =
          useVa
            ? (
                activeVa!
                  .sub_holder_name
                || account
                  .account_holder_name
              )
            : account.account_holder_name;
      
        /*
         * VietinBank cá nhân/hộ kinh doanh
         * cần SEVQR trong nội dung chuyển khoản.
         */
        const isVietinBank =
          bank.includes(
            'VIETINBANK',
          )
          || bank.includes(
            'VIETIN',
          );
      
        const isEnterprise =
          accountType.includes(
            'enterprise',
          );
      
        const qrMemoPrefix =
          isVietinBank
          && !isEnterprise
            ? 'SEVQR '
            : '';
      
        return {
          qrReady:
            Boolean(
              qrAccountNumber,
            ),
      
          qrAccountNumber,
      
          qrAccountHolderName,
      
          qrMemoPrefix,
      
          providerVaXid:
            useVa
              ? activeVa!.xid
              : null,
        };
      }
  }