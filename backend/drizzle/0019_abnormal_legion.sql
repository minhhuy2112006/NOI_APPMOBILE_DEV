-- Tìm kiếm tiếng Việt không dấu.
CREATE EXTENSION IF NOT EXISTS unaccent;--> statement-breakpoint
CREATE TYPE "public"."media_visibility" AS ENUM('PUBLIC', 'PRIVATE');--> statement-breakpoint
CREATE TYPE "public"."campaign_post_type" AS ENUM('UPDATE', 'EXPENSE_REPORT');--> statement-breakpoint
CREATE TYPE "public"."verification_request_status" AS ENUM('PENDING', 'APPROVED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."verification_type" AS ENUM('IDENTITY', 'ORGANIZATION');--> statement-breakpoint
CREATE TYPE "public"."point_source" AS ENUM('PARTICIPATION', 'TASK', 'REDEMPTION', 'REDEMPTION_REFUND', 'ADJUSTMENT');--> statement-breakpoint
CREATE TYPE "public"."gift_redemption_status" AS ENUM('REQUESTED', 'PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."support_ticket_status" AS ENUM('OPEN', 'IN_PROGRESS', 'RESOLVED');--> statement-breakpoint
CREATE TYPE "public"."notification_type" AS ENUM('CAMPAIGN', 'ATTENDANCE', 'DONATION', 'SYSTEM');--> statement-breakpoint
CREATE TABLE "media_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"visibility" "media_visibility" DEFAULT 'PUBLIC' NOT NULL,
	"storage_key" varchar(500) NOT NULL,
	"mime_type" varchar(100) NOT NULL,
	"size_bytes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "campaign_milestones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"title" varchar(180) NOT NULL,
	"description" text,
	"location_name" varchar(255),
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "campaign_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"author_user_id" uuid NOT NULL,
	"type" "campaign_post_type" DEFAULT 'UPDATE' NOT NULL,
	"title" varchar(180) NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"amount_vnd" bigint,
	"image_urls" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"receipt_urls" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "campaign_favorites" (
	"user_id" uuid NOT NULL,
	"campaign_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_favorites_user_id_campaign_id_pk" PRIMARY KEY("user_id","campaign_id")
);
--> statement-breakpoint
CREATE TABLE "verification_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "verification_type" NOT NULL,
	"requester_user_id" uuid NOT NULL,
	"organization_id" uuid,
	"legal_name" varchar(180) NOT NULL,
	"document_type" varchar(40) NOT NULL,
	"document_last4" varchar(4) NOT NULL,
	"note" text,
	"status" "verification_request_status" DEFAULT 'PENDING' NOT NULL,
	"review_note" text,
	"reviewed_by_user_id" uuid,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "point_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"delta" integer NOT NULL,
	"source" "point_source" NOT NULL,
	"source_id" uuid NOT NULL,
	"description" varchar(255) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "point_entries_delta_nonzero" CHECK ("point_entries"."delta" <> 0)
);
--> statement-breakpoint
CREATE TABLE "gift_redemptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(20) NOT NULL,
	"user_id" uuid NOT NULL,
	"gift_id" uuid NOT NULL,
	"gift_title" varchar(180) NOT NULL,
	"points" integer NOT NULL,
	"recipient_name" varchar(120) NOT NULL,
	"recipient_phone" varchar(32) NOT NULL,
	"recipient_address" varchar(500) NOT NULL,
	"status" "gift_redemption_status" DEFAULT 'REQUESTED' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gift_redemptions_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "gifts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(180) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"points" integer NOT NULL,
	"stock" integer,
	"is_partner" boolean DEFAULT false NOT NULL,
	"image_url" text,
	"image_key" varchar(40),
	"active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gifts_points_positive" CHECK ("gifts"."points" > 0),
	CONSTRAINT "gifts_stock_valid" CHECK ("gifts"."stock" IS NULL OR "gifts"."stock" >= 0)
);
--> statement-breakpoint
CREATE TABLE "support_tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"subject" varchar(180) NOT NULL,
	"message" text NOT NULL,
	"status" "support_ticket_status" DEFAULT 'OPEN' NOT NULL,
	"reply" text,
	"replied_by_user_id" uuid,
	"replied_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"type" "notification_type" NOT NULL,
	"title" varchar(180) NOT NULL,
	"body" varchar(1000) NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "password_reset_codes" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"code_hash" varchar(64) NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "campaign_donation_settings" ALTER COLUMN "goal_amount_vnd" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "donation_bank_transactions" ALTER COLUMN "amount_vnd" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "donation_bank_transactions" ALTER COLUMN "accumulated_vnd" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "bio" varchar(300);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "volunteer_purpose" varchar(500);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "goal_hours" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "goal_year" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "donation_notification_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "category" varchar(60);--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "city" varchar(120);--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "format" varchar(20) DEFAULT 'ONSITE' NOT NULL;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "audience" text;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "preparation" text;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "skills" text[] DEFAULT ARRAY[]::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "benefits" text[] DEFAULT ARRAY[]::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "beneficiary" varchar(255);--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "story" text;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "gallery_urls" text[] DEFAULT ARRAY[]::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "contact_name" varchar(120);--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "contact_phone" varchar(32);--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "application_deadline" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "featured" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "review_note" text;--> statement-breakpoint
