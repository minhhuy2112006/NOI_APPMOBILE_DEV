import {
    index,
    integer,
    pgTable,
    timestamp,
    uuid,
    varchar,
  } from 'drizzle-orm/pg-core';
  
  import {
    taskAssignments,
  } from './task-assignments';
  
  import {
    users,
  } from './users';
  
  export const taskEvidences =
    pgTable(
      'task_evidences',
      {
        id:
          uuid('id')
            .primaryKey()
            .defaultRandom(),
  
        taskAssignmentId:
          uuid(
            'task_assignment_id',
          )
            .notNull()
            .references(
              () =>
                taskAssignments.id,
              {
                onDelete:
                  'cascade',
              },
            ),
  
        uploadedByUserId:
          uuid(
            'uploaded_by_user_id',
          )
            .notNull()
            .references(
              () => users.id,
              {
                onDelete:
                  'restrict',
              },
            ),
  
        storageKey:
          varchar(
            'storage_key',
            {
              length: 500,
            },
          ).notNull(),
  
        originalFilename:
          varchar(
            'original_filename',
            {
              length: 255,
            },
          ).notNull(),
  
        mimeType:
          varchar(
            'mime_type',
            {
              length: 100,
            },
          ).notNull(),
  
        sizeBytes:
          integer(
            'size_bytes',
          ).notNull(),
  
        createdAt:
          timestamp(
            'created_at',
            {
              withTimezone: true,
            },
          )
            .notNull()
            .defaultNow(),
      },
      (
        table,
      ) => [
        index(
          'task_evidences_assignment_idx',
        ).on(
          table.taskAssignmentId,
        ),
      ],
    );