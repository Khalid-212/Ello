import { ResetPasswordForm } from "@/components/auth-forms";
import { AuthFrame } from "@/components/auth-frame";

export const instant = false;

export default function ResetPasswordPage() {
  return (
    <AuthFrame>
      <main className="auth-shell">
        <h1>Choose a new password</h1>
        <p className="home-copy">Use at least 10 characters.</p>
        <ResetPasswordForm />
      </main>
    </AuthFrame>
  );
}
