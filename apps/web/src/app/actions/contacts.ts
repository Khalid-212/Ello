"use server";

import { revalidatePath } from "next/cache";
import { importTextaContacts } from "@ello/core";
import { requirePageMember } from "@/lib/session";

export type ImportContactsState = {
  error?: string;
  imported?: number;
  updated?: number;
  skipped?: number;
  consentsGranted?: number;
};

export async function importContactsAction(
  csv: string,
): Promise<ImportContactsState> {
  try {
    const member = await requirePageMember();
    const result = await importTextaContacts(member.ctx, csv);
    revalidatePath("/dashboard/contacts");
    return {
      imported: result.imported,
      updated: result.updated,
      skipped: result.skipped,
      consentsGranted: result.consentsGranted,
      error:
        result.errors.length > 0
          ? `${result.errors.length} row(s) skipped (e.g. line ${result.errors[0]?.line}: ${result.errors[0]?.message})`
          : undefined,
    };
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Could not import contacts.",
    };
  }
}
