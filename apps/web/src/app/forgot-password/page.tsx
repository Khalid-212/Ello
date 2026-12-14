import { AuthForms } from "@/components/auth-forms";
import { AuthFrame } from "@/components/auth-frame";

export const instant = false;

export default function ForgotPasswordPage() {
  return (
    <AuthFrame>
      <main className="auth-shell">
        <h1>Reset password</h1>
        <p className="home-copy">
          If that email is registered, we&apos;ll send a reset link. We don&apos;t
          confirm whether an account exists.
        </p>
        <AuthForms mode="forgot" googleEnabled={false} />
      </main>
    </AuthFrame>
  );
}
