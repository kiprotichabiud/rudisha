import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is required to connect to PostgreSQL.");
}

const adapter = new PrismaPg({ connectionString });
// Keyed separately from the old cache name so a dev hot reload replaces any
// client created before the transaction options were added.
const globalForPrisma = globalThis as typeof globalThis & {
  rudishaPrisma?: PrismaClient;
};

// Interactive transactions default to a 5 s timeout, which the remote database
// exceeds for multi-query saves (P2028). Set the default for every transaction;
// a call site may still pass its own options.
export const prisma =
  globalForPrisma.rudishaPrisma ??
  new PrismaClient({
    adapter,
    transactionOptions: { maxWait: 15_000, timeout: 30_000 },
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.rudishaPrisma = prisma;
}
