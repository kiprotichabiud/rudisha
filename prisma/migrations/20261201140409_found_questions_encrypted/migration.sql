-- CreateEnum
CREATE TYPE "ItemLocation" AS ENUM ('WITH_FINDER', 'LEFT_AT_PLACE');

-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "itemLocation" "ItemLocation",
ADD COLUMN     "itemLocationNote" TEXT;

-- CreateTable
CREATE TABLE "VerificationQuestion" (
    "id" UUID NOT NULL,
    "reportId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "prompt" TEXT NOT NULL,
    "expectedAnswerEnc" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VerificationQuestion_reportId_position_key" ON "VerificationQuestion"("reportId", "position");

-- AddForeignKey
ALTER TABLE "VerificationQuestion" ADD CONSTRAINT "VerificationQuestion_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "Report"("id") ON DELETE CASCADE ON UPDATE CASCADE;
