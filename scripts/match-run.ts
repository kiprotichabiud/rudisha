import { config } from "dotenv";

async function main() {
  config({ path: ".env.local" });
  config();

  const [{ runMatching }, { prisma }] = await Promise.all([
    import("../server/jobs/run-matching"),
    import("../server/db/client"),
  ]);

  try {
    const result = await runMatching();
    console.log(
      `Matching run ${result.status}: ${result.pairsEvaluated} pairs evaluated, ${result.matchesCreated} matches created, ${result.matchesExpired} matches expired.`,
    );
  } catch {
    console.error("Matching run could not be completed.");
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

void main();
