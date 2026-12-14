-- AlterEnum
ALTER TYPE "CallSource" ADD VALUE 'OUTBOUND';

-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN "windowStartHour" INTEGER NOT NULL DEFAULT 8;
ALTER TABLE "Campaign" ADD COLUMN "windowEndHour" INTEGER NOT NULL DEFAULT 21;

-- CreateTable
CREATE TABLE "CampaignAttempt" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "campaignContactId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "detail" TEXT,
    "providerCallId" TEXT,
    "voicemail" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CampaignAttempt_providerCallId_key" ON "CampaignAttempt"("providerCallId");
CREATE INDEX "CampaignAttempt_businessId_createdAt_idx" ON "CampaignAttempt"("businessId", "createdAt");
CREATE INDEX "CampaignAttempt_campaignContactId_idx" ON "CampaignAttempt"("campaignContactId");

-- AddForeignKey
ALTER TABLE "CampaignAttempt" ADD CONSTRAINT "CampaignAttempt_campaignContactId_fkey" FOREIGN KEY ("campaignContactId") REFERENCES "CampaignContact"("id") ON DELETE CASCADE ON UPDATE CASCADE;
