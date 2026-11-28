import { NextRequest, NextResponse } from "next/server";
import { executeAgentTool } from "@/lib/agent-tools";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      name?: string;
      args?: Record<string, unknown>;
      callId?: string;
    };

    if (!body.name) {
      return NextResponse.json({ error: "name is required" }, { status: 400 });
    }

    const result = await executeAgentTool(
      body.name,
      body.args ?? {},
      { callId: body.callId },
    );

    return NextResponse.json({ result });
  } catch (error) {
    console.error("Tool execute error:", error);
    return NextResponse.json(
      { error: "Tool execution failed" },
      { status: 500 },
    );
  }
}
