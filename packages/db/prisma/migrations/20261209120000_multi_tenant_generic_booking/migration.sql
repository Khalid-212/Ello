-- Replace the single-dealership demo schema with the multi-tenant generic model.

DROP TABLE IF EXISTS "CallTurn";
DROP TABLE IF EXISTS "Appointment";
DROP TABLE IF EXISTS "Call";
DROP TABLE IF EXISTS "Vehicle";
DROP TABLE IF EXISTS "Customer";
DROP TABLE IF EXISTS "ServiceType";
DROP TABLE IF EXISTS "OpeningHour";
DROP TABLE IF EXISTS "TransferTarget";
DROP TABLE IF EXISTS "Dealership";

DROP TYPE IF EXISTS "AppointmentStatus";
DROP TYPE IF EXISTS "CallOutcome";
DROP TYPE IF EXISTS "CallSource";

CREATE TYPE "BusinessStatus" AS ENUM ('DRAFT', 'LIVE', 'SUSPENDED');
CREATE TYPE "AppointmentStatus" AS ENUM ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW', 'BLOCKED');
CREATE TYPE "CallOutcome" AS ENUM ('IN_PROGRESS', 'INFO', 'BOOKED', 'MESSAGE_TAKEN', 'ABANDONED', 'FAILED');
CREATE TYPE "CallSource" AS ENUM ('PHONE', 'WEB_TEST', 'STAFF');
CREATE TYPE "AppointmentSource" AS ENUM ('PHONE', 'WEB_TEST', 'STAFF');
CREATE TYPE "FieldType" AS ENUM ('TEXT', 'PHONE', 'EMAIL', 'NUMBER', 'SELECT', 'DATE', 'LONGTEXT');
CREATE TYPE "PhoneNumberStatus" AS ENUM ('AVAILABLE', 'ASSIGNED', 'RELEASING');
CREATE TYPE "FollowUpStatus" AS ENUM ('OPEN', 'DONE');
CREATE TYPE "CallEventType" AS ENUM ('TRANSCRIPT', 'TOOL_CALL', 'TOOL_RESULT', 'STATE', 'ERROR');
CREATE TYPE "UsageKind" AS ENUM ('TELEPHONY_SECONDS', 'AI_INPUT_AUDIO_SECONDS', 'AI_OUTPUT_AUDIO_SECONDS', 'AI_INPUT_TOKENS', 'AI_OUTPUT_TOKENS');
CREATE TYPE "AuditActorType" AS ENUM ('USER', 'CALL', 'SYSTEM');

CREATE TABLE "Business" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tradingName" TEXT,
    "timezone" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" "BusinessStatus" NOT NULL DEFAULT 'DRAFT',
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "addressLine1" TEXT NOT NULL,
    "addressLine2" TEXT,
    "city" TEXT NOT NULL,
    "region" TEXT,
    "postalCode" TEXT NOT NULL,
    "about" TEXT,
    "slotIntervalMinutes" INTEGER NOT NULL DEFAULT 30,
    "leadTimeMinutes" INTEGER NOT NULL DEFAULT 60,
    "maxDaysAhead" INTEGER NOT NULL DEFAULT 30,
    "concurrentCapacity" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Business_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AgentConfig" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "agentName" TEXT NOT NULL,
    "voice" TEXT,
    "language" TEXT NOT NULL DEFAULT 'en',
    "greeting" TEXT NOT NULL,
    "disclosure" TEXT,
    "knowledge" TEXT,
    "enabledTools" JSONB NOT NULL,
    "aiProvider" TEXT NOT NULL DEFAULT 'gemini',
    "aiModel" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentConfig_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OpeningHour" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "openTime" TEXT,
    "closeTime" TEXT,
    "closed" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "OpeningHour_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClosureDate" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClosureDate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Service" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "priceFromCents" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Service_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingFieldDefinition" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "type" "FieldType" NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "options" JSONB,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "serviceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookingFieldDefinition_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phoneE164" TEXT NOT NULL,
    "email" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Appointment" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "serviceId" TEXT,
    "callId" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "status" "AppointmentStatus" NOT NULL DEFAULT 'CONFIRMED',
    "reference" TEXT NOT NULL,
    "fieldValues" JSONB NOT NULL DEFAULT '{}',
    "notes" TEXT,
    "source" "AppointmentSource" NOT NULL DEFAULT 'WEB_TEST',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PhoneNumber" (
    "id" TEXT NOT NULL,
    "e164" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerNumberId" TEXT,
    "status" "PhoneNumberStatus" NOT NULL DEFAULT 'AVAILABLE',
    "businessId" TEXT,
    "forwardedFromE164" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PhoneNumber_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Call" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "customerId" TEXT,
    "agentConfigId" TEXT,
    "agentConfigVersion" INTEGER,
    "source" "CallSource" NOT NULL DEFAULT 'WEB_TEST',
    "outcome" "CallOutcome" NOT NULL DEFAULT 'IN_PROGRESS',
    "providerCallId" TEXT,
    "fromE164" TEXT,
    "toE164" TEXT,
    "forwardedFromE164" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "summary" TEXT,
    "aiProvider" TEXT,
    "aiModel" TEXT,

    CONSTRAINT "Call_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CallEvent" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "callId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "type" "CallEventType" NOT NULL,
    "role" TEXT,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CallEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FollowUp" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "callId" TEXT,
    "customerId" TEXT,
    "reason" TEXT NOT NULL,
    "status" "FollowUpStatus" NOT NULL DEFAULT 'OPEN',
    "assigneeId" TEXT,
    "notifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FollowUp_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "UsageRecord" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "callId" TEXT,
    "kind" "UsageKind" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "estimatedCostUsdMicros" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UsageRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "actorType" "AuditActorType" NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT,
    "before" JSONB,
    "after" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Business_slug_key" ON "Business"("slug");
