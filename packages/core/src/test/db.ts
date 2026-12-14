import { prisma, resetSeedCache } from "@ello/db";
import { clearMailbox } from "../mailbox";

export async function resetAppDatabase() {
  resetSeedCache();
  clearMailbox();
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "invitation",
      "member",
      "session",
      "account",
      "verification",
      "organization",
      "user",
      "CallEvent",
      "UsageRecord",
      "AuditLog",
      "FollowUp",
      "Appointment",
      "Call",
      "PhoneNumber",
      "BookingFieldDefinition",
      "Service",
      "ClosureDate",
      "OpeningHour",
      "AgentConfig",
      "CampaignAttempt",
      "CampaignContact",
      "Campaign",
      "ConsentRecord",
      "DncEntry",
      "Contact",
      "Customer",
      "Business"
    RESTART IDENTITY CASCADE
  `);
}
