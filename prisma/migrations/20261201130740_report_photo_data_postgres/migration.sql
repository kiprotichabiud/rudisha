/*
  Warnings:

  - You are about to drop the column `storageKey` on the `ReportPhoto` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "ReportPhoto_storageKey_key";

-- AlterTable
ALTER TABLE "ReportPhoto" DROP COLUMN "storageKey";

-- CreateTable
CREATE TABLE "ReportPhotoData" (
    "photoId" UUID NOT NULL,
    "bytes" BYTEA NOT NULL,

    CONSTRAINT "ReportPhotoData_pkey" PRIMARY KEY ("photoId")
);

-- AddForeignKey
ALTER TABLE "ReportPhotoData" ADD CONSTRAINT "ReportPhotoData_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "ReportPhoto"("id") ON DELETE CASCADE ON UPDATE CASCADE;