CREATE UNIQUE INDEX "AgentConfig_businessId_version_key" ON "AgentConfig"("businessId", "version");
CREATE INDEX "AgentConfig_businessId_idx" ON "AgentConfig"("businessId");
CREATE UNIQUE INDEX "OpeningHour_businessId_dayOfWeek_key" ON "OpeningHour"("businessId", "dayOfWeek");
CREATE INDEX "OpeningHour_businessId_idx" ON "OpeningHour"("businessId");
CREATE UNIQUE INDEX "ClosureDate_businessId_date_key" ON "ClosureDate"("businessId", "date");
CREATE INDEX "ClosureDate_businessId_idx" ON "ClosureDate"("businessId");
CREATE UNIQUE INDEX "Service_businessId_slug_key" ON "Service"("businessId", "slug");
CREATE INDEX "Service_businessId_active_idx" ON "Service"("businessId", "active");
CREATE UNIQUE INDEX "BookingFieldDefinition_businessId_key_key" ON "BookingFieldDefinition"("businessId", "key");
CREATE INDEX "BookingFieldDefinition_businessId_idx" ON "BookingFieldDefinition"("businessId");
CREATE UNIQUE INDEX "Customer_businessId_phoneE164_key" ON "Customer"("businessId", "phoneE164");
CREATE INDEX "Customer_businessId_fullName_idx" ON "Customer"("businessId", "fullName");
CREATE UNIQUE INDEX "Appointment_businessId_reference_key" ON "Appointment"("businessId", "reference");
CREATE INDEX "Appointment_businessId_startsAt_idx" ON "Appointment"("businessId", "startsAt");
CREATE INDEX "Appointment_customerId_idx" ON "Appointment"("customerId");
CREATE INDEX "Appointment_serviceId_idx" ON "Appointment"("serviceId");
CREATE INDEX "Appointment_status_idx" ON "Appointment"("status");
CREATE UNIQUE INDEX "PhoneNumber_e164_key" ON "PhoneNumber"("e164");
CREATE INDEX "PhoneNumber_businessId_idx" ON "PhoneNumber"("businessId");
CREATE INDEX "Call_businessId_startedAt_idx" ON "Call"("businessId", "startedAt");
CREATE INDEX "Call_outcome_idx" ON "Call"("outcome");
CREATE INDEX "Call_providerCallId_idx" ON "Call"("providerCallId");
CREATE UNIQUE INDEX "CallEvent_callId_sequence_key" ON "CallEvent"("callId", "sequence");
CREATE INDEX "CallEvent_businessId_createdAt_idx" ON "CallEvent"("businessId", "createdAt");
CREATE INDEX "CallEvent_callId_createdAt_idx" ON "CallEvent"("callId", "createdAt");
CREATE INDEX "FollowUp_businessId_status_idx" ON "FollowUp"("businessId", "status");
CREATE INDEX "UsageRecord_businessId_createdAt_idx" ON "UsageRecord"("businessId", "createdAt");
CREATE INDEX "AuditLog_businessId_createdAt_idx" ON "AuditLog"("businessId", "createdAt");

ALTER TABLE "AgentConfig" ADD CONSTRAINT "AgentConfig_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OpeningHour" ADD CONSTRAINT "OpeningHour_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClosureDate" ADD CONSTRAINT "ClosureDate_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Service" ADD CONSTRAINT "Service_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingFieldDefinition" ADD CONSTRAINT "BookingFieldDefinition_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_callId_fkey" FOREIGN KEY ("callId") REFERENCES "Call"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PhoneNumber" ADD CONSTRAINT "PhoneNumber_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Call" ADD CONSTRAINT "Call_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Call" ADD CONSTRAINT "Call_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Call" ADD CONSTRAINT "Call_agentConfigId_fkey" FOREIGN KEY ("agentConfigId") REFERENCES "AgentConfig"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CallEvent" ADD CONSTRAINT "CallEvent_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CallEvent" ADD CONSTRAINT "CallEvent_callId_fkey" FOREIGN KEY ("callId") REFERENCES "Call"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_callId_fkey" FOREIGN KEY ("callId") REFERENCES "Call"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "UsageRecord" ADD CONSTRAINT "UsageRecord_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UsageRecord" ADD CONSTRAINT "UsageRecord_callId_fkey" FOREIGN KEY ("callId") REFERENCES "Call"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
