import {
    index,
    pgEnum,
    pgTable,
    text,
    timestamp,
    uniqueIndex,
    uuid,
    check,
    varchar,
  } from 'drizzle-orm/pg-core';
  
  import {
    campaignApplications,
  } from './campaign-applications';
  
  import {
    campaignTasks,
  } from './campaign-tasks';
  
  import {
    users,
  } from './users';
  
  import {
    sql,
  } from 'drizzle-orm';

  /*
   * Đây là trạng thái thực hiện công việc của từng TNV,
   * không phải trạng thái của bản thân Task.
   */
  export const taskAssignmentStatusEnum =
    pgEnum(
      'task_assignment_status',
      [
        'ASSIGNED',
        'IN_PROGRESS',
        'PENDING_REVIEW',
        'NEEDS_REWORK',
        'COMPLETED',
      ],
    );
  
  export const taskAssignments =
    pgTable(
      'task_assignments',
      {
        id:
          uuid('id')
            .defaultRandom()
            .primaryKey(),
  
        taskId:
          uuid('task_id')
            .notNull()
            .references(
              () => campaignTasks.id,
              {
                onDelete: 'restrict',
              },
            ),
  
        /*
         * Assignment gắn với application thay vì user trực tiếp.
         * Nhờ đó biết chính xác người này tham gia campaign nào,
         * ở position nào và trạng thái tham gia hiện tại.
         */
        campaignApplicationId:
          uuid('campaign_application_id')
            .notNull()
            .references(
              () => campaignApplications.id,
              {
                onDelete: 'restrict',
              },
            ),
  
        /*
         * Người trong BTC thực hiện việc phân công.
         */
        assignedByUserId:
          uuid('assigned_by_user_id')
            .notNull()
            .references(
              () => users.id,
              {
                onDelete: 'restrict',
              },
            ),
  
        status:
          taskAssignmentStatusEnum(
            'status',
          )
            .default('ASSIGNED')
            .notNull(),
  
        /*
         * Ghi chú của BTC khi giao việc.
         */
        assignmentNote:
          text('assignment_note'),
        
          /*
          * Thời gian riêng của assignment.
          *
          * Cùng một task có thể giao nhiều TNV
          * nhưng mỗi người làm ca khác nhau.
          */
         scheduledStartAt:
           timestamp(
             'scheduled_start_at',
             {
               withTimezone: true,
             },
           ),
         
         scheduledEndAt:
           timestamp(
             'scheduled_end_at',
             {
               withTimezone: true,
             },
           ),
         
         /*
          * Khu vực làm việc riêng của TNV.
          */
         workLocation:
           varchar(
             'work_location',
             {
               length: 255,
             },
           ),

        /*
         * TNV có thể ghi chú khi gửi công việc để review.
         */
        submissionNote:
          text('submission_note'),
  
        /*
         * BTC ghi lý do duyệt hoặc yêu cầu làm lại.
         */
        reviewNote:
          text('review_note'),
  
        startedAt:
          timestamp(
            'started_at',
            {
              withTimezone: true,
            },
          ),
  
        submittedAt:
          timestamp(
            'submitted_at',
            {
              withTimezone: true,
            },
          ),
  
        reviewedAt:
          timestamp(
            'reviewed_at',
            {
              withTimezone: true,
            },
          ),
  
        reworkRequestedAt:
          timestamp(
            'rework_requested_at',
            {
              withTimezone: true,
            },
          ),
  
        completedAt:
          timestamp(
            'completed_at',
            {
              withTimezone: true,
            },
          ),
  
        createdAt:
          timestamp(
            'created_at',
            {
              withTimezone: true,
            },
          )
            .defaultNow()
            .notNull(),
  
        updatedAt:
          timestamp(
            'updated_at',
            {
              withTimezone: true,
            },
          )
            .defaultNow()
            .notNull(),
      },
  
      (table) => [
        /*
         * Một TNV không được nhận cùng một task hai lần.
         */
        uniqueIndex(
          'task_assignments_task_application_unique',
        ).on(
          table.taskId,
          table.campaignApplicationId,
        ),
  
        index(
          'task_assignments_task_id_idx',
        ).on(
          table.taskId,
        ),
  
        index(
          'task_assignments_application_id_idx',
        ).on(
          table.campaignApplicationId,
        ),
  
        index(
          'task_assignments_status_idx',
        ).on(
          table.status,
        ),
  
        index(
          'task_assignments_task_status_idx',
        ).on(
          table.taskId,
          table.status,
        ),
        /*
        * Nếu có lịch thì phải có đủ start + end
        * và end phải nằm sau start.
        */
        check(
        'task_assignments_schedule_valid',
        sql`
            (
            (
                ${table.scheduledStartAt} IS NULL
                AND
                ${table.scheduledEndAt} IS NULL
            )
            OR
            (
                ${table.scheduledStartAt} IS NOT NULL
                AND
                ${table.scheduledEndAt} IS NOT NULL
                AND
                ${table.scheduledEndAt}
                > ${table.scheduledStartAt}
            )
            )
        `,
        ),
      ],
    );