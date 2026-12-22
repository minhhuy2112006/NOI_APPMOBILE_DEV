import {
    Body,
    Controller,
    Get,
    Param,
    ParseUUIDPipe,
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
    CreateTaskAssignmentDto,
  } from './dto/create-task-assignment.dto';
  
  import {
    TaskAssignmentsService,
  } from './task-assignments.service';
  
  import {
    ReviewTaskAssignmentDto,
  } from './dto/review-task-assignment.dto';

  @Controller(
    'campaigns/:campaignId/tasks/:taskId/assignments',
  )
  @UseGuards(AccessTokenGuard)
  export class TaskAssignmentsController {
    constructor(
      private readonly assignmentsService:
        TaskAssignmentsService,
    ) {}
  
    /*
     * BTC xem những TNV đã được giao task này.
     */
    @Get()
    async getTaskAssignments(
      @Req()
      request: AuthenticatedRequest,
  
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
          await this.assignmentsService
            .getTaskAssignments(
              request.auth.sub,
              campaignId,
              taskId,
            ),
      };
    }
  
    /*
     * BTC giao task cho một TNV CONFIRMED.
     */
    @Post()
    async assign(
      @Req()
      request: AuthenticatedRequest,
  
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
      dto: CreateTaskAssignmentDto,
    ) {
      return {
        data:
          await this.assignmentsService
            .assign(
              request.auth.sub,
              campaignId,
              taskId,
              dto,
            ),
      };
    }

    /*
    * BTC duyệt kết quả công việc của TNV.
    */
    @Post(':assignmentId/review')
    async review(
    @Req()
    request: AuthenticatedRequest,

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

    @Param(
        'assignmentId',
        ParseUUIDPipe,
    )
    assignmentId: string,

    @Body()
    dto: ReviewTaskAssignmentDto,
    ) {
    return {
        data:
        await this.assignmentsService
            .reviewAssignment(
            request.auth.sub,
            campaignId,
            taskId,
            assignmentId,
            dto,
            ),
    };
    }
    
  }