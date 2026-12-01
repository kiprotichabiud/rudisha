import "dotenv/config";

import { AREAS } from "@/lib/areas";
import { prisma } from "@/server/db/client";

const CATEGORIES = [
  { slug: "phone", name: "Phone" },
  { slug: "wallet", name: "Wallet" },
  { slug: "keys", name: "Keys" },
  { slug: "bag", name: "Bag" },
  { slug: "id-or-documents", name: "ID or documents" },
  { slug: "laptop-or-tablet", name: "Laptop or tablet" },
  { slug: "clothing", name: "Clothing" },
  { slug: "jewellery", name: "Jewellery" },
  { slug: "other", name: "Other" },
];

async function main() {
  for (const area of AREAS) {
    await prisma.area.upsert({
      where: { slug: area.id },
      create: { slug: area.id, name: area.label },
      update: { name: area.label },
    });
  }

  for (const category of CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      create: category,
      update: { name: category.name },
    });
  }
}

main()
  .catch((error: unknown) => {
    console.error("Failed to seed reference data.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
