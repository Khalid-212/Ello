import { AuthForms } from "@/components/auth-forms";
import { AuthFrame } from "@/components/auth-frame";

export const instant = false;

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const nextPath = typeof params.next === "string" ? params.next : "/dashboard";
  return (
    <AuthFrame>
      <main className="auth-shell">
        <h1>Sign in</h1>
        <p className="home-copy">Work email and password.</p>
        <AuthForms
          mode="sign-in"
          googleEnabled={Boolean(process.env.GOOGLE_CLIENT_ID)}
          nextPath={nextPath.startsWith("/") ? nextPath : "/dashboard"}
        />
      </main>
    </AuthFrame>
  );
}
