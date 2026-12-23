-- CreateTable
CREATE TABLE "workout_templates" (
    "id" UUID NOT NULL,
    "coach_id" UUID NOT NULL,
    "title" VARCHAR(80) NOT NULL,
    "sport" "PrimarySport" NOT NULL,
    "duration_minutes" INTEGER,
    "structure" JSONB,
    "coach_message" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "workout_templates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "workout_templates_coach_id_idx" ON "workout_templates"("coach_id");

-- AddForeignKey
ALTER TABLE "workout_templates" ADD CONSTRAINT "workout_templates_coach_id_fkey" FOREIGN KEY ("coach_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

