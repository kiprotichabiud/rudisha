import { config } from "dotenv";

// Development only. Records a finder's decision on the pending owner answers
// for one match by calling the real reviewAttempt service as the match's finder.
async function main() {
  config({ path: ".env.local" });
  config();

  if (process.env.NODE_ENV === "production") {
    console.error("verify:review is disabled in production.");
    process.exitCode = 1;
    return;
  }

  const [referenceArg, decisionArg, ...noteParts] = process.argv.slice(2);
  const reference = referenceArg?.trim();
  const decision =
    decisionArg === "approve" || decisionArg === "reject" ? decisionArg : null;
  const note = noteParts.join(" ").trim() || undefined;

  if (!reference || !decision) {
    console.error(
      "Usage: npm run verify:review -- <match reference> approve|reject [note]",
    );
    process.exitCode = 1;
    return;
  }

  const [{ prisma }, { MatchStatus, VerificationStatus }, { reviewAttempt }] =
    await Promise.all([
      import("../server/db/client"),
      import("../generated/prisma/client"),
      import("../server/services/verification"),
    ]);

  try {
    const match = await prisma.match.findUnique({
      where: { reference },
      select: {
        id: true,
        status: true,
        foundReport: { select: { reporterId: true } },
      },
    });
    if (!match) throw new Error("No match found for that reference.");
    if (match.status !== MatchStatus.VERIFYING) {
      throw new Error("Only a match that is being verified can be reviewed.");
    }

    const attempt = await prisma.verificationAttempt.findFirst({
      where: { matchId: match.id, status: VerificationStatus.PENDING },
      select: { id: true },
    });
    if (!attempt) {
      throw new Error("This match has no pending answers to review.");
    }

    const result = await reviewAttempt(
      match.foundReport.reporterId,
      attempt.id,
      decision,
      note,
    );

    console.log(
      `Attempt ${result.attemptNo} for ${reference} recorded as ${result.status}.`,
    );
  } catch (error) {
    console.error(
      error instanceof Error
        ? error.message
        : "The answers could not be reviewed.",
    );
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

void main();
