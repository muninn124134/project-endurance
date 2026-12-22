-- CreateEnum
CREATE TYPE "TrainingExperience" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- CreateEnum
CREATE TYPE "PrimarySport" AS ENUM ('RUNNING', 'CYCLING', 'SWIMMING', 'OTHER');

-- CreateTable
CREATE TABLE "athlete_profiles" (
    "user_id" UUID NOT NULL,
    "experience" "TrainingExperience" NOT NULL,
    "primary_sport" "PrimarySport" NOT NULL,
    "other_sport" VARCHAR(60),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "athlete_profiles_pkey" PRIMARY KEY ("user_id")
);

-- AddForeignKey
ALTER TABLE "athlete_profiles" ADD CONSTRAINT "athlete_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
