import Link from "next/link";
import { BookingSettingsForm } from "@/components/booking-settings-form";
import { CreateBusinessForm } from "@/components/create-business-form";
import { HoursForm } from "@/components/hours-form";
import { OfferingsEditor } from "@/components/offerings-editor";
import type { SetupStatus } from "@ello/core";

export function SetupWizard({
  emailVerified,
  timezones,
  business,
  offerings,
  setup,
  requestedStep,
}: {
  emailVerified: boolean;
  timezones: readonly string[];
  business: {
    openingHours: Array<{
      dayOfWeek: number;
      openTime: string | null;
      closeTime: string | null;
      closed: boolean;
    }>;
    slotIntervalMinutes: number;
    leadTimeMinutes: number;
    maxDaysAhead: number;
    concurrentCapacity: number;
  } | null;
  offerings: Array<{
    id: string;
    name: string;
    description: string;
    kind: string;
    priceKind: string;
    priceCents: number | null;
    durationMinutes: number | null;
    active: boolean;
  }>;
  setup: SetupStatus | null;
  requestedStep?: string;
}) {
  const missing = setup?.missing.map((item) => item.id) ?? [];
  const step = !business
    ? "business"
    : requestedStep === "hours" ||
        requestedStep === "offerings" ||
        requestedStep === "booking"
      ? requestedStep
      : missing.includes("hours")
        ? "hours"
        : missing.includes("offerings") || offerings.length === 0
          ? "offerings"
          : (setup?.missing[0]?.id ?? "done");

  return (
    <main className="auth-shell setup-wizard">
      <p className="page-eyebrow">Setup</p>
      <h1>
        {step === "business"
          ? "Create your business"
          : step === "hours"
            ? "Confirm opening hours"
            : step === "offerings"
              ? "Add what callers can ask about"
              : step === "booking"
                ? "Booking settings"
                : "Setup complete"}
      </h1>
      <p className="home-copy">
        {step === "business"
          ? "Start with the name, phone, and location callers will hear."
          : "You can leave and finish later from the dashboard. The agent uses whatever is saved."}
      </p>

      {step === "business" ? (
        <CreateBusinessForm
          defaultTimezone="America/Chicago"
          emailVerified={emailVerified}
          timezones={timezones}
        />
      ) : null}

      {step === "hours" && business ? (
        <HoursForm hours={business.openingHours} />
      ) : null}

      {step === "offerings" ? (
        <>
          <OfferingsEditor offerings={offerings} />
          {offerings.some((offering) => offering.active) ? (
            <p className="setup-later">
              <Link
                className="answer-link"
                href={
                  setup?.missing.some((item) => item.id === "booking")
                    ? "/onboarding?step=booking"
                    : "/dashboard"
                }
              >
                Continue
              </Link>
            </p>
          ) : null}
        </>
      ) : null}

      {step === "booking" && business ? (
        <>
          <BookingSettingsForm
            settings={{
              slotIntervalMinutes: business.slotIntervalMinutes,
              leadTimeMinutes: business.leadTimeMinutes,
              maxDaysAhead: business.maxDaysAhead,
              concurrentCapacity: business.concurrentCapacity,
            }}
          />
          <p className="setup-later">
            <Link className="answer-link" href="/dashboard">
              Open dashboard
            </Link>
          </p>
        </>
      ) : null}

      {business ? (
        <p className="setup-later">
          <Link className="ghost-link" href="/dashboard">
            Finish later
          </Link>
        </p>
      ) : null}
    </main>
  );
}
