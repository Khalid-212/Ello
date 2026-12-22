import { AuthForms } from "@/components/auth-forms";
import { AuthFrame } from "@/components/auth-frame";
import { redirectIfSignedIn, signedInPath } from "@/lib/session";

export const instant = false;

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const nextPath = signedInPath(
    typeof params.next === "string" ? params.next : undefined,
  );
  await redirectIfSignedIn(nextPath);
  return (
    <AuthFrame>
      <main className="auth-shell">
        <h1>Sign in</h1>
        <p className="home-copy">Work email and password.</p>
        <AuthForms
          mode="sign-in"
          googleEnabled={Boolean(process.env.GOOGLE_CLIENT_ID)}
          nextPath={nextPath}
        />
      </main>
    </AuthFrame>
  );
}
