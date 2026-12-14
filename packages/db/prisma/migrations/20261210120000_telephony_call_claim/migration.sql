-- AlterTable
ALTER TABLE "Call" ADD COLUMN "gatewayClaimedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "Call_providerCallId_key" ON "Call"("providerCallId");
