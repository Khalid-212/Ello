import { NextRequest, NextResponse } from "next/server";
import {
  activeOrganizationId,
  allowWritingAssist,
  assistWriting,
  canAssistWriting,
  firstOrganizationIdForUser,
  getTenantContextForUser,
  isWritingField,
  parseWritingAssistInput,
  writingWriterFromEnv,
} from "@ello/core";
import { auth } from "@/lib/auth";

export const instant = false;

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    field?: string;
    text?: string;
    name?: string;
  };
  const field = typeof body.field === "string" ? body.field : "";
  if (!isWritingField(field)) {
    return NextResponse.json(
      { error: "That writing field is not supported." },
      { status: 400 },
    );
  }

  const organizationId =
    activeOrganizationId(session) ??
    (await firstOrganizationIdForUser(session.user.id));
  const ctx = organizationId
    ? await getTenantContextForUser(session.user.id, organizationId)
    : null;
  if (!canAssistWriting(ctx?.role ?? null, field)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = parseWritingAssistInput({
    field,
    text: typeof body.text === "string" ? body.text : "",
    name: typeof body.name === "string" ? body.name : "",
  });
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  if (!allowWritingAssist(session.user.id)) {
    return NextResponse.json(
      { error: "Wait a few minutes before asking AI to write again." },
      { status: 429 },
    );
  }

  const writer = writingWriterFromEnv();
  if (!writer) {
    return NextResponse.json(
      { error: "AI writing is not configured." },
      { status: 503 },
    );
  }

  const result = await assistWriting(
    {
      field: parsed.field,
      text: parsed.text,
      name: parsed.name,
    },
    writer,
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ text: result.text, mode: result.mode });
}
