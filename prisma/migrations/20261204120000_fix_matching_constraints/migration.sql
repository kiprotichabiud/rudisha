-- Generated from the live database to prisma/schema.prisma with Prisma 7.10.1.
-- Idempotent so fresh deployments can apply this after the original matching migration.

-- AlterTable
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "email" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Match_foundReportId_status_idx" ON "Match"("foundReportId", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId", "readAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email");

-- AddForeignKey
DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'Match_lostReportId_fkey'
      AND conrelid = '"Match"'::regclass
  ) THEN
    ALTER TABLE "Match" ADD CONSTRAINT "Match_lostReportId_fkey"
      FOREIGN KEY ("lostReportId") REFERENCES "Report"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'Match_foundReportId_fkey'
      AND conrelid = '"Match"'::regclass
  ) THEN
    ALTER TABLE "Match" ADD CONSTRAINT "Match_foundReportId_fkey"
      FOREIGN KEY ("foundReportId") REFERENCES "Report"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'Notification_userId_fkey'
      AND conrelid = '"Notification"'::regclass
  ) THEN
    ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'Notification_matchId_fkey'
      AND conrelid = '"Notification"'::regclass
  ) THEN
    ALTER TABLE "Notification" ADD CONSTRAINT "Notification_matchId_fkey"
      FOREIGN KEY ("matchId") REFERENCES "Match"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$migration$;
