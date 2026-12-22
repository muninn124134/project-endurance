-- CreateEnum
CREATE TYPE "CoachAthleteCount" AS ENUM ('NONE', 'FEW', 'MANY');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "coach_code" VARCHAR(16);

-- AlterTable
ALTER TABLE "workouts" ADD COLUMN     "created_by_id" UUID;

-- CreateTable
CREATE TABLE "coach_profiles" (
    "user_id" UUID NOT NULL,
    "athlete_count" "CoachAthleteCount" NOT NULL,
    "sports_coached" "PrimarySport"[],
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "coach_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "coach_athletes" (
    "coach_id" UUID NOT NULL,
    "athlete_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coach_athletes_pkey" PRIMARY KEY ("coach_id","athlete_id")
);

-- CreateIndex
CREATE INDEX "coach_athletes_athlete_id_idx" ON "coach_athletes"("athlete_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_coach_code_key" ON "users"("coach_code");

-- AddForeignKey
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coach_profiles" ADD CONSTRAINT "coach_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coach_athletes" ADD CONSTRAINT "coach_athletes_coach_id_fkey" FOREIGN KEY ("coach_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coach_athletes" ADD CONSTRAINT "coach_athletes_athlete_id_fkey" FOREIGN KEY ("athlete_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

