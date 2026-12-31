"use server";

import { withDatabase } from "@/db";
import { synchronizeDriveReaders } from "@/integrations/google/manager-readers";
import { reportServerError } from "@/shared/logging/server-diagnostics";
import { getAuthorizedSession } from "@/modules/access/application/session";
import { addAuthorizedEmail, removeAuthorizedEmail } from "@/modules/access/data/authorized-emails";
import { AccessError, authorizedEmailSchema, type AccessActionResult } from "@/modules/access/domain/policy";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";

async function changeAccess(input: unknown, operation: "add" | "remove"): Promise<AccessActionResult> {
  try {
    const requestHeaders = await headers();
    const result = await withDatabase(async (db) => {
      const actor = await getAuthorizedSession(db, requestHeaders);
      const email = authorizedEmailSchema.safeParse(input);
      if (!email.success) return { success: false, message: "Ingresa un correo válido." };
      return operation === "add"
        ? addAuthorizedEmail(db, actor, email.data)
        : removeAuthorizedEmail(db, actor, email.data);
    });
    if (result.success) {
      revalidatePath("/admin/configuracion/accesos");
      after(async () => {
        try {
          await synchronizeDriveReaders();
        } catch (error) {
          reportServerError("drive.readers.pending", error);
        }
      });
    }
    return result;
  } catch (error) {
    if (!(error instanceof AccessError)) reportServerError("access.change.failed", error);
    return {
      success: false,
      message: error instanceof AccessError ? error.message : "No se pudo guardar el cambio. Intenta nuevamente.",
    };
  }
}

export async function addEmailAction(input: unknown): Promise<AccessActionResult> {
  return changeAccess(input, "add");
}

export async function removeEmailAction(input: unknown): Promise<AccessActionResult> {
  return changeAccess(input, "remove");
}
