import { Suspense } from "react";
import { AuthFrame } from "@/components/auth-frame";
import { AcceptInviteForm } from "@/components/accept-invite-form";

export const instant = false;

export default function AcceptInvitePage() {
  return (
    <AuthFrame>
      <Suspense
        fallback={
          <main className="auth-shell">
            <h1>Join a business</h1>
          </main>
        }
      >
        <AcceptInviteForm />
      </Suspense>
    </AuthFrame>
  );
}
