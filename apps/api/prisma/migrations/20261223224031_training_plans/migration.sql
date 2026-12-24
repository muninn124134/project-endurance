-- CreateEnum
CREATE TYPE "PlanDraftStatus" AS ENUM ('GENERATING', 'READY', 'SAVED', 'DISCARDED');

-- AlterTable
ALTER TABLE "workouts" ADD COLUMN     "block_id" UUID,
ADD COLUMN     "cycle_id" UUID;

-- CreateTable
CREATE TABLE "training_cycles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "start_date" DATE NOT NULL,
    "race_date" DATE NOT NULL,
    "answers" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_cycles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_blocks" (
    "id" UUID NOT NULL,
    "cycle_id" UUID NOT NULL,
    "index" INTEGER NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_drafts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "status" "PlanDraftStatus" NOT NULL DEFAULT 'GENERATING',
    "cycle_id" UUID,
    "block_index" INTEGER NOT NULL,
    "total_blocks" INTEGER NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "answers" JSONB NOT NULL,
    "workouts" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "training_cycles_user_id_race_date_idx" ON "training_cycles"("user_id", "race_date");

-- CreateIndex
CREATE UNIQUE INDEX "training_blocks_cycle_id_index_key" ON "training_blocks"("cycle_id", "index");

-- CreateIndex
CREATE INDEX "plan_drafts_user_id_created_at_idx" ON "plan_drafts"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "training_cycles" ADD CONSTRAINT "training_cycles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_blocks" ADD CONSTRAINT "training_blocks_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "training_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_drafts" ADD CONSTRAINT "plan_drafts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_drafts" ADD CONSTRAINT "plan_drafts_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "training_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "training_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_block_id_fkey" FOREIGN KEY ("block_id") REFERENCES "training_blocks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

