-- CreateTable
CREATE TABLE "offers" (
    "id" TEXT NOT NULL,
    "shop_id" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'cross_sell',
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "priority" INTEGER NOT NULL,
    "trigger" JSONB NOT NULL,
    "recommend" JSONB NOT NULL,
    "order_mode" TEXT NOT NULL DEFAULT 'auto',
    "order" JSONB NOT NULL DEFAULT '[]',
    "excluded_ids" JSONB NOT NULL DEFAULT '[]',
    "limit" INTEGER NOT NULL DEFAULT 4,
    "skip_in_cart" BOOLEAN NOT NULL DEFAULT true,
    "placements" JSONB NOT NULL,
    "title" TEXT NOT NULL DEFAULT 'You might also need',
    "first_view_at" TIMESTAMP(3),
    "members_dirty" BOOLEAN NOT NULL DEFAULT true,
    "members_refreshed_at" TIMESTAMP(3),
    "members_refreshing_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offer_members" (
    "offer_id" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "handle" TEXT,

    CONSTRAINT "offer_members_pkey" PRIMARY KEY ("offer_id","side","product_id")
);

-- CreateTable
CREATE TABLE "offer_stats_daily" (
    "offer_id" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "add_to_carts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "offer_stats_daily_pkey" PRIMARY KEY ("offer_id","day")
);

-- CreateIndex
CREATE INDEX "offers_shop_id_status_priority_idx" ON "offers"("shop_id", "status", "priority");

-- CreateIndex
CREATE INDEX "offers_shop_id_idx" ON "offers"("shop_id");

-- CreateIndex
CREATE INDEX "offer_members_offer_id_side_idx" ON "offer_members"("offer_id", "side");

-- AddForeignKey
ALTER TABLE "offers" ADD CONSTRAINT "offers_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_members" ADD CONSTRAINT "offer_members_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "offers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offer_stats_daily" ADD CONSTRAINT "offer_stats_daily_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "offers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
