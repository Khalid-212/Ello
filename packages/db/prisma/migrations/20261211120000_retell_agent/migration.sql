-- AlterTable
ALTER TABLE "Business" ADD COLUMN "retellAgentId" TEXT,
ADD COLUMN "retellLlmId" TEXT,
ADD COLUMN "retellSyncHash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Business_retellAgentId_key" ON "Business"("retellAgentId");
