import { AuthForms } from "@/components/auth-forms";
import { AuthFrame } from "@/components/auth-frame";
import { redirectIfSignedIn } from "@/lib/session";

export const instant = false;

export default async function SignUpPage() {
  await redirectIfSignedIn();
  return (
    <AuthFrame>
      <main className="auth-shell">
        <h1>Create account</h1>
        <p className="home-copy">
          Use a work email. We&apos;ll send a verification link before you can
          create a business.
        </p>
        <AuthForms
          mode="sign-up"
          googleEnabled={Boolean(process.env.GOOGLE_CLIENT_ID)}
        />
      </main>
    </AuthFrame>
  );
}
