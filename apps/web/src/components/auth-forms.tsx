"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { authClient } from "@/lib/auth-client";

type AuthMode = "sign-in" | "sign-up" | "forgot";

function isPasswordError(message: string) {
  const lower = message.toLowerCase();
  return lower.includes("password") || lower.includes("compromised");
}

export function AuthForms({
  mode,
  googleEnabled,
  nextPath = "/dashboard",
}: {
  mode: AuthMode;
  googleEnabled: boolean;
  nextPath?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(formData: FormData) {
    setError(null);
    setNotice(null);
    setPending(true);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const name = String(formData.get("name") ?? "").trim();

    try {
      if (mode === "sign-up") {
        if (password.length < 10) {
          setError("Password must be at least 10 characters.");
          return;
        }
        const { error: signUpError } = await authClient.signUp.email({
          email,
          password,
          name: name || email.split("@")[0],
          callbackURL: nextPath,
        });
        if (signUpError) {
          setError(
            signUpError.message || "Unable to create that account.",
          );
          return;
        }
        router.push(`/verify-email?email=${encodeURIComponent(email)}`);
        return;
      }

      if (mode === "forgot") {
        const { error: resetError } = await authClient.requestPasswordReset({
          email,
          redirectTo: "/reset-password",
        });
        if (resetError?.message && isPasswordError(resetError.message)) {
          setError(resetError.message);
          return;
        }
        setNotice("If an account exists for that email, we sent a reset link.");
        return;
      }

      const { error: signInError } = await authClient.signIn.email({
        email,
        password,
        callbackURL: nextPath,
      });
      if (signInError) {
        setError("Email or password is incorrect.");
        return;
      }
      router.push(nextPath);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function signInWithGoogle() {
    await authClient.signIn.social({
      provider: "google",
      callbackURL: nextPath,
    });
  }

  return (
    <form className="auth-form" action={onSubmit}>
      {mode === "sign-up" ? (
        <label className="field">
          <span>Name</span>
          <input id="name" name="name" autoComplete="name" required />
        </label>
      ) : null}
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
      {mode !== "forgot" ? (
        <label className="field">
          <span>Password</span>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
            minLength={mode === "sign-up" ? 10 : undefined}
            required
          />
        </label>
      ) : null}
      {error ? <p className="form-error">{error}</p> : null}
      {notice ? <p className="form-notice">{notice}</p> : null}
      <button className="answer" type="submit" disabled={pending}>
        {pending
          ? "Please wait"
          : mode === "sign-up"
            ? "Create account"
            : mode === "forgot"
              ? "Send reset link"
              : "Sign in"}
      </button>
      {googleEnabled && mode !== "forgot" ? (
        <button className="ghost-link" type="button" onClick={signInWithGoogle}>
          Continue with Google
        </button>
      ) : null}
      <p className="auth-links">
        {mode === "sign-in" ? (
          <>
            <Link href="/sign-up">Create an account</Link>
            <Link href="/forgot-password">Forgot password</Link>
          </>
        ) : mode === "sign-up" ? (
          <Link href="/sign-in">Already have an account</Link>
        ) : (
          <Link href="/sign-in">Back to sign in</Link>
        )}
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(formData: FormData) {
    setError(null);
    const password = String(formData.get("password") ?? "");
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      setError("This reset link is missing a token.");
      return;
    }
    if (password.length < 10) {
      setError("Password must be at least 10 characters.");
      return;
    }
    setPending(true);
    const { error: resetError } = await authClient.resetPassword({
      newPassword: password,
      token,
    });
    setPending(false);
    if (resetError) {
      setError(resetError.message || "Unable to reset that password.");
      return;
    }
    router.push("/sign-in");
  }

  return (
    <form className="auth-form" action={onSubmit}>
      <label className="field">
        <span>New password</span>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={10}
          required
        />
      </label>
      {error ? <p className="form-error">{error}</p> : null}
      <button className="answer" type="submit" disabled={pending}>
        {pending ? "Saving" : "Update password"}
      </button>
    </form>
  );
}

export function SignOutButton({
  className = "ghost-link",
  children = "Sign out",
  title,
}: {
  className?: string;
  children?: ReactNode;
  title?: string;
}) {
  const router = useRouter();
  return (
    <button
      className={className}
      type="button"
      title={title}
      onClick={async () => {
        await authClient.signOut();
        router.push("/");
        router.refresh();
      }}
    >
      {children}
    </button>
  );
}