ALTER TABLE "campaign_applications" ADD COLUMN "contact_phone" varchar(32);--> statement-breakpoint
ALTER TABLE "campaign_applications" ADD COLUMN "skills" text[] DEFAULT ARRAY[]::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "campaign_applications" ADD COLUMN "review_note" text;--> statement-breakpoint
ALTER TABLE "campaign_attendance_settings" ADD COLUMN "requires_photo" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "campaign_attendances" ADD COLUMN "check_in_accuracy_meters" double precision;--> statement-breakpoint
ALTER TABLE "campaign_attendances" ADD COLUMN "check_in_photo_id" uuid;--> statement-breakpoint
ALTER TABLE "campaign_attendances" ADD COLUMN "check_out_accuracy_meters" double precision;--> statement-breakpoint
ALTER TABLE "campaign_attendances" ADD COLUMN "check_out_photo_id" uuid;--> statement-breakpoint
ALTER TABLE "media_files" ADD CONSTRAINT "media_files_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_milestones" ADD CONSTRAINT "campaign_milestones_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_posts" ADD CONSTRAINT "campaign_posts_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_posts" ADD CONSTRAINT "campaign_posts_author_user_id_users_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_favorites" ADD CONSTRAINT "campaign_favorites_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_favorites" ADD CONSTRAINT "campaign_favorites_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verification_requests" ADD CONSTRAINT "verification_requests_requester_user_id_users_id_fk" FOREIGN KEY ("requester_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verification_requests" ADD CONSTRAINT "verification_requests_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verification_requests" ADD CONSTRAINT "verification_requests_reviewed_by_user_id_users_id_fk" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_entries" ADD CONSTRAINT "point_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_redemptions" ADD CONSTRAINT "gift_redemptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_redemptions" ADD CONSTRAINT "gift_redemptions_gift_id_gifts_id_fk" FOREIGN KEY ("gift_id") REFERENCES "public"."gifts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_replied_by_user_id_users_id_fk" FOREIGN KEY ("replied_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_reset_codes" ADD CONSTRAINT "password_reset_codes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "media_files_owner_idx" ON "media_files" USING btree ("owner_user_id");--> statement-breakpoint
CREATE INDEX "campaign_milestones_campaign_idx" ON "campaign_milestones" USING btree ("campaign_id","start_at");--> statement-breakpoint
CREATE INDEX "campaign_posts_campaign_idx" ON "campaign_posts" USING btree ("campaign_id","created_at");--> statement-breakpoint
CREATE INDEX "campaign_favorites_campaign_idx" ON "campaign_favorites" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "verification_requests_status_idx" ON "verification_requests" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "verification_requests_identity_pending_unique" ON "verification_requests" USING btree ("requester_user_id") WHERE "verification_requests"."type" = 'IDENTITY' AND "verification_requests"."status" = 'PENDING';--> statement-breakpoint
CREATE UNIQUE INDEX "verification_requests_organization_pending_unique" ON "verification_requests" USING btree ("organization_id") WHERE "verification_requests"."type" = 'ORGANIZATION' AND "verification_requests"."status" = 'PENDING';--> statement-breakpoint
CREATE UNIQUE INDEX "point_entries_source_unique" ON "point_entries" USING btree ("user_id","source","source_id");--> statement-breakpoint
CREATE INDEX "point_entries_user_idx" ON "point_entries" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "gift_redemptions_user_idx" ON "gift_redemptions" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "gift_redemptions_status_idx" ON "gift_redemptions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "support_tickets_user_idx" ON "support_tickets" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "support_tickets_status_idx" ON "support_tickets" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "notifications_user_idx" ON "notifications" USING btree ("user_id","created_at");--> statement-breakpoint
ALTER TABLE "campaign_attendances" ADD CONSTRAINT "campaign_attendances_check_in_photo_id_media_files_id_fk" FOREIGN KEY ("check_in_photo_id") REFERENCES "public"."media_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_attendances" ADD CONSTRAINT "campaign_attendances_check_out_photo_id_media_files_id_fk" FOREIGN KEY ("check_out_photo_id") REFERENCES "public"."media_files"("id") ON DELETE set null ON UPDATE no action;