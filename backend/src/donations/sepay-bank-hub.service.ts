import {
    BadGatewayException,
    Injectable,
    InternalServerErrorException,
  } from '@nestjs/common';
  
  type SepayAccessTokenResponse = {
    code: number;
    access_token: string;
    ttl: number;
  };
  
  type CreateCompanyResponse = {
    code: number;
  
    message: string;
  
    data: {
      xid: string;
      full_name: string;
    };
  };
  
  type CreateLinkTokenResponse = {
    xid: string;
    hosted_link_url: string;
    link_token: string;
    expires_at: string;
  };
  
  export type BankHubAccount = {
    xid: string;
  
    company_xid: string;
  
    brand_name: string;
  
    bank_bin: string;
  
    bank_code: string;
  
    account_holder_name: string;
  
    account_number: string;
  
    account_type: string;
  
    active:
      string
      | number;
  };

  export type BankHubVirtualAccount = {
    xid: string;
  
    sub_account: string;
  
    sub_holder_name: string;
  
    active: string;
  };
  
  export type BankHubAccountDetail = {
    xid: string;
  
    company_xid: string;
  
    brand_name: string;
  
    bank_bin: string;
  
    bank_code: string;
  
    account_holder_name: string;
  
    account_number: string;
  
    account_type?: string;
  
    active: string;
  
    va_list?: BankHubVirtualAccount[];
  };

  @Injectable()
  export class SepayBankHubService {
    /*
     * Cache token trong RAM ở NOI V1.
     * Phase 9 có Redis thì chuyển cache sang Redis.
     */
    private cachedToken:
      | {
          value: string;
          expiresAt: number;
        }
      | undefined;
  
    private get baseUrl() {
      return (
        process.env.SEPAY_BANKHUB_BASE_URL
        ?? 'https://bankhub-api-sandbox.sepay.vn'
      ).replace(/\/+$/, '');
    }
  
    private get clientId() {
      return (
        process.env.SEPAY_BANKHUB_CLIENT_ID
        ?? ''
      ).trim();
    }
  
    private get clientSecret() {
      return (
        process.env.SEPAY_BANKHUB_CLIENT_SECRET
        ?? ''
      ).trim();
    }
  
    private get completionRedirectUrl() {
      return (
        process.env
          .SEPAY_BANKHUB_COMPLETION_REDIRECT_URL
        ?? ''
      ).trim();
    }
  
    assertConfigured() {
      if (
        !this.clientId
        || !this.clientSecret
      ) {
        throw new InternalServerErrorException({
          code:
            'SEPAY_BANKHUB_NOT_CONFIGURED',
  
          message:
            'SePay Bank Hub chưa được cấu hình client_id/client_secret.',
        });
      }
    }
  
    async getAccessToken() {
      const now =
        Date.now();
  
      if (
        this.cachedToken
        && this.cachedToken.expiresAt
          > now
      ) {
        return this.cachedToken.value;
      }
  
      return this.requestNewAccessToken();
    }
  
    /*
     * Tạo company đại diện cho
     * một organization của NOI.
     */
    async createCompany(
      organizationId: string,
    ) {
      const response =
        await this.request<
          CreateCompanyResponse
        >(
          '/v1/company/create',
          {
            method: 'POST',
  
            body:
              JSON.stringify({
                /*
                 * Dùng organizationId giúp
                 * tên duy nhất trong merchant.
                 */
                full_name:
                  `NOI-${organizationId}`,
  
                status:
                  'Active',
              }),
          },
        );
  
      if (
        !response.data?.xid
      ) {
        throw new BadGatewayException({
          code:
            'SEPAY_BANKHUB_COMPANY_RESPONSE_INVALID',
  
          message:
            'SePay không trả về Company XID hợp lệ.',
        });
      }
  
      return {
        companyXid:
          response.data.xid,
  
        fullName:
          response.data.full_name,
      };
    }
  
    /*
     * Tạo Hosted Link để frontend
     * mở flow liên kết ngân hàng.
     */
    async createHostedLink(
      companyXid: string,
    ) {
      const payload:
        Record<
          string,
          unknown
        > = {
          company_xid:
            companyXid,
  
          purpose:
            'LINK_BANK_ACCOUNT',
  
          /*
           * NOI là ứng dụng mobile.
           */
          is_mobile_app:
            1,
  
          language:
            'vi',
        };
  
      /*
       * Local dev có thể chưa có
       * redirect public.
       */
      if (
        this.completionRedirectUrl
      ) {
        payload
          .completion_redirect_uri =
            this.completionRedirectUrl;
      }
  
      const response =
        await this.request<
          CreateLinkTokenResponse
        >(
          '/v1/link-token/create',
          {
            method: 'POST',
  
            body:
              JSON.stringify(
                payload,
              ),
          },
        );
  
      if (
        !response.hosted_link_url
        || !response.expires_at
      ) {
        throw new BadGatewayException({
          code:
            'SEPAY_BANKHUB_LINK_RESPONSE_INVALID',
  
          message:
            'SePay không trả về Hosted Link hợp lệ.',
        });
      }
  
      return {
        hostedLinkUrl:
          response
            .hosted_link_url,
  
        expiresAt:
          response
            .expires_at,
      };
    }
    
    /*
 * Lấy toàn bộ tài khoản ngân hàng
 * đã liên kết của một organization.
 */
    async listBankAccounts(
    companyXid: string,
    ) {
    const params =
        new URLSearchParams({
        page:
            '1',

        per_page:
            '100',

        company_xid:
            companyXid,
        });

    const response =
        await this.request<{
        data:
            BankHubAccount[];

        meta?: {
            has_more?: boolean;
        };
        }>(
        `/v1/bank-account?${params.toString()}`,
        );

    return response.data ?? [];
    }

        /*
    * Lấy chi tiết bank account,
    * bao gồm Virtual Account nếu có.
    */
    async getBankAccount(
    bankAccountXid: string,
    ) {
    const response =
        await this.request<{
        data:
            BankHubAccountDetail;
        }>(
        `/v1/bank-account/${encodeURIComponent(
            bankAccountXid,
        )}`,
        );

    if (
        !response.data?.xid
    ) {
        throw new BadGatewayException({
        code:
            'SEPAY_BANK_ACCOUNT_RESPONSE_INVALID',

        message:
            'SePay không trả về thông tin tài khoản hợp lệ.',
        });
    }

    return response.data;
    }

    async request<T>(
      path: string,
      init:
        RequestInit = {},
      canRetry401 = true,
    ): Promise<T> {
      const token =
        await this.getAccessToken();
  
      const response =
        await fetch(
          `${this.baseUrl}${path}`,
          {
            ...init,
  
            headers: {
              Accept:
                'application/json',
  
              ...(init.body
                ? {
                    'Content-Type':
                      'application/json',
                  }
                : {}),
  
              Authorization:
                `Bearer ${token}`,
  
              ...(init.headers ?? {}),
            },
          },
        );
  
      /*
       * Token hết hạn:
       * bỏ cache và thử lại đúng 1 lần.
       */
      if (
        response.status === 401
        && canRetry401
      ) {
        this.cachedToken =
          undefined;
  
        return this.request<T>(
          path,
          init,
          false,
        );
      }
  
      if (
        !response.ok
      ) {
        throw new BadGatewayException({
          code:
            'SEPAY_BANKHUB_REQUEST_FAILED',
  
          message:
            'Không thể xử lý yêu cầu với SePay Bank Hub.',
  
          providerStatus:
            response.status,
        });
      }
  
      return (
        await response.json()
      ) as T;
    }
  
    private async requestNewAccessToken() {
      this.assertConfigured();
  
      const basic =
        Buffer.from(
          `${this.clientId}:${this.clientSecret}`,
        ).toString(
          'base64',
        );
  
      const response =
        await fetch(
          `${this.baseUrl}/v1/token`,
          {
            method:
              'POST',
  
            headers: {
              Authorization:
                `Basic ${basic}`,
  
              Accept:
                'application/json',
  
              'Content-Type':
                'application/x-www-form-urlencoded',
            },
          },
        );
  
      if (
        !response.ok
      ) {
        throw new BadGatewayException({
          code:
            'SEPAY_BANKHUB_TOKEN_REQUEST_FAILED',
  
          message:
            'Không thể lấy access token từ SePay Bank Hub.',
  
          providerStatus:
            response.status,
        });
      }
  
      const data =
        (
          await response.json()
        ) as SepayAccessTokenResponse;
  
      if (
        !data.access_token
        || typeof data.ttl
          !== 'number'
      ) {
        throw new BadGatewayException({
          code:
            'SEPAY_BANKHUB_TOKEN_RESPONSE_INVALID',
  
          message:
            'SePay Bank Hub trả về access token không hợp lệ.',
        });
      }
  
      /*
       * TTL hiện được SePay trả theo ms.
       * Trừ 5 giây để tránh dùng token
       * ngay sát thời điểm hết hạn.
       */
      const safeTtlMs =
        Math.max(
          data.ttl - 5000,
          5000,
        );
  
      this.cachedToken = {
        value:
          data.access_token,
  
        expiresAt:
          Date.now()
          + safeTtlMs,
      };
  
      return data.access_token;
    }
    
  }