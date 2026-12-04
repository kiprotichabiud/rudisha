CREATE TYPE "MatchStatus" AS ENUM (
  'SUGGESTED',
  'DISMISSED',
  'VERIFYING',
  'VERIFIED',
  'REJECTED',
  'CLOSED',
  'EXPIRED'
);

CREATE TYPE "NotificationType" AS ENUM (
  'NEW_MATCH',
  'VERIFICATION_REQUESTED',
  'ANSWERS_SUBMITTED',
  'ANSWERS_APPROVED',
  'ANSWERS_REJECTED',
  'HANDOVER_READY',
  'HANDOVER_COMPLETED',
  'CASE_CLOSED'
);

CREATE TYPE "MatchRunStatus" AS ENUM ('RUNNING', 'OK', 'FAILED', 'SKIPPED');

CREATE TABLE "Match" (
  "id" UUID NOT NULL,
  "reference" TEXT NOT NULL,
  "lostReportId" UUID NOT NULL,
  "foundReportId" UUID NOT NULL,
  "status" "MatchStatus" NOT NULL DEFAULT 'SUGGESTED',
  "score" INTEGER NOT NULL,
  "scoreLocation" INTEGER NOT NULL,
  "scoreText" INTEGER NOT NULL,
  "scoreAttributes" INTEGER NOT NULL,
  "breakdown" JSONB NOT NULL,
  "algoVersion" TEXT NOT NULL,
  "suggestedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "ownerSeenAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "Match_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Notification" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "type" "NotificationType" NOT NULL,
  "matchId" UUID,
  "readAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MatchRun" (
  "id" UUID NOT NULL,
  "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMPTZ(3),
  "status" "MatchRunStatus" NOT NULL DEFAULT 'RUNNING',
  "algoVersion" TEXT NOT NULL,
  "pairsEvaluated" INTEGER NOT NULL DEFAULT 0,
  "matchesCreated" INTEGER NOT NULL DEFAULT 0,
  "matchesExpired" INTEGER NOT NULL DEFAULT 0,
  "errorSummary" TEXT,
  CONSTRAINT "MatchRun_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Match_reference_key" ON "Match"("reference");
CREATE UNIQUE INDEX "Match_lostReportId_foundReportId_key" ON "Match"("lostReportId", "foundReportId");
CREATE INDEX "Match_lostReportId_status_idx" ON "Match"("lostReportId", "status");
CREATE INDEX "Match_foundReportId_status_idx" ON "Match"("foundReportId", "status");
CREATE INDEX "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId", "readAt", "createdAt");

ALTER TABLE "Match" ADD CONSTRAINT "Match_lostReportId_fkey"
  FOREIGN KEY ("lostReportId") REFERENCES "Report"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Match" ADD CONSTRAINT "Match_foundReportId_fkey"
  FOREIGN KEY ("foundReportId") REFERENCES "Report"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_matchId_fkey"
  FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;
