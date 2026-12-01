-- Add the revised private lost-report fields.
ALTER TABLE "Report"
ADD COLUMN "description" TEXT,
ADD COLUMN "identifiers" TEXT;

-- Store private photo metadata. File objects remain in private object storage.
CREATE TABLE "ReportPhoto" (
    "id" UUID NOT NULL,
    "reportId" UUID NOT NULL,
    "storageKey" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReportPhoto_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ReportPhoto_storageKey_key" ON "ReportPhoto"("storageKey");
CREATE UNIQUE INDEX "ReportPhoto_reportId_position_key" ON "ReportPhoto"("reportId", "position");

ALTER TABLE "ReportPhoto"
ADD CONSTRAINT "ReportPhoto_reportId_fkey"
FOREIGN KEY ("reportId") REFERENCES "Report"("id") ON DELETE CASCADE ON UPDATE CASCADE;
