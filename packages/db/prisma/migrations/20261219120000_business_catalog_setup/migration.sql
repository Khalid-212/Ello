-- CreateEnum
CREATE TYPE "ServiceKind" AS ENUM ('BOOKABLE', 'INFO');

-- CreateEnum
CREATE TYPE "PriceKind" AS ENUM ('FIXED', 'FROM', 'AFTER_INSPECTION');

-- AlterTable
ALTER TABLE "Business" ADD COLUMN "hoursConfirmedAt" TIMESTAMP(3);
ALTER TABLE "Business" ADD COLUMN "bookingSettingsConfirmedAt" TIMESTAMP(3);

-- Existing businesses already operate with the hours and booking defaults they have.
UPDATE "Business"
SET
  "hoursConfirmedAt" = CURRENT_TIMESTAMP,
  "bookingSettingsConfirmedAt" = CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "Service" ADD COLUMN "kind" "ServiceKind" NOT NULL DEFAULT 'BOOKABLE';
ALTER TABLE "Service" ADD COLUMN "priceKind" "PriceKind" NOT NULL DEFAULT 'FROM';
ALTER TABLE "Service" ADD COLUMN "priceCents" INTEGER;
ALTER TABLE "Service" ALTER COLUMN "durationMinutes" DROP NOT NULL;

UPDATE "Service"
SET
  "priceCents" = "priceFromCents",
  "priceKind" = 'FROM'
WHERE "priceFromCents" IS NOT NULL;

UPDATE "Service"
SET
  "priceCents" = NULL,
  "priceKind" = 'AFTER_INSPECTION'
WHERE "priceFromCents" IS NULL;

ALTER TABLE "Service" DROP COLUMN "priceFromCents";
