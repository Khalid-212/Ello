"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function ResendVerificationForm({ email }: { email?: string }) {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const knownEmail = email?.trim() ?? "";

  async function onSubmit(formData: FormData) {
    setError(null);
    setNotice(null);
    const nextEmail = (knownEmail || String(formData.get("email") ?? "")).trim();
    if (!nextEmail) {
      setError("Enter the email you used to create the account.");
      return;
    }

    setPending(true);
    const { error: resendError } = await authClient.sendVerificationEmail({
      email: nextEmail,
      callbackURL: "/dashboard",
    });
    setPending(false);

    if (resendError) {
      setError(resendError.message || "Unable to resend the verification email.");
      return;
    }

    setNotice(
      "If that address still needs verification, we sent another link.",
    );
  }

  return (
    <form className="auth-form" action={onSubmit}>
      {knownEmail ? null : (
        <label className="field">
          <span>Email</span>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        </label>
      )}
      {error ? <p className="form-error">{error}</p> : null}
      {notice ? <p className="form-notice">{notice}</p> : null}
      <button className="answer" type="submit" disabled={pending}>
        {pending ? "Sending" : "Resend verification email"}
      </button>
    </form>
  );
}
