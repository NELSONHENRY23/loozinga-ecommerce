CREATE UNIQUE INDEX "product_variant_sizes_variant_id_id_unique"
ON "product_variant_sizes" USING btree ("variant_id","id");
--> statement-breakpoint

CREATE UNIQUE INDEX "product_variants_product_id_id_unique"
ON "product_variants" USING btree ("product_id","id");
--> statement-breakpoint

CREATE TABLE "product_inventory" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"variant_id" uuid,
	"variant_size_id" uuid,
	"sku" varchar(100) NOT NULL,
	"stock_quantity" integer DEFAULT 0 NOT NULL,
	"low_stock_threshold" integer DEFAULT 5 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_inventory_sku_unique" UNIQUE("sku"),
	CONSTRAINT "inventory_stock_non_negative" CHECK ("product_inventory"."stock_quantity" >= 0),
	CONSTRAINT "inventory_threshold_non_negative" CHECK ("product_inventory"."low_stock_threshold" >= 0),
	CONSTRAINT "inventory_sku_not_empty" CHECK (length(trim("product_inventory"."sku")) > 0),
	CONSTRAINT "inventory_size_requires_variant" CHECK ("product_inventory"."variant_size_id" IS NULL 
        OR "product_inventory"."variant_id" IS NOT NULL
      )
);
--> statement-breakpoint
ALTER TABLE "product_inventory" ADD CONSTRAINT "product_inventory_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_inventory" ADD CONSTRAINT "inventory_product_variant_fk" FOREIGN KEY ("product_id","variant_id") REFERENCES "public"."product_variants"("product_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_inventory" ADD CONSTRAINT "inventory_variant_size_fk" FOREIGN KEY ("variant_id","variant_size_id") REFERENCES "public"."product_variant_sizes"("variant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_product_only_unique" ON "product_inventory" USING btree ("product_id") WHERE 
            "product_inventory"."variant_id" IS NULL
            AND "product_inventory"."variant_size_id" IS NULL
        ;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_variant_only_unique" ON "product_inventory" USING btree ("variant_id") WHERE 
            "product_inventory"."variant_id" IS NOT NULL
            AND "product_inventory"."variant_size_id" IS NULL
        ;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_variant_size_unique" ON "product_inventory" USING btree ("variant_size_id") WHERE 
            "product_inventory"."variant_size_id" IS NOT NULL
        ;--> statement-breakpoint
CREATE INDEX "inventory_product_id_idx"
ON "product_inventory" USING btree ("product_id");
--> statement-breakpoint

ALTER TABLE "public"."product_inventory"
ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

INSERT INTO "product_inventory" (
    "product_id",
    "sku",
    "stock_quantity"
)
SELECT
    p.id,
    'PRD-' || UPPER(REPLACE(p.id::text, '-', '')),
    0
FROM "products" p
WHERE NOT EXISTS (
    SELECT 1
    FROM "product_variants" v
    WHERE v.product_id = p.id
)
ON CONFLICT DO NOTHING;

--> statement-breakpoint

INSERT INTO "product_inventory" (
    "product_id",
    "variant_id",
    "sku",
    "stock_quantity"
)
SELECT
    v.product_id,
    v.id,
    'VAR-' || UPPER(REPLACE(v.id::text, '-', '')),
    0
FROM "product_variants" v
WHERE NOT EXISTS (
    SELECT 1
    FROM "product_variant_sizes" s
    WHERE s.variant_id = v.id
)
ON CONFLICT DO NOTHING;

--> statement-breakpoint

INSERT INTO "product_inventory" (
    "product_id",
    "variant_id",
    "variant_size_id",
    "sku",
    "stock_quantity"
)
SELECT
    v.product_id,
    v.id,
    s.id,
    'SIZ-' || UPPER(REPLACE(s.id::text, '-', '')),
    0
FROM "product_variant_sizes" s
INNER JOIN "product_variants" v
    ON v.id = s.variant_id
ON CONFLICT DO NOTHING;