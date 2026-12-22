CREATE TYPE "public"."task_assignment_status" AS ENUM('ASSIGNED', 'IN_PROGRESS', 'PENDING_REVIEW', 'NEEDS_REWORK', 'COMPLETED');--> statement-breakpoint
CREATE TABLE "task_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"campaign_application_id" uuid NOT NULL,
	"assigned_by_user_id" uuid NOT NULL,
	"status" "task_assignment_status" DEFAULT 'ASSIGNED' NOT NULL,
	"assignment_note" text,
	"submission_note" text,
	"review_note" text,
	"started_at" timestamp with time zone,
	"submitted_at" timestamp with time zone,
	"reviewed_at" timestamp with time zone,
	"rework_requested_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "task_assignments" ADD CONSTRAINT "task_assignments_task_id_campaign_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."campaign_tasks"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_assignments" ADD CONSTRAINT "task_assignments_campaign_application_id_campaign_applications_id_fk" FOREIGN KEY ("campaign_application_id") REFERENCES "public"."campaign_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_assignments" ADD CONSTRAINT "task_assignments_assigned_by_user_id_users_id_fk" FOREIGN KEY ("assigned_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "task_assignments_task_application_unique" ON "task_assignments" USING btree ("task_id","campaign_application_id");--> statement-breakpoint
CREATE INDEX "task_assignments_task_id_idx" ON "task_assignments" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "task_assignments_application_id_idx" ON "task_assignments" USING btree ("campaign_application_id");--> statement-breakpoint
CREATE INDEX "task_assignments_status_idx" ON "task_assignments" USING btree ("status");--> statement-breakpoint
CREATE INDEX "task_assignments_task_status_idx" ON "task_assignments" USING btree ("task_id","status");