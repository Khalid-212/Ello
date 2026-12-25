import { redirect } from "next/navigation";
import {
  US_TIMEZONES,
  activeOrganizationId,
  canEditBusiness,
  firstOrganizationIdForUser,
  getAssignedNumber,
  getBusinessForTenant,
  getLaunchStatus,
  getSetupStatus,
  getTenantContextForUser,
  listOfferingsForTenant,
} from "@ello/core";
import { AuthFrame } from "@/components/auth-frame";
import { SetupWizard } from "@/components/setup-wizard";
import { SignOutButton } from "@/components/auth-forms";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string }>;
}) {
  const session = await requireUser();
  const { step } = await searchParams;
  const organizationId =
    activeOrganizationId(session) ??
    (await firstOrganizationIdForUser(session.user.id));

  let business = null;
  let offerings: Awaited<ReturnType<typeof listOfferingsForTenant>> = [];
  let setup = null;
  let launch = null;
  let assigned = null;
  let canEdit = false;

  if (organizationId) {
    const ctx = await getTenantContextForUser(session.user.id, organizationId);
    if (ctx) {
      business = await getBusinessForTenant(ctx);
      offerings = await listOfferingsForTenant(ctx);
      setup = await getSetupStatus(ctx);
      launch = await getLaunchStatus(ctx);
      assigned = await getAssignedNumber(ctx);
      canEdit = canEditBusiness(ctx.role);
      if (launch?.live) redirect("/dashboard");
    }
  }

  return (
    <AuthFrame>
      <SetupWizard
        emailVerified={session.user.emailVerified}
        timezones={US_TIMEZONES}
        business={business}
        offerings={offerings}
        setup={setup}
        launch={launch}
        assigned={assigned}
        canEdit={canEdit}
        usingFakeNumbers={process.env.NUMBER_PURCHASE_LIVE !== "1"}
        requestedStep={step}
      />
      <SignOutButton />
    </AuthFrame>
  );
}
