import "server-only";

import { Prisma, ReportStatus } from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";
import { MAX_REPORT_PHOTO_BYTES, REPORT_PHOTO_TYPES, inspectPrivateBlob, deletePrivateBlob } from "@/server/storage/vercel-blob";
import { Forbidden, InvalidState, NotFound, ValidationFailed } from "@/server/services/reports";

const keyPattern = /^reports\/([0-9a-f-]{36})\/([0-9a-f-]{36})\.jpg$/i;

async function ownedReport(userId: string, reportId: string, draftOnly: boolean) {
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    select: { id: true, reporterId: true, status: true, type: true },
  });
  if (!report || report.type !== "LOST") throw new NotFound();
  if (report.reporterId !== userId) throw new Forbidden();
  if (draftOnly && report.status !== ReportStatus.DRAFT) throw new InvalidState();
  return report;
}

export async function validateReportPhotoUpload(userId: string, reportId: string, contentType: string, sizeBytes: number) {
  await ownedReport(userId, reportId, true);
  if (!(REPORT_PHOTO_TYPES as readonly string[]).includes(contentType)) {
    throw new ValidationFailed([{ code: "custom", path: ["contentType"], message: "Please use a JPEG, PNG or WebP photo." }]);
  }
  if (!Number.isInteger(sizeBytes) || sizeBytes < 1 || sizeBytes > MAX_REPORT_PHOTO_BYTES) {
    throw new ValidationFailed([{ code: "custom", path: ["sizeBytes"], message: "That file is too large." }]);
  }
  const count = await prisma.reportPhoto.count({ where: { reportId } });
  if (count >= 3) throw new ValidationFailed([{ code: "custom", path: ["photos"], message: "A report can have up to 3 photos." }]);
}

export async function confirmReportPhoto(userId: string, reportId: string, key: string) {
  const match = keyPattern.exec(key);
  if (!match || match[1].toLowerCase() !== reportId.toLowerCase()) throw new NotFound();
  await ownedReport(userId, reportId, true);
  const blob = await inspectPrivateBlob(key);
  if (blob.pathname !== key || !REPORT_PHOTO_TYPES.includes(blob.contentType as typeof REPORT_PHOTO_TYPES[number]) || blob.size < 1 || blob.size > MAX_REPORT_PHOTO_BYTES) {
    throw new ValidationFailed([{ code: "custom", path: ["photos"], message: "That photo could not be verified. Try uploading it again." }]);
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const current = await tx.report.findFirst({
        where: { id: reportId, reporterId: userId, type: "LOST", status: ReportStatus.DRAFT },
        select: { id: true },
      });
      if (!current) throw new InvalidState();
      const count = await tx.reportPhoto.count({ where: { reportId } });
      if (count >= 3) throw new ValidationFailed([{ code: "custom", path: ["photos"], message: "A report can have up to 3 photos." }]);
      return tx.reportPhoto.create({
        data: { reportId, storageKey: key, contentType: blob.contentType, sizeBytes: blob.size, position: count },
        select: { id: true, reportId: true, contentType: true, sizeBytes: true, position: true },
      });
    });
  } catch (error) {
    // A failed confirmation leaves an unlinked private object for the later orphan sweep.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new ValidationFailed([{ code: "custom", path: ["photos"], message: "This photo was already added." }]);
    throw error;
  }
}

export async function listOwnDraftPhotos(userId: string, reportId: string) {
  await ownedReport(userId, reportId, true);
  return prisma.reportPhoto.findMany({
    where: { reportId },
    orderBy: { position: "asc" },
    select: { id: true, reportId: true, contentType: true, sizeBytes: true, position: true },
  });
}

export async function getOwnReportPhoto(userId: string, reportId: string, photoId: string) {
  await ownedReport(userId, reportId, false);
  const photo = await prisma.reportPhoto.findFirst({
    where: { id: photoId, reportId },
    select: { id: true, reportId: true, storageKey: true, contentType: true, sizeBytes: true },
  });
  if (!photo) throw new NotFound();
  return photo;
}

export async function removeReportPhoto(userId: string, reportId: string, photoId: string) {
  await ownedReport(userId, reportId, true);
  const photo = await prisma.reportPhoto.findFirst({ where: { id: photoId, reportId }, select: { id: true, storageKey: true } });
  if (!photo) throw new NotFound();
  await prisma.$transaction(async (tx) => {
    const report = await tx.report.findFirst({ where: { id: reportId, reporterId: userId, type: "LOST", status: ReportStatus.DRAFT }, select: { id: true } });
    if (!report) throw new InvalidState();
    await tx.reportPhoto.deleteMany({ where: { id: photo.id, reportId } });
    const remaining = await tx.reportPhoto.findMany({ where: { reportId }, orderBy: { position: "asc" }, select: { id: true } });
    await Promise.all(remaining.map((item, position) => tx.reportPhoto.update({ where: { id: item.id }, data: { position } })));
  });
  // If storage deletion fails, the private orphan can be removed by the later cleanup sweep.
  await deletePrivateBlob(photo.storageKey);
}
