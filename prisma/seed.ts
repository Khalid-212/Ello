import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { seedIfEmpty } from "../src/lib/seed-dealership";

async function main() {
  const result = await seedIfEmpty();
  if (result === "skipped") {
    console.log("Database already has dealership data. Skipping seed.");
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
