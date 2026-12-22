CREATE TYPE "public"."donation_bank_transaction_match_status" AS ENUM('MATCHED', 'MANUALLY_MATCHED', 'UNMATCHED', 'ACCOUNT_MISMATCH', 'IGNORED_DEBIT');--> statement-breakpoint
CREATE TABLE "donation_bank_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" varchar(40) DEFAULT 'SEPAY_BANK_HUB' NOT NULL,
	"provider_transaction_id" varchar(150) NOT NULL,
	"bank_connection_id" uuid,
	"donation_id" uuid,
	"gateway" varchar(100) NOT NULL,
	"bank_account_xid" varchar(100) NOT NULL,
	"account_number" varchar(100) NOT NULL,
	"virtual_account" varchar(100),
	"payment_code" varchar(150),
	"content" text NOT NULL,
	"transfer_type" varchar(20) NOT NULL,
	"amount_vnd" integer NOT NULL,
	"reference_code" varchar(255),
	"accumulated_vnd" integer DEFAULT 0 NOT NULL,
	"transaction_at" timestamp with time zone NOT NULL,
	"match_status" "donation_bank_transaction_match_status" DEFAULT 'UNMATCHED' NOT NULL,
	"raw_payload" jsonb NOT NULL,
	"matched_at" timestamp with time zone,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "donation_bank_transactions" ADD CONSTRAINT "donation_bank_transactions_bank_connection_id_organization_bank_connections_id_fk" FOREIGN KEY ("bank_connection_id") REFERENCES "public"."organization_bank_connections"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donation_bank_transactions" ADD CONSTRAINT "donation_bank_transactions_donation_id_donations_id_fk" FOREIGN KEY ("donation_id") REFERENCES "public"."donations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "donation_bank_transactions_provider_transaction_unique" ON "donation_bank_transactions" USING btree ("provider","provider_transaction_id");--> statement-breakpoint
CREATE INDEX "donation_bank_transactions_bank_account_idx" ON "donation_bank_transactions" USING btree ("bank_account_xid");--> statement-breakpoint
CREATE INDEX "donation_bank_transactions_match_status_idx" ON "donation_bank_transactions" USING btree ("match_status");--> statement-breakpoint
CREATE INDEX "donation_bank_transactions_donation_idx" ON "donation_bank_transactions" USING btree ("donation_id");