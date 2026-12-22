import { PaginationDto } from '../common/pagination.dto';
import { MatchTransactionDto } from './dto/match-transaction.dto';
import { DonationPaymentsService } from './donation-payments.service';
import {
    Body,
    Controller,
    Get,
    Param,
    ParseUUIDPipe,
    Post,
    Put,
    Query,
    Req,
    UseGuards,
  } from '@nestjs/common';
  
  import type {
    FastifyRequest,
  } from 'fastify';
  
  import type {
    AuthenticatedRequest,
  } from '../auth/auth.types';
  
  import {
    AccessTokenGuard,
  } from '../auth/guards/access-token.guard';
  
  import {
    ConfigureDonationDto,
  } from './dto/configure-donation.dto';
  
  import {
    CreateDonationDto,
  } from './dto/create-donation.dto';
  
  import {
    DonationsService,
  } from './donations.service';
  
  @Controller()
  export class DonationsController {
    constructor(
    private readonly donationsService: DonationsService,
    private readonly payments: DonationPaymentsService,
  ) {}
  
    /*
     * BTC cấu hình nhận đóng góp.
     */
    @Put(
      'campaigns/:campaignId/donations/settings',
    )
    @UseGuards(
      AccessTokenGuard,
    )
    configure(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Param(
        'campaignId',
        ParseUUIDPipe,
      )
      campaignId:
        string,
  
      @Body()
      dto:
        ConfigureDonationDto,
    ) {
      return this
        .donationsService
        .configure(
          request.auth.sub,
          campaignId,
          dto,
        );
    }
  
    /*
     * BTC xem cấu hình.
     */
    @Get(
      'campaigns/:campaignId/donations/settings',
    )
    @UseGuards(
      AccessTokenGuard,
    )
    getSettings(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Param(
        'campaignId',
        ParseUUIDPipe,
      )
      campaignId:
        string,
    ) {
      return this
        .donationsService
        .getSettings(
          request.auth.sub,
          campaignId,
        );
    }
  
    /*
    User tạo donation + nhận Dynamic VietQR.
     */
    @Post(
      'campaigns/:campaignId/donations',
    )
    @UseGuards(
      AccessTokenGuard,
    )
    createDonation(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Param(
        'campaignId',
        ParseUUIDPipe,
      )
      campaignId:
        string,
  
      @Body()
      dto:
        CreateDonationDto,
    ) {
      return this
      .donationsService
      .createDonation(
        request.auth.sub,
        campaignId,
        dto,
      );
    }
  
    /*
     * Public summary.
     */
    @Get(
      'campaigns/:campaignId/donations/summary',
    )
    getSummary(
      @Param(
        'campaignId',
        ParseUUIDPipe,
      )
      campaignId:
        string,
    ) {
      return this
        .donationsService
        .getPublicSummary(
          campaignId,
        );
    }
  
    /*
     * BTC xem danh sách donation.
     */
    @Get(
      'campaigns/:campaignId/donations',
    )
    @UseGuards(
      AccessTokenGuard,
    )
    listForOrganizer(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Param(
        'campaignId',
        ParseUUIDPipe,
      )
      campaignId:
        string,
    ) {
      return this
        .donationsService
        .listForOrganizer(
          request.auth.sub,
          campaignId,
        );
    }
  
    /*
     * User xem lịch sử của mình.
     */
    @Get(
      'donations/mine',
    )
    @UseGuards(
      AccessTokenGuard,
    )
    getMine(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
    ) {
      return this
        .donationsService
        .getMine(
          request.auth.sub,
        );
    }

  @Get('donations/:donationId')
  @UseGuards(AccessTokenGuard)
  getMineById(
    @Req() request: AuthenticatedRequest,
    @Param('donationId', ParseUUIDPipe) donationId: string,
  ) {
    return this.donationsService.getMineById(request.auth.sub, donationId);
  }

  @Get('public/campaigns/:campaignId/donors')
  async getDonors(
    @Param('campaignId', ParseUUIDPipe) campaignId: string,
    @Query() page: PaginationDto,
  ) {
    return {
      data: await this.donationsService.getPublicDonors(campaignId, page),
    };
  }

  @Get('organizations/:organizationId/bank-transactions/unmatched')
  @UseGuards(AccessTokenGuard)
  async listUnmatched(
    @Req() request: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
  ) {
    return {
      data: await this.payments.listUnmatched(request.auth.sub, organizationId),
    };
  }

  @Post('organizations/:organizationId/bank-transactions/:transactionId/match')
  @UseGuards(AccessTokenGuard)
  async matchTransaction(
    @Req() request: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('transactionId', ParseUUIDPipe) transactionId: string,
    @Body() dto: MatchTransactionDto,
  ) {
    return {
      data: await this.payments.matchManually(
        request.auth.sub,
        organizationId,
        transactionId,
        dto.reference,
      ),
    };
  }
  
    /*
     * VNPAY gọi IPN.
     *
     * KHÔNG đặt AccessTokenGuard.
     */
    @Get(
      'payments/vnpay/ipn',
    )
    processIpn(
      @Query()
      query:
        Record<
          string,
          unknown
        >,
    ) {
      return this
        .donationsService
        .processVnpayIpn(
          query,
        );
    }
  
    /*
     * Browser/app quay về sau
     * khi thanh toán.
     *
     * Endpoint này KHÔNG tự
     * chuyển payment SUCCESS.
     */
    @Get(
      'payments/vnpay/return',
    )
    verifyReturn(
      @Query()
      query:
        Record<
          string,
          unknown
        >,
    ) {
      return this
        .donationsService
        .verifyVnpayReturn(
          query,
        );
    }
  }