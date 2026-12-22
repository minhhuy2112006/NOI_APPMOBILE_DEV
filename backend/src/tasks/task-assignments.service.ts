import { PointsService } from '../rewards/points.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  isUniqueViolation,
} from '../database/database-error';
import {
    ConflictException,
    Injectable,
    NotFoundException,
  } from '@nestjs/common';
  
  import {
    and,
    desc,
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
    users,
    taskEvidences
  } from '../database/schema';
  
  import {
    OrganizationAuthorizationService,
  } from '../organizations/organization-authorization.service';
  
  import {
    ORGANIZATION_PERMISSIONS,
  } from '../organizations/organization-permissions';
  
  import type {
    CreateTaskAssignmentDto,
  } from './dto/create-task-assignment.dto';
  
  import type {
    SubmitTaskAssignmentDto,
  } from './dto/submit-task-assignment.dto';
  
  import type {
    ReviewTaskAssignmentDto,
  } from './dto/review-task-assignment.dto';

  @Injectable()
  export class TaskAssignmentsService {
    constructor(
      private readonly database:
        DatabaseService,
  
      private readonly authorization: OrganizationAuthorizationService,
    private readonly notifications: NotificationsService,
    private readonly points: PointsService,
    ) {}
  
    async assign(
        requestingUserId: string,
        campaignId: string,
        taskId: string,
        dto: CreateTaskAssignmentDto,
      ) {
        const campaign =
          await this.getCampaign(
            campaignId,
          );
      
        /*
         * Chỉ BTC có quyền MANAGE_CAMPAIGN
         * mới được phân công công việc.
         */
        await this.authorization
          .requirePermission(
            requestingUserId,
            campaign.organizationId,
            ORGANIZATION_PERMISSIONS
              .MANAGE_CAMPAIGN,
          );
      
        /*
         * Chỉ campaign đã publish hoặc đang diễn ra
         * mới được giao việc cho TNV.
         */
        if (
          campaign.status !== 'PUBLISHED'
          && campaign.status !== 'ONGOING'
        ) {
          throw new ConflictException({
            code:
              'CAMPAIGN_NOT_ASSIGNABLE',
      
            message:
              'Chiến dịch hiện không thể phân công công việc.',
          });
        }
      
        const task =
          await this.getTask(
            campaignId,
            taskId,
          );
      
        /*
         * Task đã bị soft-delete/tắt
         * thì không được giao cho người mới.
         */
        if (!task.isActive) {
          throw new ConflictException({
            code:
              'CAMPAIGN_TASK_INACTIVE',
      
            message:
              'Không thể phân công công việc đã bị tắt.',
          });
        }
      
        const [application] =
          await this.database.db
            .select({
              id:
                campaignApplications.id,
      
              campaignId:
                campaignApplications.campaignId,
      
              applicantUserId:
                campaignApplications
                  .applicantUserId,
      
              positionId:
                campaignApplications.positionId,
      
              status:
                campaignApplications.status,
            })
            .from(
              campaignApplications,
            )
            .where(
              eq(
                campaignApplications.id,
                dto.campaignApplicationId,
              ),
            )
            .limit(1);
      
        if (!application) {
          throw new NotFoundException({
            code:
              'CAMPAIGN_APPLICATION_NOT_FOUND',
      
            message:
              'Không tìm thấy tình nguyện viên của chiến dịch.',
          });
        }
      
        /*
         * Application phải thuộc đúng campaign
         * của task đang được phân công.
         */
        if (
          application.campaignId
          !== campaignId
        ) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNMENT_CAMPAIGN_MISMATCH',
      
            message:
              'Tình nguyện viên không thuộc chiến dịch này.',
          });
        }
      
        /*
         * Chỉ CONFIRMED mới được nhận task mới.
         *
         * WITHDRAW_REQUESTED vẫn giữ slot campaign
         * nhưng không được giao thêm công việc.
         */
        if (
          application.status
          !== 'CONFIRMED'
        ) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNEE_NOT_CONFIRMED',
      
            message:
              'Chỉ tình nguyện viên đã xác nhận tham gia mới được giao công việc.',
          });
        }
      
        /*
         * Task position = null:
         * mọi position có thể nhận.
         *
         * Task có position:
         * TNV phải thuộc đúng position đó.
         */
        if (
          task.positionId !== null
          && task.positionId
            !== application.positionId
        ) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNMENT_POSITION_MISMATCH',
      
            message:
              'Công việc này không thuộc vị trí của tình nguyện viên.',
          });
        }
      
        /*
         * scheduledStartAt và scheduledEndAt
         * phải cùng có hoặc cùng không có.
         *
         * Ví dụ sai:
         * start = 06:00
         * end = null
         */
        if (
          Boolean(
            dto.scheduledStartAt,
          )
          !== Boolean(
            dto.scheduledEndAt,
          )
        ) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNMENT_SCHEDULE_INCOMPLETE',
      
            message:
              'Phải khai báo đồng thời thời gian bắt đầu và kết thúc.',
          });
        }
      
        const scheduledStartAt =
          dto.scheduledStartAt
            ? new Date(
                dto.scheduledStartAt,
              )
            : null;
      
        const scheduledEndAt =
          dto.scheduledEndAt
            ? new Date(
                dto.scheduledEndAt,
              )
            : null;
      
        /*
         * DTO đã có IsDateString,
         * nhưng vẫn giữ check nghiệp vụ ở service.
         */
        if (
          scheduledStartAt
          && Number.isNaN(
            scheduledStartAt.getTime(),
          )
        ) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNMENT_START_TIME_INVALID',
      
            message:
              'Thời gian bắt đầu không hợp lệ.',
          });
        }
      
        if (
          scheduledEndAt
          && Number.isNaN(
            scheduledEndAt.getTime(),
          )
        ) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNMENT_END_TIME_INVALID',
      
            message:
              'Thời gian kết thúc không hợp lệ.',
          });
        }
      
        /*
         * Nếu có lịch thì end bắt buộc phải sau start.
         */
        if (
          scheduledStartAt
          && scheduledEndAt
          && scheduledEndAt.getTime()
            <= scheduledStartAt.getTime()
        ) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNMENT_SCHEDULE_INVALID',
      
            message:
              'Thời gian kết thúc phải sau thời gian bắt đầu.',
          });
        }
      
        try {
          const [assignment] =
            await this.database.db
              .insert(
                taskAssignments,
              )
              .values({
                taskId,
      
                campaignApplicationId:
                  application.id,
      
                assignedByUserId:
                  requestingUserId,
      
                status:
                  'ASSIGNED',
      
                /*
                 * Đây là 3 field đang thiếu
                 * trong code hiện tại của bạn.
                 */
                scheduledStartAt,
      
                scheduledEndAt,
      
                workLocation:
                  dto.workLocation
                  ?? null,
      
                assignmentNote:
                  dto.assignmentNote
                  ?? null,
              })
              .returning();
      
          await this.announce(application.applicantUserId, campaignId, {
        title: 'Bạn có công việc mới',
        body: task.title,
      });

      return assignment;
        } catch (error: unknown) {
          /*
           * PostgreSQL error 23505:
           * vi phạm unique constraint.
           *
           * Trong schema của ta:
           * một TNV không được nhận cùng
           * một task hai lần.
           */
          if (
            isUniqueViolation(error)
          ) {
            throw new ConflictException({
              code:
                'TASK_ASSIGNMENT_ALREADY_EXISTS',
      
              message:
                'Tình nguyện viên đã được giao công việc này.',
            });
          }
      
          throw error;
        }
    }
  
    async getTaskAssignments(
      requestingUserId: string,
      campaignId: string,
      taskId: string,
    ) {
      const campaign =
        await this.getCampaign(
          campaignId,
        );
  
      await this.authorization
        .requirePermission(
          requestingUserId,
          campaign.organizationId,
          ORGANIZATION_PERMISSIONS
            .MANAGE_CAMPAIGN,
        );
  
      await this.getTask(
        campaignId,
        taskId,
      );
  
      return this.database.db
        .select({
          id:
            taskAssignments.id,
  
          taskId:
            taskAssignments.taskId,
  
          campaignApplicationId:
            taskAssignments
              .campaignApplicationId,
  
          applicantUserId:
            campaignApplications
              .applicantUserId,
  
          applicantName:
            users.name,
  
          status:
            taskAssignments.status,
  
          submissionNote: taskAssignments.submissionNote,

          reviewNote: taskAssignments.reviewNote,

          assignmentNote:
            taskAssignments.assignmentNote,
            /*
            * Lịch và địa điểm riêng của assignment.
            */
        scheduledStartAt:
            taskAssignments.scheduledStartAt,
           
        scheduledEndAt:
            taskAssignments.scheduledEndAt,
           
        workLocation:
            taskAssignments.workLocation,

          startedAt:
            taskAssignments.startedAt,
  
          submittedAt:
            taskAssignments.submittedAt,
  
          reviewedAt:
            taskAssignments.reviewedAt,
  
          completedAt:
            taskAssignments.completedAt,
  
          createdAt:
            taskAssignments.createdAt,
        })
        .from(taskAssignments)
        .innerJoin(
          campaignApplications,
          eq(
            taskAssignments
              .campaignApplicationId,
            campaignApplications.id,
          ),
        )
        .innerJoin(
          users,
          eq(
            campaignApplications
              .applicantUserId,
            users.id,
          ),
        )
        .where(
          eq(
            taskAssignments.taskId,
            taskId,
          ),
        )
        .orderBy(
          desc(
            taskAssignments.createdAt,
          ),
        );
    }
  
    private async getCampaign(
      campaignId: string,
    ) {
      const [campaign] =
        await this.database.db
          .select({
            id:
              campaigns.id,
  
            organizationId:
              campaigns.organizationId,
  
            status:
              campaigns.status,
          })
          .from(campaigns)
          .where(
            eq(
              campaigns.id,
              campaignId,
            ),
          )
          .limit(1);
  
      if (!campaign) {
        throw new NotFoundException({
          code:
            'CAMPAIGN_NOT_FOUND',
  
          message:
            'Không tìm thấy chiến dịch.',
        });
      }
  
      return campaign;
    }
  
    private async getTask(
      campaignId: string,
      taskId: string,
    ) {
      const [task] =
        await this.database.db
          .select({
            id: campaignTasks.id,
          title: campaignTasks.title,
  
            campaignId:
              campaignTasks.campaignId,
  
            positionId:
              campaignTasks.positionId,
  
            isActive:
              campaignTasks.isActive,
          })
          .from(campaignTasks)
          .where(
            and(
              eq(
                campaignTasks.id,
                taskId,
              ),
  
              eq(
                campaignTasks.campaignId,
                campaignId,
              ),
            ),
          )
          .limit(1);
  
      if (!task) {
        throw new NotFoundException({
          code:
            'CAMPAIGN_TASK_NOT_FOUND',
  
          message:
            'Không tìm thấy công việc.',
        });
      }
  
      return task;
    }

    async getMine(
        applicantUserId: string,
      ) {
        return this.database.db
          .select({
            assignmentId:
              taskAssignments.id,
      
            assignmentStatus:
              taskAssignments.status,
      
            assignmentNote:
              taskAssignments.assignmentNote,
            
            scheduledStartAt:
              taskAssignments.scheduledStartAt,
            
            scheduledEndAt:
              taskAssignments.scheduledEndAt,
            
            workLocation:
              taskAssignments.workLocation,

            submissionNote:
              taskAssignments.submissionNote,
      
            reviewNote:
              taskAssignments.reviewNote,
      
            startedAt:
              taskAssignments.startedAt,
      
            submittedAt:
              taskAssignments.submittedAt,
      
            reviewedAt:
              taskAssignments.reviewedAt,
      
            completedAt:
              taskAssignments.completedAt,
      
            taskId:
              campaignTasks.id,
      
            taskTitle:
              campaignTasks.title,
      
            taskDescription:
              campaignTasks.description,
      
            taskInstructions:
              campaignTasks.instructions,
      
            priority:
              campaignTasks.priority,
      
            dueAt:
              campaignTasks.dueAt,
      
            requiresEvidence:
              campaignTasks.requiresEvidence,
      
            campaignId:
              campaigns.id,
      
            campaignTitle: campaigns.title,
          campaignStatus: campaigns.status,
          applicationStatus: campaignApplications.status,
        campaignLocationName: campaigns.locationName,
        contactName: campaigns.contactName,
        contactPhone: campaigns.contactPhone,
      
            positionId:
              campaignApplications.positionId,
      
            createdAt:
              taskAssignments.createdAt,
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
              campaignApplications.campaignId,
              campaigns.id,
            ),
          )
          .where(
            /*
             * Đây là lớp bảo vệ chính:
             * chỉ trả assignment gắn với chính user đăng nhập.
             */
            eq(
              campaignApplications.applicantUserId,
              applicantUserId,
            ),
          )
          .orderBy(
            desc(
              taskAssignments.createdAt,
            ),
          );
    }

    async getMineById(
        applicantUserId: string,
        assignmentId: string,
      ) {
        const [assignment] =
          await this.database.db
            .select({
              assignmentId:
                taskAssignments.id,
      
              assignmentStatus:
                taskAssignments.status,
      
              assignmentNote:
                taskAssignments.assignmentNote,
              
              scheduledStartAt:
                taskAssignments.scheduledStartAt,
              
              scheduledEndAt:
                taskAssignments.scheduledEndAt,
              
              workLocation:
                taskAssignments.workLocation,  

              submissionNote:
                taskAssignments.submissionNote,
      
              reviewNote:
                taskAssignments.reviewNote,
      
              startedAt:
                taskAssignments.startedAt,
      
              submittedAt:
                taskAssignments.submittedAt,
      
              reviewedAt:
                taskAssignments.reviewedAt,
      
              completedAt:
                taskAssignments.completedAt,
      
              taskId:
                campaignTasks.id,
      
              taskTitle:
                campaignTasks.title,
      
              taskDescription:
                campaignTasks.description,
      
              taskInstructions:
                campaignTasks.instructions,
      
              priority:
                campaignTasks.priority,
      
              dueAt:
                campaignTasks.dueAt,
      
              requiresEvidence:
                campaignTasks.requiresEvidence,
      
              campaignId:
                campaigns.id,
      
              campaignTitle: campaigns.title,
          campaignStatus: campaigns.status,
          applicationStatus: campaignApplications.status,
        campaignLocationName: campaigns.locationName,
        contactName: campaigns.contactName,
        contactPhone: campaigns.contactPhone,
      
              positionId:
                campaignApplications.positionId,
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
                campaignApplications.campaignId,
                campaigns.id,
              ),
            )
            .where(
              and(
                eq(
                  taskAssignments.id,
                  assignmentId,
                ),
      
                /*
                 * Không chỉ check assignmentId.
                 * Assignment phải thực sự thuộc user đang đăng nhập.
                 */
                eq(
                  campaignApplications.applicantUserId,
                  applicantUserId,
                ),
              ),
            )
            .limit(1);
      
        if (!assignment) {
          /*
           * Dùng 404 thay vì 403 để không làm lộ
           * assignment của người khác có tồn tại hay không.
           */
          throw new NotFoundException({
            code:
              'TASK_ASSIGNMENT_NOT_FOUND',
      
            message:
              'Không tìm thấy công việc được giao.',
          });
        }
      
        return assignment;
    }

    async startAssignment(
        applicantUserId: string,
        assignmentId: string,
      ) {
        const [assignment] =
          await this.database.db
            .select({
              id:
                taskAssignments.id,
      
              status:
                taskAssignments.status,
      
              campaignApplicationId:
                taskAssignments
                  .campaignApplicationId,
      
              applicantUserId:
                campaignApplications
                  .applicantUserId,
      
              applicationStatus:
                campaignApplications.status,
      
              campaignStatus:
                campaigns.status,
            })
            .from(taskAssignments)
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
                campaignTasks.campaignId,
                campaigns.id,
              ),
            )
            .where(
              and(
                eq(
                  taskAssignments.id,
                  assignmentId,
                ),
      
                /*
                 * Chỉ chủ assignment mới được thao tác.
                 */
                eq(
                  campaignApplications
                    .applicantUserId,
                  applicantUserId,
                ),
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
      
        /*
         * Người đã WITHDRAW hoặc không còn CONFIRMED
         * không được tiếp tục bắt đầu công việc mới.
         */
        if (
          assignment.applicationStatus !==
          'CONFIRMED'
        ) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNEE_NOT_ACTIVE',
      
            message:
              'Bạn hiện không còn ở trạng thái tham gia hợp lệ.',
          });
        }
      
        /*
         * Cho phép:
         * ASSIGNED → IN_PROGRESS
         * NEEDS_REWORK → IN_PROGRESS
         */
        if (
          assignment.status !== 'ASSIGNED'
          && assignment.status !==
            'NEEDS_REWORK'
        ) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNMENT_NOT_STARTABLE',
      
            message:
              'Công việc hiện không thể bắt đầu.',
          });
        }
      
        /*
 * Chỉ campaign đã public hoặc đang diễn ra
 * mới được cập nhật tiến độ công việc.
 */
