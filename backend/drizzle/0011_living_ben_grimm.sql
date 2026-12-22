ALTER TABLE "campaign_tasks" ADD COLUMN "code" varchar(60);--> statement-breakpoint
ALTER TABLE "task_assignments" ADD COLUMN "scheduled_start_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "task_assignments" ADD COLUMN "scheduled_end_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "task_assignments" ADD COLUMN "work_location" varchar(255);--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_tasks_campaign_code_unique" ON "campaign_tasks" USING btree ("campaign_id","code");--> statement-breakpoint
ALTER TABLE "task_assignments" ADD CONSTRAINT "task_assignments_schedule_valid" CHECK (
            (
            (
                "task_assignments"."scheduled_start_at" IS NULL
                AND
                "task_assignments"."scheduled_end_at" IS NULL
            )
            OR
            (
                "task_assignments"."scheduled_start_at" IS NOT NULL
                AND
                "task_assignments"."scheduled_end_at" IS NOT NULL
                AND
                "task_assignments"."scheduled_end_at"
                > "task_assignments"."scheduled_start_at"
            )
            )
        );