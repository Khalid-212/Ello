import { NextRequest, NextResponse } from "next/server";
import {
  clampRetellTiming,
  RETELL_DEFAULT_INTERRUPTION,
  RETELL_DEFAULT_RESPONSIVENESS,
  retellSettings,
  setAgentTiming,
} from "@ello/core";
import { canEditBusiness } from "@ello/core";
import { isMemberAccess, requireApiMember } from "@/lib/session";

export async function PATCH(request: NextRequest) {
  const member = await requireApiMember(request);
  if (!isMemberAccess(member)) return member;
  if (!canEditBusiness(member.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const settings = retellSettings();
  if (!settings) {
    return NextResponse.json({ error: "Retell is not configured." }, { status: 503 });
  }

  const body = (await request.json()) as {
    responsiveness?: number;
    interruptionSensitivity?: number;
  };

  if (
    typeof body.responsiveness !== "number" ||
    typeof body.interruptionSensitivity !== "number"
  ) {
    return NextResponse.json(
      { error: "responsiveness and interruptionSensitivity are required numbers." },
      { status: 400 },
    );
  }

  try {
    const result = await setAgentTiming(
      member.ctx,
      {
        responsiveness: clampRetellTiming(
          body.responsiveness,
          RETELL_DEFAULT_RESPONSIVENESS,
        ),
        interruptionSensitivity: clampRetellTiming(
          body.interruptionSensitivity,
          RETELL_DEFAULT_INTERRUPTION,
        ),
      },
      settings,
    );
    return NextResponse.json({
      ok: true,
      responsiveness: result.responsiveness,
      interruptionSensitivity: result.interruptionSensitivity,
    });
  } catch (error) {
    console.error("Set Retell timing failed:", error);
    const message =
      error instanceof Error ? error.message : "Could not update timing.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
