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
    TaskAssignmentsService,
  } from './task-assignments.service';
  
  import {
    SubmitTaskAssignmentDto,
  } from './dto/submit-task-assignment.dto';

  @Controller('tasks/mine')
  @UseGuards(AccessTokenGuard)
  export class MyTasksController {
    constructor(
      private readonly assignmentsService:
        TaskAssignmentsService,
    ) {}
    /*
    * TNV bắt đầu thực hiện công việc.
    */
    @Post(':assignmentId/start')
    async start(
    @Req()
    request: AuthenticatedRequest,

    @Param(
        'assignmentId',
        ParseUUIDPipe,
    )
    assignmentId: string,
    ) {
    return {
        data:
        await this.assignmentsService
            .startAssignment(
            request.auth.sub,
            assignmentId,
            ),
    };
    }

    /*
    * TNV gửi kết quả công việc cho BTC duyệt.
    */
    @Post(':assignmentId/submit')
    async submit(
    @Req()
    request: AuthenticatedRequest,

    @Param(
        'assignmentId',
        ParseUUIDPipe,
    )
    assignmentId: string,

    @Body()
    dto: SubmitTaskAssignmentDto,
    ) {
    return {
        data:
        await this.assignmentsService
            .submitAssignment(
            request.auth.sub,
            assignmentId,
            dto,
            ),
    };
    }
    /*
     * TNV xem toàn bộ công việc của chính mình.
     */
    @Get()
    async getMine(
      @Req()
      request: AuthenticatedRequest,
    ) {
      return {
        data:
          await this.assignmentsService
            .getMine(
              request.auth.sub,
            ),
      };
    }
  
    /*
     * TNV xem chi tiết một assignment của chính mình.
     */
    @Get(':assignmentId')
    async getMineById(
      @Req()
      request: AuthenticatedRequest,
  
      @Param(
        'assignmentId',
        ParseUUIDPipe,
      )
      assignmentId: string,
    ) {
      return {
        data:
          await this.assignmentsService
            .getMineById(
              request.auth.sub,
              assignmentId,
            ),
      };
    }

  }