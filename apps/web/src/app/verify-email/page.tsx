import Link from "next/link";
import { AuthFrame } from "@/components/auth-frame";

export const instant = false;

export default function VerifyEmailPage() {
  return (
    <AuthFrame>
      <main className="auth-shell">
        <h1>Check your email</h1>
        <p className="home-copy">
          If that address can be used, we sent a verification link. Confirm it
          before creating a business.
        </p>
        <div className="home-actions">
          <Link className="answer-link" href="/sign-in">
            Sign in
          </Link>
        </div>
      </main>
    </AuthFrame>
  );
}
