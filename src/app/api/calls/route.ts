import { NextRequest, NextResponse } from "next/server";
import { getDealershipBySlug } from "@/lib/dealership";
import { prisma } from "@/lib/prisma";
import type { CallLanguage } from "@/lib/receptionist-prompt";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      language?: CallLanguage;
    };

    const dealership = await getDealershipBySlug();
    if (!dealership) {
      return NextResponse.json(
        { error: "Dealership is not seeded. Run npm run db:seed." },
        { status: 500 },
      );
    }

    const language = body.language === "am" ? "am" : "en";
    const call = await prisma.call.create({
      data: {
        dealershipId: dealership.id,
        source: "WEB",
        outcome: "IN_PROGRESS",
        summary: language === "am" ? "Amharic web call" : "English web call",
      },
    });

    return NextResponse.json({ callId: call.id, language });
  } catch (error) {
    console.error("Start call error:", error);
    return NextResponse.json(
      { error: "Unable to start call" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      callId?: string;
      outcome?: "INFO" | "BOOKED" | "ABANDONED" | "FAILED" | "TRANSFERRED";
      summary?: string;
    };

    if (!body.callId) {
      return NextResponse.json({ error: "callId is required" }, { status: 400 });
    }

    const existing = await prisma.call.findUnique({
      where: { id: body.callId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Call not found" }, { status: 404 });
    }

    // Never overwrite a successful booking with abandoned/info.
    const preserveBooked = existing.outcome === "BOOKED";
    const call = await prisma.call.update({
      where: { id: body.callId },
      data: {
        endedAt: new Date(),
        outcome: preserveBooked ? "BOOKED" : body.outcome,
        summary: preserveBooked
          ? existing.summary
          : (body.summary ?? existing.summary),
      },
    });

    return NextResponse.json({ call });
  } catch (error) {
    console.error("End call error:", error);
    return NextResponse.json(
      { error: "Unable to end call" },
      { status: 500 },
    );
  }
}
