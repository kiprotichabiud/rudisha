import { config } from "dotenv";

async function main() {
  config({ path: ".env.local" });
  config();

  if (process.env.NODE_ENV === "production") {
    console.error("match:reset is disabled in production.");
    process.exitCode = 1;
    return;
  }

  const reference = process.argv[2]?.trim();
  if (!reference) {
    console.error("Usage: npm run match:reset -- <reference>");
    process.exitCode = 1;
    return;
  }

  const [{ prisma }, { MatchStatus, NotificationType, ReportStatus }] =
    await Promise.all([
      import("../server/db/client"),
      import("../generated/prisma/client"),
    ]);

  try {
    const result = await prisma.$transaction(async (tx) => {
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
        match.status !== MatchStatus.DISMISSED
      ) {
        throw new Error("Only claimed or dismissed matches can be reset.");
      }

      const resetAt = new Date();
      await tx.match.update({
        where: { id: match.id },
        data: {
          status: MatchStatus.SUGGESTED,
          claimedAt: null,
          dismissedAt: null,
          ownerSeenAt: null,
          suggestedAt: resetAt,
          expiresAt: new Date(resetAt.getTime() + 7 * 24 * 60 * 60 * 1000),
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
              expiresAt: { gt: new Date() },
            },
          }),
          tx.match.count({
            where: {
              id: { not: match.id },
              foundReportId: match.foundReportId,
              status: { in: [MatchStatus.VERIFYING, MatchStatus.VERIFIED] },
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
            ],
          },
        },
        data: {
          status: otherLostClaims
            ? ReportStatus.VERIFYING
            : suggestedCount
              ? ReportStatus.MATCHED
              : ReportStatus.OPEN,
        },
      });

      if (match.status === MatchStatus.VERIFYING && otherFoundClaims === 0) {
        await tx.report.updateMany({
          where: {
            id: match.foundReportId,
            type: "FOUND",
            status: ReportStatus.VERIFYING,
          },
          data: { status: ReportStatus.OPEN },
        });
      }

      const deleted = await tx.notification.deleteMany({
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
            ],
          },
        },
      });

      return {
        removedFinderNotifications: deleted.count,
        removedAttempts: deletedAttempts.count,
      };
    });

    console.log(
      `Match ${reference} reset to SUGGESTED. Removed ${result.removedFinderNotifications} finder notification(s) and ${result.removedAttempts} verification attempt(s).`,
    );
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : "The match could not be reset.",
    );
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

void main();
