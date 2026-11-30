import { requirePageAccess } from "@/modules/access/application/session";
import { listOrdersRecord, orderDetailRecord } from "@/modules/orders/data/admin";
import { filterSchema } from "@/modules/orders/domain/management";
import "server-only";
import type { z } from "zod";

export async function listOrders(filters: z.infer<typeof filterSchema>) {
  return listOrdersRecord(filters, await requirePageAccess());
}

export async function orderDetail(id: string) {
  await requirePageAccess();
  return orderDetailRecord(id);
}
