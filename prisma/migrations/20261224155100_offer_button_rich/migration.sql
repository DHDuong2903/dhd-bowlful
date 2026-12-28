-- AlterTable
ALTER TABLE "offers" ADD COLUMN     "button_text" TEXT NOT NULL DEFAULT 'Add',
ADD COLUMN     "button_rich" JSONB NOT NULL DEFAULT '[]';
