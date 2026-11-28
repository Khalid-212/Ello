import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ callId: string }> },
) {
  try {
    const { callId } = await context.params;
    const body = (await request.json()) as {
      role?: string;
      text?: string;
    };

    if (!body.role || !body.text?.trim()) {
      return NextResponse.json(
        { error: "role and text are required" },
        { status: 400 },
      );
    }

    const turn = await prisma.callTurn.create({
      data: {
        callId,
        role: body.role,
        text: body.text.trim(),
      },
    });

    return NextResponse.json({ turn });
  } catch (error) {
    console.error("Save turn error:", error);
    return NextResponse.json(
      { error: "Unable to save turn" },
      { status: 500 },
    );
  }
}
