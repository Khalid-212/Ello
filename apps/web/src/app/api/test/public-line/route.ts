import { connection } from "next/server";
import { NextRequest, NextResponse } from "next/server";
import {
  createBusinessWithDefaults,
  setBusinessStatusBySlug,
} from "@ello/core";

export async function POST(request: NextRequest) {
  await connection();
  if (process.env.AUTH_MAILBOX !== "1") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    status?: string;
    name?: string;
  };
  const status = body.status === "LIVE" ? "LIVE" : "DRAFT";
  const name = (body.name ?? (status === "LIVE" ? "Open Harbor" : "Draft Harbor"))
    .trim()
    .slice(0, 80);
  const slug = `public-${status.toLowerCase()}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;

  await createBusinessWithDefaults({
    name: name.length >= 2 ? name : "Open Harbor",
    slug,
    timezone: "America/Chicago",
    phone: "+15125550166",
    addressLine1: "12 Harbor St",
    city: "Austin",
    postalCode: "78704",
  });
  if (status === "LIVE") {
    await setBusinessStatusBySlug(slug, "LIVE");
  }

  return NextResponse.json({ slug, name, status });
}
