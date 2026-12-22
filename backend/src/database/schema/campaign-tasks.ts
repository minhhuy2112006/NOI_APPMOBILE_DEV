import {
    boolean,
    index,
    pgEnum,
    pgTable,
    text,
    timestamp,
    uuid,
    uniqueIndex,
    varchar,
  } from 'drizzle-orm/pg-core';
  
  import {
    campaigns,
  } from './campaigns';
  
  import {
    campaignPositions,
  } from './campaign-positions';
  
  import {
    users,
  } from './users';
  
  /*
   * Mức độ ưu tiên của công việc.
   *
   * Đây chỉ là priority để BTC sắp xếp công việc,
   * không phải trạng thái thực hiện của TNV.
   */
  export const campaignTaskPriorityEnum =
    pgEnum(
      'campaign_task_priority',
      [
        'LOW',
        'NORMAL',
        'HIGH',
        'URGENT',
      ],
    );
  
  export const campaignTasks =
    pgTable(
      'campaign_tasks',
      {
        id:
          uuid('id')
            .defaultRandom()
            .primaryKey(),
  
        /*
         * Mỗi task luôn thuộc về một campaign.
         */
        campaignId:
          uuid('campaign_id')
            .notNull()
            .references(
              () => campaigns.id,
              {
                onDelete: 'cascade',
              },
            ),
            /*
            * Mã task ổn định dùng cho Excel/import/integration.
            *
            * Nullable tạm thời để migration không làm hỏng
            * các task test đã tồn tại trước Phase 6G.
            */
            code: varchar(
                'code',
                {
                  length: 60,
                },
              ).notNull(),
        /*
         * NULL:
         * task có thể giao cho TNV ở bất kỳ position nào.
         *
         * Có giá trị:
         * task chỉ dành cho position tương ứng.
         *
         * Ví dụ:
         * "Chụp ảnh sân khấu" → Truyền thông.
         */
        positionId:
          uuid('position_id')
            .references(
              () => campaignPositions.id,
              {
                onDelete: 'restrict',
              },
            ),
  
        /*
         * Người trong BTC tạo task.
         * Dùng để audit sau này.
         */
        createdByUserId:
          uuid('created_by_user_id')
            .notNull()
            .references(
              () => users.id,
              {
                onDelete: 'restrict',
              },
            ),
  
        title:
          varchar(
            'title',
            {
              length: 180,
            },
          )
            .notNull(),
  
        /*
         * Nội dung mô tả tổng quát.
         */
        description:
          text('description'),
  
        /*
         * Hướng dẫn chi tiết nếu task cần quy trình thực hiện.
         */
        instructions:
          text('instructions'),
  
        priority:
          campaignTaskPriorityEnum(
            'priority',
          )
            .default('NORMAL')
            .notNull(),
  
        /*
         * Deadline của công việc.
         *
         * Nullable vì có task không cần deadline cố định.
         */
        dueAt:
          timestamp(
            'due_at',
            {
              withTimezone: true,
            },
          ),
  
        /*
         * Cho biết task có yêu cầu bằng chứng hoàn thành hay không.
         *
         * File/photo thực tế sẽ được xử lý
         * ở phần assignment/storage sau.
         */
        requiresEvidence:
          boolean(
            'requires_evidence',
          )
            .default(false)
            .notNull(),
  
        /*
         * Soft delete.
         *
         * Không xóa cứng task vì sau này assignment
         * và lịch sử thực hiện phải còn nguyên.
         */
        isActive:
          boolean('is_active')
            .default(true)
            .notNull(),
  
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
         * BTC thường lấy toàn bộ task của campaign.
         */
        index(
          'campaign_tasks_campaign_id_idx',
        ).on(
          table.campaignId,
        ),
  
        /*
         * Lọc task theo position.
         */
        index(
          'campaign_tasks_position_id_idx',
        ).on(
          table.positionId,
        ),
  
        /*
         * Query task còn hoạt động.
         */
        index(
          'campaign_tasks_active_idx',
        ).on(
          table.isActive,
        ),
  
        /*
         * Query phổ biến:
         * task đang hoạt động của một campaign.
         */
        index(
          'campaign_tasks_campaign_active_idx',
        ).on(
          table.campaignId,
          table.isActive,
        ),
  
        /*
         * Hỗ trợ danh sách task theo deadline.
         */
        index(
          'campaign_tasks_due_at_idx',
        ).on(
          table.dueAt,
        ),
        /*
        * Trong một campaign không được có hai task cùng code.
        *
        * PostgreSQL vẫn cho phép nhiều NULL,
        * giúp migration cũ an toàn.
        */
        uniqueIndex(
        'campaign_tasks_campaign_code_unique',
        ).on(
        table.campaignId,
        table.code,
        ),
      ],
    );