import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Req,
    UseGuards,
  } from '@nestjs/common';
  
  import type {
    AuthenticatedRequest,
  } from '../auth/auth.types';
  
  import {
    AccessTokenGuard,
  } from '../auth/guards/access-token.guard';
  
  import {
    CreateTaskDto,
  } from './dto/create-task.dto';
  
  import {
    UpdateTaskDto,
  } from './dto/update-task.dto';
  
  import {
    TasksService,
  } from './tasks.service';
  
  @Controller(
    'campaigns/:campaignId/tasks',
  )
  @UseGuards(
    AccessTokenGuard,
  )
  export class TasksController {
    constructor(
      private readonly tasksService:
        TasksService,
    ) {}
  
    @Get()
    async getAll(
      @Req()
      request:
        AuthenticatedRequest,
  
      @Param(
        'campaignId',
        ParseUUIDPipe,
      )
      campaignId: string,
    ) {
      return {
        data:
          await this.tasksService
            .getCampaignTasks(
              request.auth.sub,
              campaignId,
            ),
      };
    }
  
    @Post()
    async create(
      @Req()
      request:
        AuthenticatedRequest,
  
      @Param(
        'campaignId',
        ParseUUIDPipe,
      )
      campaignId: string,
  
      @Body()
      dto:
        CreateTaskDto,
    ) {
      return {
        data:
          await this.tasksService
            .create(
              request.auth.sub,
              campaignId,
              dto,
            ),
      };
    }
  
    @Patch(':taskId')
    async update(
      @Req()
      request:
        AuthenticatedRequest,
  
      @Param(
        'campaignId',
        ParseUUIDPipe,
      )
      campaignId: string,
  
      @Param(
        'taskId',
        ParseUUIDPipe,
      )
      taskId: string,
  
      @Body()
      dto:
        UpdateTaskDto,
    ) {
      return {
        data:
          await this.tasksService
            .update(
              request.auth.sub,
              campaignId,
              taskId,
              dto,
            ),
      };
    }
  
    @Delete(':taskId')
    async deactivate(
      @Req()
      request:
        AuthenticatedRequest,
  
      @Param(
        'campaignId',
        ParseUUIDPipe,
      )
      campaignId: string,
  
      @Param(
        'taskId',
        ParseUUIDPipe,
      )
      taskId: string,
    ) {
      return {
        data:
          await this.tasksService
            .deactivate(
              request.auth.sub,
              campaignId,
              taskId,
            ),
      };
    }
  }