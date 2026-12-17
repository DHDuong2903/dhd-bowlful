-- AlterTable
ALTER TABLE "offers" ALTER COLUMN "status" SET DEFAULT 'inactive';

-- Migrate legacy draft/paused statuses to inactive
UPDATE "offers" SET "status" = 'inactive' WHERE "status" IN ('draft', 'paused');
