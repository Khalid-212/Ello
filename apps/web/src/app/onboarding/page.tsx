import { redirect } from "next/navigation";
import {
  US_TIMEZONES,
  activeOrganizationId,
  firstOrganizationIdForUser,
  getTenantContextForUser,
} from "@ello/core";
import { AuthFrame } from "@/components/auth-frame";
import { CreateBusinessForm } from "@/components/create-business-form";
import { SignOutButton } from "@/components/auth-forms";
import { requireUser } from "@/lib/session";

export const instant = false;

export default async function OnboardingPage() {
  const session = await requireUser();
  const organizationId =
    activeOrganizationId(session) ??
    (await firstOrganizationIdForUser(session.user.id));
  if (organizationId) {
    const ctx = await getTenantContextForUser(session.user.id, organizationId);
    if (ctx) redirect("/dashboard");
  }

  return (
    <AuthFrame>
      <main className="auth-shell">
        <h1>Create your business</h1>
        <p className="home-copy">
          This makes you the owner and sets weekday hours to 9–5 with a starter
          agent greeting.
        </p>
        <CreateBusinessForm
          defaultTimezone="America/Chicago"
          emailVerified={session.user.emailVerified}
          timezones={US_TIMEZONES}
        />
        <SignOutButton />
      </main>
    </AuthFrame>
  );
}
