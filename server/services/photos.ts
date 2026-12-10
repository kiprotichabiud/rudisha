import "server-only";

import {
  MatchStatus,
  Prisma,
  ReportStatus,
  type PrismaClient,
} from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";
import {
  Forbidden,
  InvalidState,
  NotFound,
  ValidationFailed,
} from "@/server/services/reports";
import { MAX_PHOTO_BYTES, sniffPhotoType } from "@/lib/photo-signature";

function inspect(bytes: Uint8Array) {
  if (bytes.byteLength > MAX_PHOTO_BYTES)
    throw new ValidationFailed([
      { code: "custom", path: ["photo"], message: "That file is too large." },
    ]);
  const type = sniffPhotoType(bytes);
  if (!type)
    throw new ValidationFailed([
      {
        code: "custom",
        path: ["photo"],
        message: "Please use a valid JPEG, PNG or WebP photo.",
      },
    ]);
  return type;
}

async function ownDraft(
  tx: Prisma.TransactionClient | PrismaClient,
  userId: string,
  reportId: string,
) {
  const report = await tx.report.findUnique({
    where: { id: reportId },
    select: { reporterId: true, status: true, type: true },
  });
  if (!report) throw new NotFound();
  if (report.reporterId !== userId) throw new Forbidden();
  if (report.status !== ReportStatus.DRAFT) throw new InvalidState();
}

export async function addPhoto(
  userId: string,
  reportId: string,
  input: Uint8Array,
) {
  const bytes = Buffer.from(input);
  const contentType = inspect(bytes);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        await ownDraft(tx, userId, reportId);
        const count = await tx.reportPhoto.count({ where: { reportId } });
        if (count >= 3)
          throw new ValidationFailed([
            {
              code: "custom",
              path: ["photos"],
              message: "A report can have up to 3 photos.",
            },
          ]);
        const photo = await tx.reportPhoto.create({
          data: {
            reportId,
            contentType,
            sizeBytes: bytes.byteLength,
            position: count,
          },
          select: {
            id: true,
            reportId: true,
            contentType: true,
            sizeBytes: true,
            position: true,
          },
        });
        await tx.reportPhotoData.create({ data: { photoId: photo.id, bytes } });
        return photo;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002" &&
        attempt === 0
      )
        continue;
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        throw new ValidationFailed([
          {
            code: "custom",
            path: ["photos"],
            message: "Could not add the photo. Try again.",
          },
        ]);
      throw error;
    }
  }
  throw new Error("Could not add the photo.");
}

export async function listPhotos(userId: string, reportId: string) {
  await ownDraft(prisma, userId, reportId);
  return prisma.reportPhoto.findMany({
    where: { reportId },
    orderBy: { position: "asc" },
    select: {
      id: true,
      reportId: true,
      contentType: true,
      sizeBytes: true,
      position: true,
    },
  });
}

export const listOwnDraftPhotos = listPhotos;

// Owner-only metadata for any report status (spec 10b). Bytes are still read
// only through getPhotoBytes.
export async function listOwnReportPhotos(userId: string, reportId: string) {
  const report = await prisma.report.findFirst({
    where: { id: reportId, reporterId: userId },
    select: { id: true },
  });
  if (!report) throw new NotFound();
  return prisma.reportPhoto.findMany({
    where: { reportId },
    orderBy: { position: "asc" },
    select: {
      id: true,
      reportId: true,
      contentType: true,
      sizeBytes: true,
      position: true,
    },
  });
}

export async function getPhotoBytes(userId: string, photoId: string) {
  const photo = await prisma.reportPhoto.findUnique({
    where: { id: photoId },
    select: {
      id: true,
      report: {
        select: {
          reporterId: true,
          type: true,
          foundMatches: {
            where: {
              status: { in: [MatchStatus.VERIFIED, MatchStatus.CLOSED] },
              lostReport: { reporterId: userId },
            },
            take: 1,
            select: { id: true },
          },
        },
      },
    },
  });
  if (!photo) throw new NotFound();
  const isVerifiedOwner =
    photo.report.type === "FOUND" && photo.report.foundMatches.length > 0;
  if (photo.report.reporterId !== userId && !isVerifiedOwner) {
    throw new Forbidden();
  }
  const data = await prisma.reportPhotoData.findUnique({
    where: { photoId },
    select: { bytes: true },
  });
  if (!data) throw new NotFound();
  return { bytes: data.bytes, contentType: inspect(data.bytes) };
}

export async function removePhoto(
  userId: string,
  reportId: string,
  photoId: string,
) {
  await prisma.$transaction(async (tx) => {
    await ownDraft(tx, userId, reportId);
    const photo = await tx.reportPhoto.findFirst({
      where: { id: photoId, reportId },
      select: { id: true },
    });
    if (!photo) throw new NotFound();
    await tx.reportPhoto.delete({ where: { id: photoId } });
    const rest = await tx.reportPhoto.findMany({
      where: { reportId },
      orderBy: { position: "asc" },
      select: { id: true },
    });
    await Promise.all(
      rest.map((item, position) =>
        tx.reportPhoto.update({ where: { id: item.id }, data: { position } }),
      ),
    );
  });
}
