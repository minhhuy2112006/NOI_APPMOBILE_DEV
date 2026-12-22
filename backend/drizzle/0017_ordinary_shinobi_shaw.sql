ALTER TABLE "donations" DROP CONSTRAINT "donations_campaign_id_campaigns_id_fk";
--> statement-breakpoint
ALTER TABLE "donations" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "donations" ALTER COLUMN "status" SET DEFAULT 'PENDING'::text;--> statement-breakpoint
DROP TYPE "public"."donation_status";--> statement-breakpoint
CREATE TYPE "public"."donation_status" AS ENUM('PENDING', 'SUCCESS', 'FAILED', 'CANCELLED', 'PENDING_PAYMENT', 'PARTIALLY_PAID', 'OVERPAID', 'EXPIRED');--> statement-breakpoint
ALTER TABLE "donations" ALTER COLUMN "status" SET DEFAULT 'PENDING'::"public"."donation_status";--> statement-breakpoint
ALTER TABLE "donations" ALTER COLUMN "status" SET DATA TYPE "public"."donation_status" USING "status"::"public"."donation_status";--> statement-breakpoint
DROP INDEX "donations_status_idx";--> statement-breakpoint
ALTER TABLE "donations" ALTER COLUMN "message" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "donations" ADD COLUMN "bank_connection_id" uuid;--> statement-breakpoint
ALTER TABLE "donations" ADD COLUMN "reference" varchar(40);--> statement-breakpoint
ALTER TABLE "donations" ADD COLUMN "received_amount_vnd" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "donations" ADD COLUMN "provider_bank_account_xid" varchar(100);--> statement-breakpoint
ALTER TABLE "donations" ADD COLUMN "recipient_bank_bin" varchar(20);--> statement-breakpoint
ALTER TABLE "donations" ADD COLUMN "recipient_bank_code" varchar(50);--> statement-breakpoint
ALTER TABLE "donations" ADD COLUMN "recipient_brand_name" varchar(100);--> statement-breakpoint
ALTER TABLE "donations" ADD COLUMN "recipient_account_number" varchar(100);--> statement-breakpoint
ALTER TABLE "donations" ADD COLUMN "recipient_account_holder_name" varchar(255);--> statement-breakpoint
ALTER TABLE "donations" ADD COLUMN "transfer_description" varchar(255);--> statement-breakpoint
ALTER TABLE "donations" ADD COLUMN "qr_url" text;--> statement-breakpoint
ALTER TABLE "donations" ADD COLUMN "expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "donations" ADD COLUMN "has_late_payment" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "donations" ADD COLUMN "last_payment_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "donations" ADD CONSTRAINT "donations_bank_connection_id_organization_bank_connections_id_fk" FOREIGN KEY ("bank_connection_id") REFERENCES "public"."organization_bank_connections"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donations" ADD CONSTRAINT "donations_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "donations_reference_unique" ON "donations" USING btree ("reference");