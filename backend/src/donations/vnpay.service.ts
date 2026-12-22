import {
    Injectable,
    InternalServerErrorException,
  } from '@nestjs/common';
  
  import {
    createHmac,
    timingSafeEqual,
  } from 'node:crypto';
  
  type VnpayParams =
    Record<
      string,
      string
    >;
  
  @Injectable()
  export class VnpayService {
    private readonly version =
      '2.1.0';
  
    private readonly paymentUrl =
      process.env
        .VNPAY_PAYMENT_URL
      ??
      'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';
  
    private get tmnCode() {
      return (
        process.env
          .VNPAY_TMN_CODE
        ?? ''
      ).trim();
    }
  
    private get hashSecret() {
      return (
        process.env
          .VNPAY_HASH_SECRET
        ?? ''
      ).trim();
    }
  
    private get returnUrl() {
      return (
        process.env
          .VNPAY_RETURN_URL
        ?? ''
      ).trim();
    }
  
    assertConfigured() {
      if (
        !this.tmnCode
        || !this.hashSecret
        || !this.returnUrl
      ) {
        throw new InternalServerErrorException({
          code:
            'VNPAY_NOT_CONFIGURED',
  
          message:
            'VNPAY chưa được cấu hình đầy đủ trên backend.',
        });
      }
    }
  
    createPaymentUrl(
      input: {
        amountVnd: number;
        txnRef: string;
        campaignId: string;
        ipAddress: string;
      },
    ) {
      this.assertConfigured();
  
      /*
       * VNPAY nhận amount theo đơn vị
       * số tiền VND nhân 100.
       */
      const amount =
        input.amountVnd * 100;
  
      const params:
        VnpayParams = {
          vnp_Version:
            this.version,
  
          vnp_Command:
            'pay',
  
          vnp_TmnCode:
            this.tmnCode,
  
          vnp_Amount:
            String(
              amount,
            ),
  
          vnp_CurrCode:
            'VND',
  
          vnp_TxnRef:
            input.txnRef,
  
          vnp_OrderInfo:
            `Dong gop chien dich ${input.campaignId}`,
  
          vnp_OrderType:
            'other',
  
          vnp_Locale:
            'vn',
  
          vnp_ReturnUrl:
            this.returnUrl,
  
          vnp_IpAddr:
            input.ipAddress
            || '127.0.0.1',
  
          vnp_CreateDate:
            this.formatVnDate(
              new Date(),
            ),
        };
  
      const sorted =
        this.sortParams(
          params,
        );
  
      const signData =
        this.buildSignData(
          sorted,
        );
  
      const secureHash =
        this.createSignature(
          signData,
        );
  
      const searchParams =
        new URLSearchParams();
  
      for (
        const [
          key,
          value,
        ]
        of Object.entries(
          sorted,
        )
      ) {
        searchParams.append(
          key,
          value,
        );
      }
  
      searchParams.append(
        'vnp_SecureHash',
        secureHash,
      );
  
      return (
        `${this.paymentUrl}?`
        + searchParams.toString()
      );
    }
  
    normalizeQuery(
      input:
        Record<
          string,
          unknown
        >,
    ): VnpayParams {
      const result:
        VnpayParams = {};
  
      for (
        const [
          key,
          value,
        ]
        of Object.entries(
          input,
        )
      ) {
        if (
          typeof value
          === 'string'
        ) {
          result[key] =
            value;
        }
      }
  
      return result;
    }
  
    verifySignature(
      params:
        VnpayParams,
    ): boolean {
      this.assertConfigured();
  
      const received =
        (
          params
            .vnp_SecureHash
          ?? ''
        ).toLowerCase();
  
      if (
        !/^[a-f0-9]{128}$/
          .test(
            received,
          )
      ) {
        return false;
      }
  
      if (
        params.vnp_TmnCode
        && params.vnp_TmnCode
          !== this.tmnCode
      ) {
        return false;
      }
  
      const signingParams:
        VnpayParams = {};
  
      for (
        const [
          key,
          value,
        ]
        of Object.entries(
          params,
        )
      ) {
        if (
          key ===
            'vnp_SecureHash'
          || key ===
            'vnp_SecureHashType'
        ) {
          continue;
        }
  
        signingParams[key] =
          value;
      }
  
      const sorted =
        this.sortParams(
          signingParams,
        );
  
      const signData =
        this.buildSignData(
          sorted,
        );
  
      const expected =
        this.createSignature(
          signData,
        );
  
      const expectedBuffer =
        Buffer.from(
          expected,
          'hex',
        );
  
      const receivedBuffer =
        Buffer.from(
          received,
          'hex',
        );
  
      if (
        expectedBuffer.length
        !== receivedBuffer.length
      ) {
        return false;
      }
  
      return timingSafeEqual(
        expectedBuffer,
        receivedBuffer,
      );
    }
  
    parsePayDate(
      value:
        string
        | undefined,
    ): Date | null {
      if (
        !value
        || !/^\d{14}$/
          .test(
            value,
          )
      ) {
        return null;
      }
  
      const year =
        value.slice(
          0,
          4,
        );
  
      const month =
        value.slice(
          4,
          6,
        );
  
      const day =
        value.slice(
          6,
          8,
        );
  
      const hour =
        value.slice(
          8,
          10,
        );
  
      const minute =
        value.slice(
          10,
          12,
        );
  
      const second =
        value.slice(
          12,
          14,
        );
  
      const date =
        new Date(
          `${year}-${month}-${day}`
          + `T${hour}:${minute}:${second}+07:00`,
        );
  
      if (
        Number.isNaN(
          date.getTime(),
        )
      ) {
        return null;
      }
  
      return date;
    }
  
    private sortParams(
      params:
        VnpayParams,
    ) {
      return Object
        .keys(
          params,
        )
        .sort()
        .reduce<
          VnpayParams
        >(
          (
            result,
            key,
          ) => {
            const value =
              params[key];
  
            if (
              value !==
              undefined
              && value !== ''
            ) {
              result[key] =
                value;
            }
  
            return result;
          },
          {},
        );
    }
  
  // VNPAY 2.1.0 ký trên chuỗi đã mã hóa URL, khoảng trắng thành dấu +.
    private buildSignData(
      params:
        VnpayParams,
    ) {
      return Object
        .entries(
          params,
        )
        .map(
          (
            [
              key,
              value,
            ],
          ) =>
            `${key}=${encodeURIComponent(value).replace(/%20/g, '+')}`,
        )
        .join('&');
    }
  
    private createSignature(
      data: string,
    ) {
      return createHmac(
        'sha512',
        this.hashSecret,
      )
        .update(
          data,
          'utf8',
        )
        .digest(
          'hex',
        );
    }
  
    /*
     * VNPAY dùng GMT+7,
     * định dạng yyyyMMddHHmmss.
     */
    private formatVnDate(
      date: Date,
    ) {
      const vnDate =
        new Date(
          date.getTime()
          + (
            7
            * 60
            * 60
            * 1000
          ),
        );
  
      return vnDate
        .toISOString()
        .replace(
          /[-:TZ.]/g,
          '',
        )
        .slice(
          0,
          14,
        );
    }
  }