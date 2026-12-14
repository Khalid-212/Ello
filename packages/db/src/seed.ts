import { prisma } from "./client";
import { seedIfEmpty } from "./seed-business";

async function main() {
  const result = await seedIfEmpty();
  if (result === "skipped") {
    console.log("Database already has business data. Skipping seed.");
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