if (
  assignment.campaignStatus !==
    'PUBLISHED'
  && assignment.campaignStatus !==
    'ONGOING'
) {
  throw new ConflictException({
    code:
      'CAMPAIGN_TASK_PROGRESS_CLOSED',

    message:
      'Chiến dịch hiện không nhận cập nhật tiến độ công việc.',
  });
}
      
        const currentStatus =
          assignment.status;
      
        const now =
          new Date();
      
        const [updated] =
          await this.database.db
            .update(taskAssignments)
            .set({
              status:
                'IN_PROGRESS',
      
              /*
               * Chỉ ghi startedAt lần đầu.
               * Khi rework thì giữ thời điểm bắt đầu ban đầu.
               */
              startedAt:
                currentStatus === 'ASSIGNED'
                  ? now
                  : undefined,
      
              updatedAt:
                now,
            })
            .where(
              and(
                eq(
                  taskAssignments.id,
                  assignmentId,
                ),
      
                /*
                 * Conditional update chống request đồng thời.
                 */
                eq(
                  taskAssignments.status,
                  currentStatus,
                ),
              ),
            )
            .returning();
      
        if (!updated) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNMENT_STATE_CONFLICT',
      
            message:
              'Trạng thái công việc đã thay đổi.',
          });
        }
      
        return updated;
    }

    async submitAssignment(
        applicantUserId: string,
        assignmentId: string,
        dto: SubmitTaskAssignmentDto,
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
      
              requiresEvidence:
                campaignTasks
                  .requiresEvidence,
      
              campaignStatus:
                campaigns.status,
            })
            .from(taskAssignments)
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
                campaignTasks.campaignId,
                campaigns.id,
              ),
            )
            .where(
              and(
                eq(
                  taskAssignments.id,
                  assignmentId,
                ),
      
                eq(
                  campaignApplications
                    .applicantUserId,
                  applicantUserId,
                ),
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
      
        if (
          assignment.applicationStatus !==
          'CONFIRMED'
        ) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNEE_NOT_ACTIVE',
      
            message:
              'Bạn hiện không còn ở trạng thái tham gia hợp lệ.',
          });
        }
      
        /*
         * Chỉ task đang làm mới được gửi BTC review.
         */
        if (
          assignment.status !==
          'IN_PROGRESS'
        ) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNMENT_NOT_SUBMITTABLE',
      
            message:
              'Công việc hiện chưa ở trạng thái có thể gửi duyệt.',
          });
        }
      
        if (
          assignment.campaignStatus ===
            'COMPLETED'
          || assignment.campaignStatus ===
            'CANCELLED'
        ) {
          throw new ConflictException({
            code:
              'CAMPAIGN_TASK_PROGRESS_CLOSED',
      
            message:
              'Chiến dịch hiện không còn nhận cập nhật tiến độ.',
          });
        }/*
        * Chỉ campaign đã public hoặc đang diễn ra
        * mới được gửi kết quả công việc.
        */
       if (
         assignment.campaignStatus !==
           'PUBLISHED'
         && assignment.campaignStatus !==
           'ONGOING'
       ) {
         throw new ConflictException({
           code:
             'CAMPAIGN_TASK_PROGRESS_CLOSED',
       
           message:
             'Chiến dịch hiện không nhận cập nhật tiến độ công việc.',
         });
       }
       /*
       * Task yêu cầu minh chứng thì phải có
       * ít nhất một evidence trước khi submit.
       */
      if (
        assignment.requiresEvidence
      ) {
        const [evidence] =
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
            .limit(1);
      
        if (!evidence) {
          throw new ConflictException({
            code:
              'TASK_EVIDENCE_REQUIRED',
      
            message:
              'Công việc này yêu cầu tải minh chứng trước khi gửi duyệt.',
          });
        }
      }
        const now = new Date();
      
        const [updated] =
          await this.database.db
            .update(taskAssignments)
            .set({
              status:
                'PENDING_REVIEW',
      
              submissionNote:
                dto.submissionNote
                ?? null,
      
              submittedAt:
                now,
      
              /*
               * Nếu đây là lần gửi lại sau rework,
               * reviewNote cũ không còn là review hiện tại.
               */
              reviewNote:
                null,
      
              updatedAt:
                now,
            })
            .where(
              and(
                eq(
                  taskAssignments.id,
                  assignmentId,
                ),
      
                eq(
                  taskAssignments.status,
                  'IN_PROGRESS',
                ),
              ),
            )
            .returning();
      
        if (!updated) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNMENT_STATE_CONFLICT',
      
            message:
              'Trạng thái công việc đã thay đổi.',
          });
        }
      
        return updated;
    }
    
    async reviewAssignment(
        requestingUserId: string,
        campaignId: string,
        taskId: string,
        assignmentId: string,
        dto: ReviewTaskAssignmentDto,
      ) {
        const campaign =
          await this.getCampaign(
            campaignId,
          );
      
        // Việc đã nộp vẫn nghiệm thu được sau khi chiến dịch kết thúc,
        // nhưng không yêu cầu làm lại vì tình nguyện viên không nộp được nữa.
        const completed = campaign.status === 'COMPLETED';

        if (
          campaign.status !== 'ONGOING' &&
          campaign.status !== 'PUBLISHED' &&
          !(completed && dto.action === 'APPROVE')
        ) {
          throw new ConflictException({
            code: 'CAMPAIGN_TASK_REVIEW_CLOSED',
            message: completed
              ? 'Chiến dịch đã kết thúc, không thể yêu cầu làm lại.'
              : 'Chiến dịch hiện không nhận duyệt công việc.',
          });
        }

        const [assignment] =
          await this.database.db
            .select({
              id:
                taskAssignments.id,
      
              status:
                taskAssignments.status,
      
              taskId:
                taskAssignments.taskId,
      
              taskCampaignId: campaignTasks.campaignId,
          taskTitle: campaignTasks.title,
          applicantUserId: campaignApplications.applicantUserId,
      
              applicationStatus:
                campaignApplications.status,
            })
            .from(
              taskAssignments,
            )
            .innerJoin(
              campaignTasks,
              eq(
                taskAssignments.taskId,
                campaignTasks.id,
              ),
            )
            .innerJoin(
              campaignApplications,
              eq(
                taskAssignments
                  .campaignApplicationId,
                campaignApplications.id,
              ),
            )
            .where(
              and(
                eq(
                  taskAssignments.id,
                  assignmentId,
                ),
      
                /*
                 * Không cho review assignment
                 * của task khác.
                 */
                eq(
                  taskAssignments.taskId,
                  taskId,
                ),
      
                /*
                 * Task phải thuộc đúng campaign.
                 */
                eq(
                  campaignTasks.campaignId,
                  campaignId,
                ),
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
      
        /*
         * Chỉ assignment TNV đã submit
         * mới được BTC review.
         */
        if (
          assignment.status !==
          'PENDING_REVIEW'
        ) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNMENT_NOT_REVIEWABLE',
      
            message:
              'Công việc hiện chưa ở trạng thái chờ duyệt.',
          });
        }
      
        /*
         * Nếu TNV đã rút khỏi campaign trong lúc task đang review,
         * không tự động complete task.
         */
        if (
          assignment.applicationStatus !== 'CONFIRMED' &&
          assignment.applicationStatus !== 'PARTICIPATION_COMPLETED'
        ) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNEE_NOT_ACTIVE',
      
            message:
              'Tình nguyện viên hiện không còn ở trạng thái tham gia hợp lệ.',
          });
        }
      
        const now =
          new Date();
      
        if (
          dto.action === 'APPROVE'
        ) {
          const [updated] =
            await this.database.db
              .update(
                taskAssignments,
              )
              .set({
                status:
                  'COMPLETED',
      
                reviewNote:
                  dto.reviewNote
                  ?? null,
      
                reviewedAt:
                  now,
      
                completedAt:
                  now,
      
                updatedAt:
                  now,
              })
              .where(
                and(
                  eq(
                    taskAssignments.id,
                    assignmentId,
                  ),
      
                  /*
                   * Conditional update chống 2 BTC
                   * cùng review một assignment.
                   */
                  eq(
                    taskAssignments.status,
                    'PENDING_REVIEW',
                  ),
                ),
              )
              .returning();
      
          if (!updated) {
            throw new ConflictException({
              code:
                'TASK_ASSIGNMENT_STATE_CONFLICT',
      
              message:
                'Công việc đã được xử lý bởi thao tác khác.',
            });
          }
      
          await this.points.awardPending(assignment.applicantUserId);
      await this.announce(assignment.applicantUserId, campaignId, {
        title: 'Công việc đã được xác nhận',
        body: `${assignment.taskTitle}. Điểm Phước đã được cộng vào ví.`,
      });

      return updated;
        }
      
        /*
         * REWORK:
         * BTC trả task về để TNV làm lại.
         */
        const [updated] =
          await this.database.db
            .update(
              taskAssignments,
            )
            .set({
              status:
                'NEEDS_REWORK',
      
              reviewNote:
                dto.reviewNote
                ?? 'Cần bổ sung hoặc chỉnh sửa kết quả công việc.',
      
              reviewedAt:
                now,
      
              reworkRequestedAt:
                now,
      
              /*
               * Task chưa hoàn thành nên phải giữ completedAt = null.
               */
              completedAt:
                null,
      
              updatedAt:
                now,
            })
            .where(
              and(
                eq(
                  taskAssignments.id,
                  assignmentId,
                ),
      
                eq(
                  taskAssignments.status,
                  'PENDING_REVIEW',
                ),
              ),
            )
            .returning();
      
        if (!updated) {
          throw new ConflictException({
            code:
              'TASK_ASSIGNMENT_STATE_CONFLICT',
      
            message:
              'Công việc đã được xử lý bởi thao tác khác.',
          });
        }
      
        await this.announce(assignment.applicantUserId, campaignId, {
      title: 'Công việc cần thực hiện lại',
      body: `${assignment.taskTitle}: ${updated.reviewNote}`,
    });

    return updated;
    }

  private announce(
    userId: string,
    campaignId: string,
    message: { title: string; body: string },
  ): Promise<void> {
    return this.notifications.notify(userId, {
      type: 'CAMPAIGN',
      ...message,
      data: { campaignId, screen: 'assignments' },
    });
  }
}
