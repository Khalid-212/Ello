import { connection } from "next/server";
import { NextRequest, NextResponse } from "next/server";
import { lookupAuthEmail } from "@ello/core";

export async function GET(request: NextRequest) {
  await connection();
  if (process.env.AUTH_MAILBOX !== "1") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const to = request.nextUrl.searchParams.get("to");
  const kind = request.nextUrl.searchParams.get("kind") as
    | "verification"
    | "reset"
    | "invitation"
    | null;
  if (!to) {
    return NextResponse.json({ error: "to is required" }, { status: 400 });
  }

  const email = await lookupAuthEmail(to, kind ?? undefined);
  if (!email) {
    return NextResponse.json({ error: "No email captured" }, { status: 404 });
  }

  return NextResponse.json(email);
}
