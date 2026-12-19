import Link from "next/link";
import { AuthFrame } from "@/components/auth-frame";
import { ResendVerificationForm } from "@/components/resend-verification-form";

export const instant = false;

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const email = typeof params.email === "string" ? params.email.trim() : "";

  return (
    <AuthFrame>
      <main className="auth-shell">
        <h1>Check your email</h1>
        <p className="home-copy">
          {email
            ? `If ${email} can be used, we sent a verification link. Confirm it before creating a business.`
            : "If that address can be used, we sent a verification link. Confirm it before creating a business."}
        </p>
        <ResendVerificationForm email={email || undefined} />
        <p className="auth-links">
          <Link href="/sign-in">Sign in</Link>
        </p>
      </main>
    </AuthFrame>
  );
}
