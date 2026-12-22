import {
    ConflictException,
    Injectable,
    NotFoundException,
  } from '@nestjs/common';
  
  import {
    randomUUID,
  } from 'node:crypto';
  
  import {
    access,
    mkdir,
    unlink,
    writeFile,
  } from 'node:fs/promises';
  
  import {
    dirname,
    join,
  } from 'node:path';
  
  import {
    eq,
  } from 'drizzle-orm';
  
  import {
    DatabaseService,
  } from '../database/database.service';
  
  import {
    campaignApplications,
    campaigns,
    campaignTasks,
    taskAssignments,
    taskEvidences,
  } from '../database/schema';
  
  import {
    OrganizationAuthorizationService,
  } from '../organizations/organization-authorization.service';
  
  import {
    ORGANIZATION_PERMISSIONS,
  } from '../organizations/organization-permissions';
  
  @Injectable()
  export class TaskEvidenceService {
    constructor(
      private readonly database:
        DatabaseService,
  
      private readonly authorization:
        OrganizationAuthorizationService,
    ) {}
  
    async upload(
      applicantUserId: string,
      assignmentId: string,
      file: {
        filename: string;
        mimetype: string;
        buffer: Buffer;
      },
    ) {
      const assignment =
        await this.getAssignment(
          assignmentId,
        );
  
      if (
        assignment.applicantUserId
        !== applicantUserId
      ) {
        throw new NotFoundException({
          code:
            'TASK_ASSIGNMENT_NOT_FOUND',
  
          message:
            'Không tìm thấy công việc được giao.',
        });
      }
  
      if (
        assignment.applicationStatus
        !== 'CONFIRMED'
      ) {
        throw new ConflictException({
          code:
            'TASK_ASSIGNEE_NOT_ACTIVE',
  
          message:
            'Bạn hiện không còn ở trạng thái tham gia hợp lệ.',
        });
      }
  
      if (
        assignment.campaignStatus
        !== 'PUBLISHED'
        && assignment.campaignStatus
        !== 'ONGOING'
      ) {
        throw new ConflictException({
          code:
            'CAMPAIGN_TASK_PROGRESS_CLOSED',
  
          message:
            'Chiến dịch hiện không nhận cập nhật công việc.',
        });
      }
  
      if (
        assignment.status
        !== 'IN_PROGRESS'
      ) {
        throw new ConflictException({
          code:
            'TASK_EVIDENCE_NOT_UPLOADABLE',
  
          message:
            'Chỉ có thể tải minh chứng khi công việc đang được thực hiện.',
        });
      }
  
      const existing =
        await this.database.db
          .select({
            id:
              taskEvidences.id,
          })
          .from(
            taskEvidences,
          )
          .where(
            eq(
              taskEvidences
                .taskAssignmentId,
              assignmentId,
            ),
          )
          .limit(5);
  
      if (
        existing.length >= 5
      ) {
        throw new ConflictException({
          code:
            'TASK_EVIDENCE_LIMIT_REACHED',
  
          message:
            'Mỗi công việc được tải tối đa 5 minh chứng.',
        });
      }
  
      const extension =
        this.getExtension(
          file.mimetype,
        );
  
      const storageKey =
        `task-evidence/${randomUUID()}${extension}`;
  
      const fullPath =
        join(
          process.cwd(),
          'uploads',
          storageKey,
        );
  
      await mkdir(
        dirname(
          fullPath,
        ),
        {
          recursive: true,
        },
      );
  
      await writeFile(
        fullPath,
        file.buffer,
      );
  
      try {
        const [created] =
          await this.database.db
            .insert(
              taskEvidences,
            )
            .values({
              taskAssignmentId:
                assignmentId,
  
              uploadedByUserId:
                applicantUserId,
  
              storageKey,
  
              originalFilename:
                file.filename
                  .slice(
                    0,
                    255,
                  ),
  
              mimeType:
                file.mimetype,
  
              sizeBytes:
                file.buffer.length,
            })
            .returning();
  
        return created;
      } catch (
        error
      ) {
        await unlink(
          fullPath,
        ).catch(
          () =>
            undefined,
        );
  
        throw error;
      }
    }
  
    async list(
      requestingUserId: string,
      assignmentId: string,
    ) {
      await this.requireAccess(
        requestingUserId,
        assignmentId,
      );
  
      return this.database.db
        .select({
          id:
            taskEvidences.id,
  
          taskAssignmentId:
            taskEvidences
              .taskAssignmentId,
  
          originalFilename:
            taskEvidences
              .originalFilename,
  
          mimeType:
            taskEvidences.mimeType,
  
          sizeBytes:
            taskEvidences.sizeBytes,
  
          uploadedByUserId:
            taskEvidences
              .uploadedByUserId,
  
          createdAt:
            taskEvidences.createdAt,
        })
        .from(
          taskEvidences,
        )
        .where(
          eq(
            taskEvidences
              .taskAssignmentId,
            assignmentId,
          ),
        );
    }
  
    async getFile(
      requestingUserId: string,
      evidenceId: string,
    ) {
      const [evidence] =
        await this.database.db
          .select({
            id:
              taskEvidences.id,
  
            taskAssignmentId:
              taskEvidences
                .taskAssignmentId,
  
            storageKey:
              taskEvidences
                .storageKey,
  
            originalFilename:
              taskEvidences
                .originalFilename,
  
            mimeType:
              taskEvidences.mimeType,
          })
          .from(
            taskEvidences,
          )
          .where(
            eq(
              taskEvidences.id,
              evidenceId,
            ),
          )
          .limit(1);
  
      if (!evidence) {
        throw new NotFoundException({
          code:
            'TASK_EVIDENCE_NOT_FOUND',
  
          message:
            'Không tìm thấy minh chứng công việc.',
        });
      }
  
      await this.requireAccess(
        requestingUserId,
        evidence.taskAssignmentId,
      );
  
      const fullPath =
        join(
          process.cwd(),
          'uploads',
          evidence.storageKey,
        );
  
      try {
        await access(
          fullPath,
        );
      } catch {
        throw new NotFoundException({
          code:
            'TASK_EVIDENCE_FILE_NOT_FOUND',
  
          message:
            'File minh chứng không còn tồn tại trên hệ thống.',
        });
      }
  
      return {
        fullPath,
  
        originalFilename:
          evidence.originalFilename,
  
        mimeType:
          evidence.mimeType,
      };
    }
  
    private async requireAccess(
      requestingUserId: string,
      assignmentId: string,
    ) {
      const assignment =
        await this.getAssignment(
          assignmentId,
        );
  
      if (
        assignment.applicantUserId
        === requestingUserId
      ) {
        return;
      }
  
      await this.authorization
        .requirePermission(
          requestingUserId,
          assignment.organizationId,
          ORGANIZATION_PERMISSIONS
            .MANAGE_CAMPAIGN,
        );
    }
  
    private async getAssignment(
      assignmentId: string,
    ) {
      const [assignment] =
        await this.database.db
          .select({
            id:
              taskAssignments.id,
  
            status:
              taskAssignments.status,
  
            applicantUserId:
              campaignApplications
                .applicantUserId,
  
            applicationStatus:
              campaignApplications.status,
  
            organizationId:
              campaigns.organizationId,
  
            campaignStatus:
              campaigns.status,
          })
          .from(
            taskAssignments,
          )
          .innerJoin(
            campaignApplications,
            eq(
              taskAssignments
                .campaignApplicationId,
              campaignApplications.id,
            ),
          )
          .innerJoin(
            campaignTasks,
            eq(
              taskAssignments.taskId,
              campaignTasks.id,
            ),
          )
          .innerJoin(
            campaigns,
            eq(
              campaignTasks
                .campaignId,
              campaigns.id,
            ),
          )
          .where(
            eq(
              taskAssignments.id,
              assignmentId,
            ),
          )
          .limit(1);
  
      if (!assignment) {
        throw new NotFoundException({
          code:
            'TASK_ASSIGNMENT_NOT_FOUND',
  
          message:
            'Không tìm thấy công việc được giao.',
        });
      }
  
      return assignment;
    }
  
    private getExtension(
      mimeType: string,
    ) {
      switch (
        mimeType
      ) {
        case 'image/jpeg':
          return '.jpg';
  
        case 'image/png':
          return '.png';
  
        case 'image/webp':
          return '.webp';
  
        default:
          throw new ConflictException({
            code:
              'TASK_EVIDENCE_FILE_TYPE_NOT_ALLOWED',
  
            message:
              'Minh chứng chỉ hỗ trợ JPG, PNG hoặc WEBP.',
          });
      }
    }
  }