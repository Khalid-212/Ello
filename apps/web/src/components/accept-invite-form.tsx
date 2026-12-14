"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function AcceptInviteForm() {
  const params = useSearchParams();
  const router = useRouter();
  const invitationId = params.get("id") ?? "";
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function accept() {
    setError(null);
    if (!invitationId) {
      setError("This invite link is missing an id.");
      return;
    }
    setPending(true);
    const { error: acceptError } = await authClient.organization.acceptInvitation({
      invitationId,
    });
    setPending(false);
    if (acceptError) {
      setError(
        acceptError.message ||
          "Unable to accept this invite. Sign in with the invited email.",
      );
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="auth-shell">
      <h1>Join a business</h1>
      <p className="home-copy">
        Sign in with the invited email, then accept. Invites expire after 7 days.
      </p>
      {error ? <p className="form-error">{error}</p> : null}
      <div className="home-actions">
        <button className="answer" type="button" onClick={accept} disabled={pending}>
          {pending ? "Joining" : "Accept invite"}
        </button>
        <Link className="ghost-link" href="/sign-in">
          Sign in
        </Link>
      </div>
    </main>
  );
}
