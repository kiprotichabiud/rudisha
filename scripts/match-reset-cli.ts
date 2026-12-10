import { config } from "dotenv";

export async function main() {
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

  const [{ prisma }, { resetMatch }] = await Promise.all([
    import("../server/db/client"),
    import("./match-reset"),
  ]);
  try {
    const result = await resetMatch(prisma, reference);
    console.log(
      `Match ${reference} reset to SUGGESTED. Removed ${result.removedFinderNotifications} finder notification(s), ${result.removedAttempts} verification attempt(s), and ${result.removedHandovers} handover(s).`,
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
