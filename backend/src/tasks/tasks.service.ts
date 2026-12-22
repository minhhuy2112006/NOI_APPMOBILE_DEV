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
    asc,
    eq,
  } from 'drizzle-orm';
  
  import {
    DatabaseService,
  } from '../database/database.service';
  
  import {
    campaignPositions,
    campaigns,
    campaignTasks,
  } from '../database/schema';
  
  import {
    OrganizationAuthorizationService,
  } from '../organizations/organization-authorization.service';
  
  import {
    ORGANIZATION_PERMISSIONS,
  } from '../organizations/organization-permissions';
  
  import type {
    CreateTaskDto,
  } from './dto/create-task.dto';
  
  import type {
    UpdateTaskDto,
  } from './dto/update-task.dto';
  
  @Injectable()
  export class TasksService {
    constructor(
      private readonly database:
        DatabaseService,
  
      private readonly authorization:
        OrganizationAuthorizationService,
    ) {}
  
    async getCampaignTasks(
      requestingUserId: string,
      campaignId: string,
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
  
      return this.database.db
        .select({
          id:
            campaignTasks.id,
  
          campaignId:
            campaignTasks.campaignId,

          code:
            campaignTasks.code,

          positionId:
            campaignTasks.positionId,
  
          positionName:
            campaignPositions.name,
  
          createdByUserId:
            campaignTasks.createdByUserId,
  
          title:
            campaignTasks.title,
  
          description:
            campaignTasks.description,
  
          instructions:
            campaignTasks.instructions,
  
          priority:
            campaignTasks.priority,
  
          dueAt:
            campaignTasks.dueAt,
  
          requiresEvidence:
            campaignTasks.requiresEvidence,
  
          isActive:
            campaignTasks.isActive,
  
          createdAt:
            campaignTasks.createdAt,
  
          updatedAt:
            campaignTasks.updatedAt,
        })
        .from(
          campaignTasks,
        )
        .leftJoin(
          campaignPositions,
          eq(
            campaignTasks.positionId,
            campaignPositions.id,
          ),
        )
        .where(
          eq(
            campaignTasks.campaignId,
            campaignId,
          ),
        )
        .orderBy(
          asc(
            campaignTasks.createdAt,
          ),
        );
    }
  
    async create(
      requestingUserId: string,
      campaignId: string,
      dto: CreateTaskDto,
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
  
      this.ensureTaskManagementOpen(
        campaign.status,
      );
  
      if (dto.positionId) {
        await this.ensurePositionAvailable(
          campaignId,
          dto.positionId,
        );
      }
  
      try {
        const [created] =
          await this.database.db
            .insert(
              campaignTasks,
            )
            .values({
              campaignId,
      
              code:
                dto.code,
      
              positionId:
                dto.positionId
                ?? null,
      
              createdByUserId:
                requestingUserId,
      
              title:
                dto.title,
      
              description:
                dto.description
                ?? null,
      
              instructions:
                dto.instructions
                ?? null,
      
              priority:
                dto.priority
                ?? 'NORMAL',
      
              dueAt:
                dto.dueAt
                  ? new Date(
                      dto.dueAt,
                    )
                  : null,
      
              requiresEvidence:
                dto.requiresEvidence
                ?? false,
      
              isActive:
                true,
            })
            .returning();
      
        return created;
      } catch (error) {
        /*
         * Trong cùng một campaign,
         * taskCode không được trùng.
         */
        if (
          isUniqueViolation(
            error,
          )
        ) {
          throw new ConflictException({
            code:
              'TASK_CODE_ALREADY_EXISTS',
      
            message:
              'Mã công việc đã tồn tại trong chiến dịch.',
          });
        }
      
        throw error;
      }
    }
  
    async update(
      requestingUserId: string,
      campaignId: string,
      taskId: string,
      dto: UpdateTaskDto,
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
  
      this.ensureTaskManagementOpen(
        campaign.status,
      );
  
      const task =
        await this.getTask(
          campaignId,
          taskId,
        );
  
      /*
       * Nếu client gửi positionId mới,
       * backend phải xác minh nó thuộc đúng campaign.
       *
       * null nghĩa là chuyển task thành task dùng chung.
       */
      if (
        dto.positionId !== undefined
        && dto.positionId !== null
      ) {
        await this.ensurePositionAvailable(
          campaignId,
          dto.positionId,
        );
      }
  
      try {
        const [updated] =
          await this.database.db
            .update(
              campaignTasks,
            )
            .set({
              code:
                dto.code
                ?? task.code,
      
              title:
                dto.title
                ?? task.title,
      
              description:
                dto.description !== undefined
                  ? dto.description || null
                  : task.description,

              instructions:
                dto.instructions !== undefined
                  ? dto.instructions || null
                  : task.instructions,

              positionId:
                dto.positionId !== undefined
                  ? dto.positionId
                  : task.positionId,

              priority: dto.priority ?? task.priority,
      
              dueAt:
                dto.dueAt !== undefined
                  ? (
                      dto.dueAt
                        ? new Date(
                            dto.dueAt,
                          )
                        : null
                    )
                  : task.dueAt,
      
              requiresEvidence:
                dto.requiresEvidence
                ?? task.requiresEvidence,
      
              updatedAt:
                new Date(),
            })
            .where(
              eq(
                campaignTasks.id,
                taskId,
              ),
            )
            .returning();
      
        if (!updated) {
          throw new NotFoundException({
            code:
              'CAMPAIGN_TASK_NOT_FOUND',
      
            message:
              'Không tìm thấy công việc.',
          });
        }
      
        return updated;
      } catch (error) {
        /*
         * Khi đổi code sang code của task khác
         * trong cùng campaign.
         */
        if (
          isUniqueViolation(
            error,
          )
        ) {
          throw new ConflictException({
            code:
              'TASK_CODE_ALREADY_EXISTS',
      
            message:
              'Mã công việc đã tồn tại trong chiến dịch.',
          });
        }
      
        throw error;
      }
    }
  
    async deactivate(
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
  
      this.ensureTaskManagementOpen(
        campaign.status,
      );
  
      const task =
        await this.getTask(
          campaignId,
          taskId,
        );
  
      /*
       * Soft delete để không phá lịch sử assignment.
       */
      if (!task.isActive) {
        return task;
      }
  
      const [updated] =
        await this.database.db
          .update(
            campaignTasks,
          )
          .set({
            isActive:
              false,
  
            updatedAt:
              new Date(),
          })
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
  
              eq(
                campaignTasks.isActive,
                true,
              ),
            ),
          )
          .returning();
  
      if (!updated) {
        throw new ConflictException({
          code:
            'CAMPAIGN_TASK_STATE_CONFLICT',
  
          message:
            'Trạng thái công việc đã thay đổi.',
        });
      }
  
      return updated;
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
          .select()
          .from(
            campaignTasks,
          )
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
  
    private async ensurePositionAvailable(
      campaignId: string,
      positionId: string,
    ) {
      const [position] =
        await this.database.db
          .select({
            id:
              campaignPositions.id,
          })
          .from(
            campaignPositions,
          )
          .where(
            and(
              eq(
                campaignPositions.id,
                positionId,
              ),
  
              // Position phải thuộc đúng campaign.
              eq(
                campaignPositions.campaignId,
                campaignId,
              ),
  
              eq(
                campaignPositions.isActive,
                true,
              ),
            ),
          )
          .limit(1);
  
      if (!position) {
        throw new NotFoundException({
          code:
            'CAMPAIGN_POSITION_NOT_AVAILABLE',
  
          message:
            'Vị trí không tồn tại hoặc không thuộc chiến dịch này.',
        });
      }
    }
  
    private ensureTaskManagementOpen(
      status:
        | 'DRAFT'
        | 'PENDING_REVIEW'
        | 'PUBLISHED'
        | 'ONGOING'
        | 'COMPLETED'
        | 'CANCELLED',
    ): void {
      /*
       * Khi campaign đã kết thúc hoặc bị hủy,
       * cấu trúc công việc được khóa.
       */
      if (
        status === 'COMPLETED'
        || status === 'CANCELLED'
      ) {
        throw new ConflictException({
          code:
            'CAMPAIGN_TASK_MANAGEMENT_CLOSED',
  
          message:
            'Không thể thay đổi công việc của chiến dịch đã kết thúc hoặc bị hủy.',
        });
      }
    }
    


}