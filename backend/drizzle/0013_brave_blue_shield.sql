CREATE TYPE "public"."campaign_attendance_status" AS ENUM('CHECKED_IN', 'CHECKED_OUT', 'ABSENT');--> statement-breakpoint
CREATE TABLE "campaign_attendance_settings" (
	"campaign_id" uuid PRIMARY KEY NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"radius_meters" integer DEFAULT 300 NOT NULL,
	"requires_location" boolean DEFAULT true NOT NULL,
	"check_in_opens_at" timestamp with time zone NOT NULL,
	"check_in_closes_at" timestamp with time zone NOT NULL,
	"check_out_closes_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "campaign_attendances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"campaign_application_id" uuid NOT NULL,
	"status" "campaign_attendance_status" NOT NULL,
	"check_in_at" timestamp with time zone,
	"check_in_latitude" double precision,
	"check_in_longitude" double precision,
	"check_in_distance_meters" double precision,
	"check_out_at" timestamp with time zone,
	"check_out_latitude" double precision,
	"check_out_longitude" double precision,
	"check_out_distance_meters" double precision,
	"marked_absent_at" timestamp with time zone,
	"marked_absent_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_evidences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_assignment_id" uuid NOT NULL,
	"uploaded_by_user_id" uuid NOT NULL,
	"storage_key" varchar(500) NOT NULL,
	"original_filename" varchar(255) NOT NULL,
	"mime_type" varchar(100) NOT NULL,
	"size_bytes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "campaign_attendance_settings" ADD CONSTRAINT "campaign_attendance_settings_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_attendances" ADD CONSTRAINT "campaign_attendances_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_attendances" ADD CONSTRAINT "campaign_attendances_campaign_application_id_campaign_applications_id_fk" FOREIGN KEY ("campaign_application_id") REFERENCES "public"."campaign_applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_attendances" ADD CONSTRAINT "campaign_attendances_marked_absent_by_user_id_users_id_fk" FOREIGN KEY ("marked_absent_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_evidences" ADD CONSTRAINT "task_evidences_task_assignment_id_task_assignments_id_fk" FOREIGN KEY ("task_assignment_id") REFERENCES "public"."task_assignments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_evidences" ADD CONSTRAINT "task_evidences_uploaded_by_user_id_users_id_fk" FOREIGN KEY ("uploaded_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_attendances_application_unique" ON "campaign_attendances" USING btree ("campaign_application_id");--> statement-breakpoint
CREATE INDEX "campaign_attendances_campaign_idx" ON "campaign_attendances" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "task_evidences_assignment_idx" ON "task_evidences" USING btree ("task_assignment_id");