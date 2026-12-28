-- AlterTable
ALTER TABLE "shops" ADD COLUMN "currency_code" TEXT;

-- AlterTable
ALTER TABLE "offers" ADD COLUMN "discount_type" TEXT NOT NULL DEFAULT 'none',
ADD COLUMN "discount_value" TEXT;
