import { config } from "dotenv";

export async function main() {
  config({ path: ".env.local" });
  config();

  if (process.env.NODE_ENV === "production") {
    console.error("handover:backfill is disabled in production.");
    process.exitCode = 1;
    return;
  }

  const [{ prisma }, { backfillVerifiedHandovers }] = await Promise.all([
    import("../server/db/client"),
    import("../server/services/handover"),
  ]);

  try {
    const created = await backfillVerifiedHandovers();
    console.log(`Handover backfill complete. Created ${created} handover(s).`);
  } catch {
    console.error("Handover backfill failed.");
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
