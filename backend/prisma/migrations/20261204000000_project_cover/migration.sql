-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "cover" JSONB NOT NULL DEFAULT '{"x":50,"y":50,"zoom":1}';
