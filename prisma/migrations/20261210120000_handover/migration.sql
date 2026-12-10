-- CreateEnum
CREATE TYPE "HandoverStatus" AS ENUM ('PENDING', 'COMPLETED', 'EXPIRED', 'CANCELLED');

-- AlterTable
ALTER TABLE "Match" ADD COLUMN "closedAt" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "Report" ADD COLUMN "closedAt" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "Handover" (
    "id" UUID NOT NULL,
    "matchId" UUID NOT NULL,
    "status" "HandoverStatus" NOT NULL DEFAULT 'PENDING',
    "codeEnc" TEXT NOT NULL,
    "failedEntries" INTEGER NOT NULL DEFAULT 0,
    "regenerations" INTEGER NOT NULL DEFAULT 0,
    "codeExpiresAt" TIMESTAMPTZ(3) NOT NULL,
    "confirmedById" UUID,
    "completedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Handover_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Handover_failedEntries_check" CHECK ("failedEntries" >= 0),
    CONSTRAINT "Handover_regenerations_check" CHECK ("regenerations" BETWEEN 0 AND 3)
);

-- CreateIndex
CREATE UNIQUE INDEX "Handover_matchId_key" ON "Handover"("matchId");

-- AddForeignKey
ALTER TABLE "Handover" ADD CONSTRAINT "Handover_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Handover" ADD CONSTRAINT "Handover_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
