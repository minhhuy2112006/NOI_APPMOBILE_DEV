import {
    Controller,
    Get,
    Param,
    ParseUUIDPipe,
    Post,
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
    BankConnectionsService,
  } from './bank-connections.service';
  
  @Controller(
    'organizations/:organizationId/bank-connections',
  )
  @UseGuards(
    AccessTokenGuard,
  )
  export class BankConnectionsController {
    constructor(
      private readonly bankConnectionsService:
        BankConnectionsService,
    ) {}
  
    /*
     * Tạo Hosted Link.
     */
    @Post('link')
    createLink(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Param(
        'organizationId',
        ParseUUIDPipe,
      )
      organizationId:
        string,
    ) {
      return this
        .bankConnectionsService
        .createLink(
          request.auth.sub,
          organizationId,
        );
    }
  
    /*
     * Đồng bộ account từ SePay.
     */
    @Post('sync')
    sync(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Param(
        'organizationId',
        ParseUUIDPipe,
      )
      organizationId:
        string,
    ) {
      return this
        .bankConnectionsService
        .sync(
          request.auth.sub,
          organizationId,
        );
    }
  
    /*
     * Danh sách account
     * đã lưu trong NOI.
     */
    @Get()
    list(
      @Req()
      request:
        AuthenticatedRequest
        & FastifyRequest,
  
      @Param(
        'organizationId',
        ParseUUIDPipe,
      )
      organizationId:
        string,
    ) {
      return this
        .bankConnectionsService
        .list(
          request.auth.sub,
          organizationId,
        );
    }
  }