CREATE TYPE "public"."donation_status" AS ENUM('PENDING', 'SUCCESS', 'FAILED', 'CANCELLED', 'REFUNDED');--> statement-breakpoint
CREATE TYPE "public"."donation_payment_provider" AS ENUM('VNPAY');--> statement-breakpoint
CREATE TYPE "public"."donation_payment_status" AS ENUM('PENDING', 'SUCCESS', 'FAILED', 'CANCELLED', 'REFUNDED');--> statement-breakpoint
CREATE TABLE "campaign_donation_settings" (
	"campaign_id" uuid PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"goal_amount_vnd" integer,
	"min_amount_vnd" integer DEFAULT 10000 NOT NULL,
	"max_amount_vnd" integer DEFAULT 100000000 NOT NULL,
	"allow_anonymous" boolean DEFAULT true NOT NULL,
	"opens_at" timestamp with time zone,
	"closes_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "donations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"donor_user_id" uuid NOT NULL,
	"amount_vnd" integer NOT NULL,
	"anonymous" boolean DEFAULT false NOT NULL,
	"message" varchar(500),
	"status" "donation_status" DEFAULT 'PENDING' NOT NULL,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "donation_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"donation_id" uuid NOT NULL,
	"provider" "donation_payment_provider" DEFAULT 'VNPAY' NOT NULL,
	"status" "donation_payment_status" DEFAULT 'PENDING' NOT NULL,
	"provider_txn_ref" varchar(100) NOT NULL,
	"amount_vnd" integer NOT NULL,
	"ip_address" varchar(64),
	"provider_transaction_no" varchar(100),
	"bank_code" varchar(50),
	"response_code" varchar(20),
	"transaction_status" varchar(20),
	"paid_at" timestamp with time zone,
	"raw_response" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "campaign_donation_settings" ADD CONSTRAINT "campaign_donation_settings_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donations" ADD CONSTRAINT "donations_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donations" ADD CONSTRAINT "donations_donor_user_id_users_id_fk" FOREIGN KEY ("donor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_payments" ADD CONSTRAINT "donation_payments_donation_id_donations_id_fk" FOREIGN KEY ("donation_id") REFERENCES "public"."donations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "donations_campaign_idx" ON "donations" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "donations_donor_idx" ON "donations" USING btree ("donor_user_id");--> statement-breakpoint
CREATE INDEX "donations_status_idx" ON "donations" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "donation_payments_donation_unique" ON "donation_payments" USING btree ("donation_id");--> statement-breakpoint
CREATE UNIQUE INDEX "donation_payments_txn_ref_unique" ON "donation_payments" USING btree ("provider_txn_ref");--> statement-breakpoint
CREATE INDEX "donation_payments_status_idx" ON "donation_payments" USING btree ("status");