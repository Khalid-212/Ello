import Link from "next/link";
import { BookingSettingsForm } from "@/components/booking-settings-form";
import { CreateBusinessForm } from "@/components/create-business-form";
import { GoLivePanel } from "@/components/go-live-panel";
import { HoursForm } from "@/components/hours-form";
import { NumberSetup } from "@/components/number-setup";
import { OfferingsEditor } from "@/components/offerings-editor";
import type { LaunchStatus, SetupStatus } from "@ello/core";

export function SetupWizard({
  emailVerified,
  timezones,
  business,
  offerings,
  setup,
  launch,
  assigned,
  canEdit,
  usingFakeNumbers,
  requestedStep,
}: {
  emailVerified: boolean;
  timezones: readonly string[];
  business: {
    phone: string;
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
  launch: LaunchStatus | null;
  assigned: { e164: string; forwardedFromE164: string | null } | null;
  canEdit: boolean;
  usingFakeNumbers: boolean;
  requestedStep?: string;
}) {
  const missing = setup?.missing.map((item) => item.id) ?? [];
  const catalogDone = Boolean(setup?.complete);
  const launchStep =
    requestedStep === "test" || requestedStep === "live"
      ? requestedStep
      : "number";
  const step = !business
    ? "business"
    : requestedStep === "hours" ||
        requestedStep === "offerings" ||
        requestedStep === "booking"
      ? requestedStep
      : !catalogDone
        ? missing.includes("hours")
          ? "hours"
          : missing.includes("offerings") || offerings.length === 0
            ? "offerings"
            : (setup?.missing[0]?.id ?? "booking")
        : requestedStep === "live" || launchStep === "live"
          ? "live"
          : launchStep;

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
                : step === "number"
                  ? "Phone number"
                  : step === "test"
                    ? "Place a test call"
                    : "Go live"}
      </h1>
      <p className="home-copy">
        {step === "business"
          ? "Start with the name, phone, and location callers will hear."
          : step === "number"
            ? "A number is optional. The public web Line can go live without one."
            : step === "test"
              ? "Call the Line from the browser and hear the greeting callers will get."
              : step === "live"
                ? "Going live opens the public Line. You can take it offline later."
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
                    : "/onboarding?step=number"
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
            <Link className="answer-link" href="/onboarding?step=number">
              Continue
            </Link>
          </p>
        </>
      ) : null}

      {step === "number" && business ? (
        <>
          <NumberSetup
            disabled={!canEdit}
            assigned={assigned}
            shopPhone={business.phone}
            usingFakeNumbers={usingFakeNumbers}
          />
          <p className="setup-later">
            <Link className="answer-link" href="/onboarding?step=test">
              Continue
            </Link>
          </p>
        </>
      ) : null}

      {step === "test" ? (
        <>
          <p className="home-copy">
            Open Line, answer the call, and hang up when you have heard the
            greeting. You can skip this and test later.
          </p>
          <p className="setup-later">
            <Link className="answer-link" href="/receptionist">
              Open Line
            </Link>
          </p>
          <p className="setup-later">
            <Link className="ghost-link" href="/onboarding?step=live">
              Continue
            </Link>
          </p>
        </>
      ) : null}

      {step === "live" && launch ? (
        <>
          <GoLivePanel disabled={!canEdit} launch={launch} />
          {launch.live ? (
            <p className="setup-later">
              <Link className="answer-link" href="/dashboard">
                Open dashboard
              </Link>
            </p>
          ) : null}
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
