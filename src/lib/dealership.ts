import { prisma } from "@/lib/prisma";
import { seedIfEmpty } from "@/lib/seed-dealership";

export const DEFAULT_DEALERSHIP_SLUG = "autocare-motors";

export async function getDealershipBySlug(slug = DEFAULT_DEALERSHIP_SLUG) {
  await seedIfEmpty();
  return prisma.dealership.findUnique({
    where: { slug },
    include: {
      openingHours: { orderBy: { dayOfWeek: "asc" } },
      serviceTypes: {
        where: { active: true },
        orderBy: { sortOrder: "asc" },
      },
      transferTargets: {
        where: { active: true },
        orderBy: { name: "asc" },
      },
    },
  });
}

export function formatPriceFromPence(pence: number | null | undefined) {
  if (pence == null) return null;
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(pence / 100);
}

export function formatOpeningHours(
  hours: Array<{
    dayOfWeek: number;
    openTime: string | null;
    closeTime: string | null;
    closed: boolean;
  }>,
) {
  const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  return hours
    .slice()
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
    .map((day) => {
      if (day.closed || !day.openTime || !day.closeTime) {
        return `${names[day.dayOfWeek]}: closed`;
      }
      return `${names[day.dayOfWeek]}: ${day.openTime}–${day.closeTime}`;
    });
}
