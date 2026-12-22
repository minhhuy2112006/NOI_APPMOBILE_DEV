CREATE TABLE "organization_bank_hub_profiles" (
	"organization_id" uuid PRIMARY KEY NOT NULL,
	"company_xid" varchar(100) NOT NULL,
	"status" varchar(30) DEFAULT 'ACTIVE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organization_bank_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"provider" varchar(40) DEFAULT 'SEPAY_BANK_HUB' NOT NULL,
	"provider_bank_account_xid" varchar(100) NOT NULL,
	"brand_name" varchar(100) NOT NULL,
	"bank_bin" varchar(20) NOT NULL,
	"bank_code" varchar(50) NOT NULL,
	"account_type" varchar(50) NOT NULL,
	"account_number" varchar(100) NOT NULL,
	"account_holder_name" varchar(255) NOT NULL,
	"qr_ready" boolean DEFAULT false NOT NULL,
	"qr_account_number" varchar(100),
	"qr_account_holder_name" varchar(255),
	"qr_memo_prefix" varchar(100) DEFAULT '' NOT NULL,
	"provider_va_xid" varchar(100),
	"active" boolean DEFAULT true NOT NULL,
	"linked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "organization_bank_hub_profiles" ADD CONSTRAINT "organization_bank_hub_profiles_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_bank_connections" ADD CONSTRAINT "organization_bank_connections_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "organization_bank_hub_profiles_company_xid_unique" ON "organization_bank_hub_profiles" USING btree ("company_xid");--> statement-breakpoint
CREATE UNIQUE INDEX "organization_bank_connections_provider_account_unique" ON "organization_bank_connections" USING btree ("provider_bank_account_xid");--> statement-breakpoint
CREATE INDEX "organization_bank_connections_organization_idx" ON "organization_bank_connections" USING btree ("organization_id");