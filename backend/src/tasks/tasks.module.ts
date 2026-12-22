import {
    Module,
  } from '@nestjs/common';
  
  import {
    AuthModule,
  } from '../auth/auth.module';
  
  import {
    OrganizationsModule,
  } from '../organizations/organizations.module';
  
  import {
    TasksController,
  } from './tasks.controller';
  
  import {
    TasksService,
  } from './tasks.service';
  
  import {
    TaskAssignmentsController,
  } from './task-assignments.controller';
  
  import {
    TaskAssignmentsService,
  } from './task-assignments.service';

  import {
    MyTasksController,
  } from './my-tasks.controller';

  import {
    TaskAssignmentImportService,
  } from './task-assignment-import.service';

  import {
    TaskAssignmentImportController,
    TaskAssignmentTemplateController,
  } from './task-assignment-import.controller';

  import {
    AttendanceController,
  MyAttendanceController,
  } from './attendance.controller';
  
  import {
    AttendanceService,
  } from './attendance.service';
  
  import {
    TaskEvidenceController,
  } from './task-evidence.controller';
  
  import {
    TaskEvidenceService,
  } from './task-evidence.service';

  @Module({
    imports: [
      // AccessTokenGuard cần AuthTokenService.
      AuthModule,
  
      // Cung cấp OrganizationAuthorizationService.
      OrganizationsModule,
    ],
  
    controllers: [
    MyAttendanceController,
      TasksController,
      TaskAssignmentsController,
      MyTasksController,
      TaskAssignmentImportController,
    TaskAssignmentTemplateController,
      AttendanceController,
      TaskEvidenceController,
    ],
  
    providers: [
      TasksService,
      TaskAssignmentsService,
      TaskAssignmentImportService,
      AttendanceService,
      TaskEvidenceService,
    ],
  
    exports: [
      TasksService,
      TaskAssignmentsService,
    ],
  })
  export class TasksModule {}