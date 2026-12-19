type Env = Record<string, string | undefined>;

const LOCAL_FALLBACK = "http://localhost:3000";

function clean(value: string | undefined) {
  if (!value) return "";
  return value
    .trim()
    .replace(/^["']|["']$/g, "")
    .trim()
    .replace(/\/+$/, "");
}

function isLocalUrl(url: string) {
  try {
    const host = new URL(url).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0";
  } catch {
    return false;
  }
}

function httpsHost(host: string | undefined) {
  const value = clean(host).replace(/^https?:\/\//, "");
  return value ? `https://${value}` : "";
}

function vercelBaseUrl(env: Env) {
  if (env.VERCEL !== "1") return "";
  if (env.VERCEL_ENV === "production") {
    return httpsHost(env.VERCEL_PROJECT_PRODUCTION_URL) || httpsHost(env.VERCEL_URL);
  }
  return httpsHost(env.VERCEL_BRANCH_URL) || httpsHost(env.VERCEL_URL);
}

/**
 * Public origin used in auth emails and as the Better Auth base URL.
 * On Vercel a localhost BETTER_AUTH_URL is ignored so emailed links never
 * point at a developer machine.
 */
export function appBaseUrl(env: Env = process.env) {
  const configured = clean(env.BETTER_AUTH_URL);
  const onVercel = env.VERCEL === "1";
  if (configured && !(onVercel && isLocalUrl(configured))) return configured;
  return vercelBaseUrl(env) || configured || LOCAL_FALLBACK;
}

export function trustedAppOrigins(env: Env = process.env) {
  const origins = new Set<string>([appBaseUrl(env)]);
  if (env.VERCEL === "1") {
    for (const host of [
      env.VERCEL_PROJECT_PRODUCTION_URL,
      env.VERCEL_BRANCH_URL,
      env.VERCEL_URL,
    ]) {
      const url = httpsHost(host);
      if (url) origins.add(url);
    }
  }
  return [...origins];
}
