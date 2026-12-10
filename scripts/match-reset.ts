import "server-only";

import {
  MatchStatus,
  NotificationType,
  ReportStatus,
  type PrismaClient,
} from "../generated/prisma/client";
import { deleteHandoverForReset } from "../server/services/handover";

export async function resetMatch(
  prisma: Pick<PrismaClient, "$transaction">,
  reference: string,
  now = new Date(),
) {
  return prisma.$transaction(async (tx) => {
    const match = await tx.match.findUnique({
      where: { reference },
      select: {
        id: true,
        status: true,
        lostReportId: true,
        foundReportId: true,
      },
    });
    if (!match) throw new Error("No match found for that reference.");
    if (
      match.status !== MatchStatus.VERIFYING &&
      match.status !== MatchStatus.DISMISSED &&
      match.status !== MatchStatus.VERIFIED &&
      match.status !== MatchStatus.CLOSED
    ) {
      throw new Error(
        "Only claimed, dismissed, or handed-over matches can be reset.",
      );
    }

    const deletedHandover = await deleteHandoverForReset(tx, match.id);

    await tx.match.update({
      where: { id: match.id },
      data: {
        status: MatchStatus.SUGGESTED,
        claimedAt: null,
        dismissedAt: null,
        ownerSeenAt: null,
        closedAt: null,
        suggestedAt: now,
        expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const [otherLostClaims, suggestedCount, otherFoundClaims] =
      await Promise.all([
        tx.match.count({
          where: {
            id: { not: match.id },
            lostReportId: match.lostReportId,
            status: { in: [MatchStatus.VERIFYING, MatchStatus.VERIFIED] },
          },
        }),
        tx.match.count({
          where: {
            lostReportId: match.lostReportId,
            status: MatchStatus.SUGGESTED,
            expiresAt: { gt: now },
          },
        }),
        tx.match.count({
          where: {
            id: { not: match.id },
            foundReportId: match.foundReportId,
            status: {
              in: [
                MatchStatus.VERIFYING,
                MatchStatus.VERIFIED,
                MatchStatus.CLOSED,
              ],
            },
          },
        }),
      ]);

    await tx.report.updateMany({
      where: {
        id: match.lostReportId,
        type: "LOST",
        status: {
          in: [
            ReportStatus.OPEN,
            ReportStatus.MATCHED,
            ReportStatus.VERIFYING,
            ReportStatus.HANDOVER,
            ReportStatus.CLOSED,
          ],
        },
      },
      data: {
        status: otherLostClaims
          ? ReportStatus.VERIFYING
          : suggestedCount
            ? ReportStatus.MATCHED
            : ReportStatus.OPEN,
        closedAt: null,
      },
    });

    if (match.status !== MatchStatus.DISMISSED && otherFoundClaims === 0) {
      await tx.report.updateMany({
        where: {
          id: match.foundReportId,
          type: "FOUND",
          status: {
            in: [
              ReportStatus.VERIFYING,
              ReportStatus.HANDOVER,
              ReportStatus.CLOSED,
            ],
          },
        },
        data: { status: ReportStatus.OPEN, closedAt: null },
      });
    }

    const deletedFinderNotification = await tx.notification.deleteMany({
      where: {
        matchId: match.id,
        type: NotificationType.VERIFICATION_REQUESTED,
      },
    });

    // Answers are removed by cascade from their attempts.
    const deletedAttempts = await tx.verificationAttempt.deleteMany({
      where: { matchId: match.id },
    });
    await tx.notification.deleteMany({
      where: {
        matchId: match.id,
        type: {
          in: [
            NotificationType.ANSWERS_SUBMITTED,
            NotificationType.ANSWERS_APPROVED,
            NotificationType.ANSWERS_REJECTED,
            NotificationType.HANDOVER_READY,
            NotificationType.HANDOVER_COMPLETED,
          ],
        },
      },
    });

    return {
      removedFinderNotifications: deletedFinderNotification.count,
      removedAttempts: deletedAttempts.count,
      removedHandovers: deletedHandover.count,
    };
  });
}
