-- AlterTable
ALTER TABLE "workouts" ADD COLUMN     "athlete_note" VARCHAR(1000),
ADD COLUMN     "completed_date" DATE,
ADD COLUMN     "rpe" INTEGER;
