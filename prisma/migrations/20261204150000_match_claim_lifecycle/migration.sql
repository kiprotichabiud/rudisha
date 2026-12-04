-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "claimedAt" TIMESTAMPTZ(3),
ADD COLUMN     "dismissedAt" TIMESTAMPTZ(3);

-- One active verification at a time for each found report and lost report.
CREATE UNIQUE INDEX "Match_foundReportId_live_claim_key"
ON "Match"("foundReportId")
WHERE "status" IN ('VERIFYING', 'VERIFIED');

CREATE UNIQUE INDEX "Match_lostReportId_live_claim_key"
ON "Match"("lostReportId")
WHERE "status" IN ('VERIFYING', 'VERIFIED');
