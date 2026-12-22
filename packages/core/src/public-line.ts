import { prisma } from "@ello/db";
import { appBaseUrl } from "./base-url";
import type { TenantContext } from "./tenancy";
import {
  startRetellWebCall,
  type RetellApi,
  type RetellSettings,
} from "./retell";

export const PUBLIC_CALL_RATE_LIMIT = {
  windowMs: 10 * 60 * 1000,
  max: 5,
} as const;

const hits = new Map<string, number[]>();

export function publicCallTenant(businessId: string): TenantContext {
  return { businessId, role: "call", actor: "call" };
}

export function resetPublicCallRateLimit() {
  hits.clear();
}

export function allowPublicCallStart(ip: string, now = Date.now()) {
  const key = ip.trim() || "unknown";
  const recent = (hits.get(key) ?? []).filter(
    (stamp) => now - stamp < PUBLIC_CALL_RATE_LIMIT.windowMs,
  );
  if (recent.length >= PUBLIC_CALL_RATE_LIMIT.max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function clientIpFromHeaders(headers: Headers) {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export function publicLineShare(input: {
  slug: string;
  status: string;
  baseUrl?: string;
}): { ready: true; url: string } | { ready: false } {
  const slug = input.slug.trim();
  if (!slug || input.status !== "LIVE") return { ready: false };
  const origin = (input.baseUrl ?? appBaseUrl()).replace(/\/+$/, "");
  return {
    ready: true,
    url: `${origin}/call/${encodeURIComponent(slug)}`,
  };
}

export async function getPublicLine(slug: string) {
  const trimmed = slug.trim();
  if (!trimmed) return null;
  const business = await prisma.business.findUnique({
    where: { slug: trimmed },
    select: { id: true, name: true, slug: true, status: true },
  });
  if (!business || business.status !== "LIVE") return null;
  return {
    id: business.id,
    name: business.name,
    slug: business.slug,
  };
}

export async function startPublicWebCall(
  slug: string,
  settings: RetellSettings,
  api?: RetellApi,
) {
  const line = await getPublicLine(slug);
  if (!line) return null;
  const call = await startRetellWebCall(
    publicCallTenant(line.id),
    settings,
    api,
  );
  return { ...call, businessId: line.id, businessName: line.name };
}
