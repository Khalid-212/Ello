import { connection } from "next/server";
import { NextRequest, NextResponse } from "next/server";
import { setBusinessStatusBySlug } from "@ello/core";

export async function POST(request: NextRequest) {
  await connection();
  if (process.env.AUTH_MAILBOX !== "1") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    slug?: string;
    status?: string;
  };
  const slug = body.slug?.trim() ?? "";
  const status =
    body.status === "LIVE" || body.status === "SUSPENDED" || body.status === "DRAFT"
      ? body.status
      : null;
  if (!slug || !status) {
    return NextResponse.json(
      { error: "slug and status are required" },
      { status: 400 },
    );
  }

  try {
    await setBusinessStatusBySlug(slug, status);
  } catch {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  return NextResponse.json({ slug, status });
}
