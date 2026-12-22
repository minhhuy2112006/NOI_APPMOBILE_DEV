CREATE TYPE "public"."campaign_task_priority" AS ENUM('LOW', 'NORMAL', 'HIGH', 'URGENT');--> statement-breakpoint
CREATE TABLE "campaign_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"position_id" uuid,
	"created_by_user_id" uuid NOT NULL,
	"title" varchar(180) NOT NULL,
	"description" text,
	"instructions" text,
	"priority" "campaign_task_priority" DEFAULT 'NORMAL' NOT NULL,
	"due_at" timestamp with time zone,
	"requires_evidence" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "campaign_tasks" ADD CONSTRAINT "campaign_tasks_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_tasks" ADD CONSTRAINT "campaign_tasks_position_id_campaign_positions_id_fk" FOREIGN KEY ("position_id") REFERENCES "public"."campaign_positions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_tasks" ADD CONSTRAINT "campaign_tasks_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "campaign_tasks_campaign_id_idx" ON "campaign_tasks" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "campaign_tasks_position_id_idx" ON "campaign_tasks" USING btree ("position_id");--> statement-breakpoint
CREATE INDEX "campaign_tasks_active_idx" ON "campaign_tasks" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "campaign_tasks_campaign_active_idx" ON "campaign_tasks" USING btree ("campaign_id","is_active");--> statement-breakpoint
CREATE INDEX "campaign_tasks_due_at_idx" ON "campaign_tasks" USING btree ("due_at");