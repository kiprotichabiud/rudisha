import "dotenv/config";
import { prisma } from "../server/db/client";

async function main() {
  await prisma.$queryRaw`SELECT 1`;
  console.log("Database connection successful.");
}

main()
  .catch(() => {
    console.error("Database connection failed.");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
