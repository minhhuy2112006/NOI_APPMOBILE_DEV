import {
    Body,
    Controller,
    Headers,
    Post,
  } from '@nestjs/common';
  
  import {
    SepayBankHubIpnService,
    type SepayBankHubIpnPayload,
  } from './sepay-bank-hub-ipn.service';
  
  @Controller()
  export class SepayBankHubIpnController {
    constructor(
      private readonly ipnService:
        SepayBankHubIpnService,
    ) {}
  
    /*
     * SePay gọi endpoint này.
     *
     * KHÔNG dùng AccessTokenGuard.
     * Đây là server-to-server webhook.
     */
    @Post(
      'payments/sepay/bank-hub/ipn',
    )
    async receive(
      @Headers(
        'authorization',
      )
      authorization:
        string
        | undefined,
  
      @Body()
      payload:
        SepayBankHubIpnPayload,
    ) {
      this.ipnService
        .verifyAuthorization(
          authorization,
        );
  
      await this.ipnService
        .receive(
          payload,
        );
  
      /*
       * SePay yêu cầu phản hồi
       * success=true.
       */
      return {
        success:
          true,
      };
    }
  }