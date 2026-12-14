import { NextResponse } from "next/server";
import { canEditBusiness, exportCampaignCsv } from "@ello/core";
import { isMemberAccess, requireApiMember } from "@/lib/session";

export const instant = false;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const member = await requireApiMember(request);
  if (!isMemberAccess(member)) return member;
  if (!canEditBusiness(member.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await context.params;
  const csv = await exportCampaignCsv(member.ctx, id);
  if (!csv) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
  }
  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="campaign-${id}-outcomes.csv"`,
      "cache-control": "no-store",
    },
  });
}
